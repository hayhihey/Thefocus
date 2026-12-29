import type { FocusFlowState } from '../types';

/**
 * #44 End-to-End Encrypted Vault (Web Crypto API: PBKDF2 + AES-GCM 256-bit)
 */
async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encryptStateVault(state: FocusFlowState, passphrase: string): Promise<string> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Use a passphrase of at least 4 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const plainBytes = new TextEncoder().encode(JSON.stringify(state));
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes);
  return JSON.stringify(
    {
      format: 'focusflow-e2ee-vault-v1',
      alg: 'AES-256-GCM',
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    },
    null,
    2
  );
}

export async function decryptStateVault(vaultJson: string, passphrase: string): Promise<FocusFlowState> {
  const parsed = JSON.parse(vaultJson) as {
    format?: string;
    salt?: string;
    iv?: string;
    ciphertext?: string;
  };
  if (parsed.format !== 'focusflow-e2ee-vault-v1' || !parsed.salt || !parsed.iv || !parsed.ciphertext) {
    throw new Error('Invalid encrypted FocusFlow vault file.');
  }
  const key = await deriveAesKey(passphrase, base64ToBytes(parsed.salt));
  const ivBytes = base64ToBytes(parsed.iv);
  const cipherBytes = base64ToBytes(parsed.ciphertext);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes as unknown as BufferSource },
    key,
    cipherBytes as unknown as BufferSource
  );
  return JSON.parse(new TextDecoder().decode(plainBuf)) as FocusFlowState;
}

/**
 * #42 Obsidian / Notion Markdown Vault Exporter
 */
export function exportObsidianMarkdownVault(state: FocusFlowState): string {
  const lines: string[] = [
    '---',
    'title: FocusFlow AI Knowledge Vault',
    `region: "${state.prayerSettings.cityName}${state.prayerSettings.countryName ? `, ${state.prayerSettings.countryName}` : ''}"`,
    `cards: ${state.flashcards.length}`,
    `notes: ${state.summaryNotes.length}`,
    'tags: [focusflow, second-brain, learning]',
    '---',
    '',
    '# FocusFlow AI — Obsidian / Notion Knowledge Export',
    '',
    '## 80/20 Summary Notes',
    ...state.summaryNotes.flatMap((n) => [
      `### ${n.title} (${n.sourceApp})`,
      n.summary,
      ...n.paretoPoints.map((p) => `- ${p}`),
      '',
    ]),
    '## Active Recall SM-2 Flashcards',
    ...state.flashcards.map(
      (c) => `- **Q:** ${c.front}  \n  **A:** ${c.back} *(Next interval: ${c.intervalDays}d · #${c.trackId})*`
    ),
    '',
    '## Distraction Parking Lot',
    ...state.parkingLot.map((p) => `- [${p.processed ? 'x' : ' '}] ${p.text} *(${p.capturedAt})*`),
  ];
  return lines.join('\n');
}

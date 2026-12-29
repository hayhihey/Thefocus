export interface AndroidReleaseConfig {
  packageId: string;
  appName: string;
  versionName: string;
  versionCode: number;
  hostedUrl: string;
  sha256Fingerprint?: string;
}

export function normalizePackageId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
  const parts = cleaned.split('.').filter(Boolean);
  if (parts.length < 2) {
    return 'com.focusflow.ai';
  }
  return parts.join('.');
}

export function normalizeHostedHost(url: string): { origin: string; host: string } {
  try {
    const parsed = new URL(url.trim());
    return { origin: parsed.origin, host: parsed.host };
  } catch {
    return { origin: 'https://focusflow-ai.app', host: 'focusflow-ai.app' };
  }
}

export function generateTwaManifestJson(cfg: AndroidReleaseConfig): string {
  const packageId = normalizePackageId(cfg.packageId);
  const { origin, host } = normalizeHostedHost(cfg.hostedUrl);

  const manifest = {
    packageId,
    host,
    name: cfg.appName || 'FocusFlow AI',
    launcherName: 'FocusFlow',
    display: 'standalone',
    themeColor: '#0B0E14',
    themeColorDark: '#0B0E14',
    navigationColor: '#0B0E14',
    navigationColorDark: '#0B0E14',
    navigationDividerColor: '#1E2636',
    navigationDividerColorDark: '#1E2636',
    backgroundColor: '#0B0E14',
    enableNotifications: true,
    startUrl: '/',
    iconUrl: `${origin}/pwa-512x512.png`,
    maskableIconUrl: `${origin}/pwa-maskable-512x512.png`,
    splashScreenFadeOutDuration: 300,
    signingKey: {
      path: './android.keystore',
      alias: 'focusflow-release',
    },
    appVersionName: cfg.versionName || '1.0.0',
    appVersionCode: Math.max(1, Math.floor(cfg.versionCode || 1)),
    shortcuts: [],
    generatorApp: 'bubblewrap-cli',
    webManifestUrl: `${origin}/manifest.webmanifest`,
    fallbackType: 'customtabs',
    features: {
      locationDelegation: {
        enabled: true,
      },
    },
    orientation: 'portrait-primary',
  };

  return JSON.stringify(manifest, null, 2);
}

export function generateCapacitorConfigTs(cfg: AndroidReleaseConfig): string {
  const packageId = normalizePackageId(cfg.packageId);
  const { origin } = normalizeHostedHost(cfg.hostedUrl);

  return `const config = {
  appId: '${packageId}',
  appName: '${(cfg.appName || 'FocusFlow AI').replace(/'/g, "\\'")}',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#0B0E14',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0B0E14',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    url: '${origin}',
    cleartext: false,
  },
};

export default config;
`;
}

export function generateAssetLinksJson(cfg: AndroidReleaseConfig): string {
  const packageId = normalizePackageId(cfg.packageId);
  const fp =
    cfg.sha256Fingerprint?.trim() ||
    'REPLACE_WITH_GOOGLE_PLAY_APP_SIGNING_SHA256_FINGERPRINT';

  return JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageId,
          sha256_cert_fingerprints: [fp],
        },
      },
    ],
    null,
    2
  );
}

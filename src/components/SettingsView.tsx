import React, { useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Cloud,
  Copy,
  Download,
  Eye,
  FileText,
  Lock,
  RotateCcw,
  Smartphone,
  Upload,
} from 'lucide-react';
import type {
  FixedCommitment,
  FocusFlowState,
  FocusPreferences,
  PrayerSettings,
  ScheduledBlock,
  UltradianPreset,
} from '../types';
import { parseImportedJson, serializeStateForExport } from '../utils/storage';
import {
  generateAssetLinksJson,
  generateCapacitorConfigTs,
  generateTwaManifestJson,
  normalizePackageId,
} from '../utils/androidPackaging';
import {
  exportScheduleToIcs,
  parseIcsToFixedCommitments,
} from '../utils/focusPower';
import {
  decryptStateVault,
  encryptStateVault,
  exportObsidianMarkdownVault,
} from '../utils/vaultCrypto';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  state: FocusFlowState;
  scheduledBlocks: ScheduledBlock[];
  todayIso: string;
  onUpdatePrayerSettings: (next: PrayerSettings) => void;
  onUpdateFocusPrefs: (next: FocusPreferences) => void;
  onImportState: (imported: FocusFlowState) => void;
  onImportCalendarEvents: (events: Omit<FixedCommitment, 'id'>[]) => void;
  onResetDemoData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  scheduledBlocks,
  todayIso,
  onUpdatePrayerSettings,
  onUpdateFocusPrefs,
  onImportState,
  onImportCalendarEvents,
  onResetDemoData,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const vaultFileRef = useRef<HTMLInputElement | null>(null);
  const icsFileRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // #44 AES-GCM Encrypted Vault Passphrase
  const [vaultPassphrase, setVaultPassphrase] = useState('');

  const [packageId, setPackageId] = useState('com.focusflow.ai');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState(1);
  const [hostedUrl, setHostedUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : 'https://focusflow-ai.app'
  );
  const [copiedCmd, setCopiedCmd] = useState(false);

  const downloadTextFile = (filename: string, content: string, mime = 'text/plain') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback({ kind: 'ok', text: `Downloaded ${filename} configured for ${normalizePackageId(packageId)}.` });
  };

  const handleExportJson = () => {
    const json = serializeStateForExport(state);
    downloadTextFile(`focusflow-ai-backup-${todayIso}.json`, json, 'application/json');
    setFeedback({ kind: 'ok', text: 'Exported complete FocusFlow AI snapshot as JSON.' });
  };

  const handleExportEncryptedVault = async () => {
    if (vaultPassphrase.trim().length < 6) {
      setFeedback({ kind: 'err', text: 'Enter a passphrase of at least 6 characters to encrypt your vault.' });
      return;
    }
    try {
      const payload = await encryptStateVault(state, vaultPassphrase.trim());
      downloadTextFile(`focusflow-vault-${todayIso}.ffvault.json`, payload, 'application/json');
      setFeedback({ kind: 'ok', text: 'Exported AES-256-GCM zero-knowledge encrypted FocusFlow vault.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Web Crypto encryption unavailable in this browser context.' });
    }
  };

  const handleImportEncryptedVault = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (vaultPassphrase.trim().length < 6) {
      setFeedback({ kind: 'err', text: 'Enter your vault passphrase first before selecting the encrypted file.' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const decrypted = await decryptStateVault(text, vaultPassphrase.trim());
        onImportState(decrypted);
        setFeedback({ kind: 'ok', text: 'Decrypted and restored your AES-256-GCM FocusFlow vault.' });
      } catch {
        setFeedback({ kind: 'err', text: 'Decryption failed — check your passphrase or file integrity.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportObsidianVault = () => {
    const md = exportObsidianMarkdownVault(state);
    downloadTextFile(`focusflow-obsidian-vault-${todayIso}.md`, md, 'text/markdown');
    setFeedback({ kind: 'ok', text: 'Exported Obsidian / Notion compatible Markdown vault with wikilinks & flashcards.' });
  };

  const handleExportIcsCalendar = () => {
    const ics = exportScheduleToIcs(scheduledBlocks, todayIso);
    downloadTextFile(`focusflow-timetable-${todayIso}.ics`, ics, 'text/calendar');
    setFeedback({ kind: 'ok', text: 'Exported today’s Salah & Focus timetable as Google/Outlook .ics calendar.' });
  };

  const handleImportIcsCalendar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const events = parseIcsToFixedCommitments(text);
      if (events.length === 0) {
        setFeedback({ kind: 'err', text: 'No valid VEVENT entries found in that .ics file.' });
      } else {
        onImportCalendarEvents(events);
        setFeedback({ kind: 'ok', text: `Imported ${events.length} calendar event(s) as fixed commitments around Salah.` });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseImportedJson(text);
      if (result.ok) {
        onImportState(result.state);
        setFeedback({ kind: 'ok', text: 'Restored timetable, Salah settings, flashcards, and notes from JSON backup.' });
      } else {
        setFeedback({ kind: 'err', text: result.error });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#1E2636] pb-5">
        <h1 className="text-2xl font-semibold text-[#F8FAFC]">Settings, Accessibility & Offline Backup</h1>
        <p className="mt-1 text-sm text-[#8C9BB5]">
          All schedules, Salah preferences, SM-2 cards, and notes persist locally in localStorage and IndexedDB, with AES-256-GCM vault export, Obsidian Markdown, and two-way .ics calendar sync.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.kind === 'ok'
              ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'
              : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* #50 Play Store Theme & Accessibility Suite */}
      <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-[#E5A93C]" />
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            OLED Battery Theme & Accessibility Suite
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex items-start gap-2.5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5 text-xs text-[#DCE4F2] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(state.focusPrefs.oledPureBlack)}
              onChange={(e) =>
                onUpdateFocusPrefs({ ...state.focusPrefs, oledPureBlack: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[#E5A93C]"
            />
            <span>
              <strong className="block text-[#F8FAFC]">OLED Pure-Black Mode</strong>
              Switches surfaces to #000000 for AMOLED Android battery savings.
            </span>
          </label>
          <label className="flex items-start gap-2.5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5 text-xs text-[#DCE4F2] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(state.focusPrefs.dyslexiaFont)}
              onChange={(e) =>
                onUpdateFocusPrefs({ ...state.focusPrefs, dyslexiaFont: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[#E5A93C]"
            />
            <span>
              <strong className="block text-[#F8FAFC]">Dyslexia-Friendly Reading</strong>
              Increases letter/word spacing and line height for low-fatigue scanning.
            </span>
          </label>
          <label className="flex items-start gap-2.5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5 text-xs text-[#DCE4F2] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(state.focusPrefs.rtlArabicUi)}
              onChange={(e) =>
                onUpdateFocusPrefs({ ...state.focusPrefs, rtlArabicUi: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[#E5A93C]"
            />
            <span>
              <strong className="block text-[#F8FAFC]">Full RTL Arabic Layout</strong>
              Mirrors workspace direction for Arabic / Qur’an immersion sessions.
            </span>
          </label>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Focus & Alarm Preferences */}
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Focus Lock & Alarm Preferences</h2>

          <div>
            <label htmlFor="pref-ultradian" className="block text-xs font-medium text-[#CBD5E1]">
              Default Ultradian Focus / Micro-Break Cycle
            </label>
            <select
              id="pref-ultradian"
              value={state.focusPrefs.ultradianPreset}
              onChange={(e) =>
                onUpdateFocusPrefs({
                  ...state.focusPrefs,
                  ultradianPreset: e.target.value as UltradianPreset,
                })
              }
              className="mt-1.5 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              <option value="50/10">50 min Focus / 10 min Micro-Break</option>
              <option value="90/15">90 min Ultradian Deep Work / 15 min Recovery</option>
              <option value="25/5">25 min Sprint / 5 min Reset</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-prep-min" className="block text-xs font-medium text-[#CBD5E1]">
              Pre-Block Preparation Alarm (minutes before start)
            </label>
            <input
              id="pref-prep-min"
              type="number"
              min={3}
              max={20}
              value={state.focusPrefs.prepWarningMinutes}
              onChange={(e) =>
                onUpdateFocusPrefs({
                  ...state.focusPrefs,
                  prepWarningMinutes: Math.max(3, Math.min(20, Number(e.target.value) || 10)),
                })
              }
              className="font-mono-tabular mt-1.5 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-nfc-code" className="block text-xs font-medium text-[#CBD5E1]">
                Desk NFC / QR Tag Unlock Code
              </label>
              <input
                id="pref-nfc-code"
                type="text"
                value={state.focusPrefs.nfcDeskTagCode ?? 'DESK-FOCUS-01'}
                onChange={(e) =>
                  onUpdateFocusPrefs({ ...state.focusPrefs, nfcDeskTagCode: e.target.value })
                }
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
              />
            </div>
            <div>
              <label htmlFor="pref-sync-handle" className="flex items-center gap-1 text-xs font-medium text-[#CBD5E1]">
                <Cloud className="h-3.5 w-3.5 text-[#38BDF8]" />
                Multi-Device Sync Handle
              </label>
              <input
                id="pref-sync-handle"
                type="text"
                value={state.focusPrefs.cloudSyncHandle ?? ''}
                onChange={(e) =>
                  onUpdateFocusPrefs({ ...state.focusPrefs, cloudSyncHandle: e.target.value })
                }
                placeholder="e.g. scholar@device-sync"
                className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-sm text-[#DCE4F2] cursor-pointer">
            <input
              type="checkbox"
              checked={state.focusPrefs.audioEnabled}
              onChange={(e) =>
                onUpdateFocusPrefs({ ...state.focusPrefs, audioEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#E5A93C]"
            />
            Play synthesized audio chimes for block alarms & Salah Adhan
          </label>
        </section>

        {/* Custom Coordinates for Salah Engine */}
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Custom Salah Coordinates</h2>
          <p className="text-xs text-[#8C9BB5]">
            Override city presets with exact latitude, longitude, and UTC timezone offset.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="coord-city" className="block text-xs font-medium text-[#CBD5E1]">
                Location Label
              </label>
              <input
                id="coord-city"
                type="text"
                value={state.prayerSettings.cityName}
                onChange={(e) =>
                  onUpdatePrayerSettings({ ...state.prayerSettings, cityName: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
              />
            </div>
            <div>
              <label htmlFor="coord-tz" className="block text-xs font-medium text-[#CBD5E1]">
                UTC Offset (hours)
              </label>
              <input
                id="coord-tz"
                type="number"
                step={0.5}
                value={state.prayerSettings.timezoneOffsetHours}
                onChange={(e) =>
                  onUpdatePrayerSettings({
                    ...state.prayerSettings,
                    ianaTimeZone: undefined,
                    timezoneOffsetHours: Number(e.target.value) || 0,
                  })
                }
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
              />
            </div>
            <div>
              <label htmlFor="coord-lat" className="block text-xs font-medium text-[#CBD5E1]">
                Latitude
              </label>
              <input
                id="coord-lat"
                type="number"
                step={0.0001}
                value={state.prayerSettings.latitude}
                onChange={(e) =>
                  onUpdatePrayerSettings({
                    ...state.prayerSettings,
                    latitude: Number(e.target.value) || 0,
                  })
                }
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
              />
            </div>
            <div>
              <label htmlFor="coord-lng" className="block text-xs font-medium text-[#CBD5E1]">
                Longitude
              </label>
              <input
                id="coord-lng"
                type="number"
                step={0.0001}
                value={state.prayerSettings.longitude}
                onChange={(e) =>
                  onUpdatePrayerSettings({
                    ...state.prayerSettings,
                    longitude: Number(e.target.value) || 0,
                  })
                }
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
              />
            </div>
          </div>
        </section>
      </div>

      {/* #40 Two-Way Calendar Sync + #42 Obsidian Markdown + #44 AES-GCM Encrypted Vault */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Two-Way Calendar (.ics) & Obsidian/Notion Vault
            </h2>
          </div>
          <p className="text-xs text-[#8C9BB5]">
            Sync FocusFlow schedules with Google Calendar / Outlook via standard <code className="text-[#CBD5E1]">.ics</code> files, or export all notes, flashcards, and mistake logs as Obsidian Markdown.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportIcsCalendar}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3.5 py-2 text-xs font-medium text-[#BAE6FD] hover:bg-[#38BDF8]/20"
            >
              <Download className="h-3.5 w-3.5" />
              Export Today to .ics Calendar
            </button>
            <button
              type="button"
              onClick={() => icsFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D]"
            >
              <Upload className="h-3.5 w-3.5" />
              Import .ics Calendar Events
            </button>
            <input
              ref={icsFileRef}
              type="file"
              accept=".ics,text/calendar"
              onChange={handleImportIcsCalendar}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportObsidianVault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:border-[#E5A93C]/50"
            >
              <FileText className="h-3.5 w-3.5 text-[#E5A93C]" />
              Export Obsidian / Notion (.md)
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#22C55E]" />
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              End-to-End Encrypted Vault (AES-256-GCM)
            </h2>
          </div>
          <p className="text-xs text-[#8C9BB5]">
            Client-side PBKDF2 + AES-GCM encryption protects personal reflections, clinical notes, and journals before syncing across devices.
          </p>
          <input
            type="password"
            value={vaultPassphrase}
            onChange={(e) => setVaultPassphrase(e.target.value)}
            placeholder="Enter vault passphrase (min 6 characters)..."
            className="w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B]"
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportEncryptedVault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-2 text-xs font-medium text-[#86EFAC] hover:bg-[#22C55E]/20"
            >
              <Download className="h-3.5 w-3.5" />
              Export Encrypted Vault
            </button>
            <button
              type="button"
              onClick={() => vaultFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D]"
            >
              <Upload className="h-3.5 w-3.5" />
              Decrypt & Restore Vault
            </button>
            <input
              ref={vaultFileRef}
              type="file"
              accept=".json"
              onChange={handleImportEncryptedVault}
              className="hidden"
            />
          </div>
        </section>
      </div>

      {/* JSON Export / Import & Reset */}
      <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
        <h2 className="text-base font-semibold text-[#F8FAFC]">Offline Data Portability (JSON Export / Import)</h2>
        <p className="mt-1 text-xs text-[#8C9BB5]">
          Export your complete personal OS state ({state.flexibleGoals.length} goals · {state.flashcards.length} SM-2 cards ·{' '}
          {state.inboxItems.length} inbox captures · {state.customModules.length} generated curricula) or restore from a previous backup.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2A354D] bg-[#171D2B] px-4 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D]"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Demo Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                  setFeedback({ kind: 'ok', text: 'Restored fresh pre-loaded FocusFlow AI demo data.' });
                }}
                className="rounded-lg bg-[#EF4444] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#DC2626]"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#232B3D] px-3 py-2 text-xs text-[#9AA8C1]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Android APK & Google Play Release Kit */}
      <section
        aria-label="Android APK and Google Play Release Kit"
        className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#E5A93C]" />
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                Android APK & Google Play Release Kit
              </h2>
              <p className="mt-1 text-xs text-[#8C9BB5]">
                FocusFlow AI ships as an offline-ready Android PWA with 192px/512px & maskable launcher icons,
                Capacitor config, and a GitHub Actions cloud workflow that compiles both a downloadable{' '}
                <span className="font-mono-tabular text-[#CBD5E1]">.apk</span> and a Google Play{' '}
                <span className="font-mono-tabular text-[#CBD5E1]">.aab</span> bundle.
              </p>
            </div>
          </div>
          <PWAInstallButton />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="apk-pkg-id" className="block text-xs font-medium text-[#CBD5E1]">
              Android Package ID
            </label>
            <input
              id="apk-pkg-id"
              type="text"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              placeholder="com.focusflow.ai"
              className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
            />
          </div>
          <div>
            <label htmlFor="apk-ver-name" className="block text-xs font-medium text-[#CBD5E1]">
              Version Name
            </label>
            <input
              id="apk-ver-name"
              type="text"
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
            />
          </div>
          <div>
            <label htmlFor="apk-ver-code" className="block text-xs font-medium text-[#CBD5E1]">
              Play Version Code
            </label>
            <input
              id="apk-ver-code"
              type="number"
              min={1}
              value={versionCode}
              onChange={(e) => setVersionCode(Math.max(1, Number(e.target.value) || 1))}
              className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
            />
          </div>
          <div>
            <label htmlFor="apk-hosted-url" className="block text-xs font-medium text-[#CBD5E1]">
              Published App HTTPS URL
            </label>
            <input
              id="apk-hosted-url"
              type="url"
              value={hostedUrl}
              onChange={(e) => setHostedUrl(e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'twa-manifest.json',
                generateTwaManifestJson({
                  packageId,
                  appName: 'FocusFlow AI',
                  versionName,
                  versionCode,
                  hostedUrl,
                }),
                'application/json'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:border-[#E5A93C]/60"
          >
            <Download className="h-3.5 w-3.5 text-[#E5A93C]" />
            Download twa-manifest.json (Play Store TWA)
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'capacitor.config.ts',
                generateCapacitorConfigTs({
                  packageId,
                  appName: 'FocusFlow AI',
                  versionName,
                  versionCode,
                  hostedUrl,
                }),
                'text/typescript'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:border-[#E5A93C]/60"
          >
            <Download className="h-3.5 w-3.5 text-[#E5A93C]" />
            Download capacitor.config.ts
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'assetlinks.json',
                generateAssetLinksJson({
                  packageId,
                  appName: 'FocusFlow AI',
                  versionName,
                  versionCode,
                  hostedUrl,
                }),
                'application/json'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:border-[#E5A93C]/60"
          >
            <Download className="h-3.5 w-3.5 text-[#E5A93C]" />
            Download assetlinks.json
          </button>
        </div>

        <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2.5 text-xs text-[#9AA8C1]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[#E6ECF5]">
              Fastest 3-Step Path to Downloadable APK & Google Play (.aab)
            </p>
            <button
              type="button"
              onClick={() => {
                const cmd = `npx @bubblewrap/cli init --manifest=${hostedUrl.replace(/\/$/, '')}/manifest.webmanifest && npx @bubblewrap/cli build`;
                navigator.clipboard?.writeText(cmd).catch(() => {});
                setCopiedCmd(true);
                window.setTimeout(() => setCopiedCmd(false), 2500);
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[#2A354D] bg-[#121722] px-2.5 py-1 text-[11px] text-[#CBD5E1] hover:text-[#F8FAFC]"
            >
              {copiedCmd ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
              {copiedCmd ? 'Copied Bubblewrap CLI' : 'Copy Bubblewrap CLI'}
            </button>
          </div>
          <ol className="space-y-1.5 leading-relaxed">
            <li>
              <span className="font-mono-tabular text-[#E5A93C]">01.</span> Publish your FocusFlow AI web app so it has a live HTTPS URL (serving <span className="font-mono-tabular text-[#CBD5E1]">/manifest.webmanifest</span> and <span className="font-mono-tabular text-[#CBD5E1]">/pwa-512x512.png</span>).
            </li>
            <li>
              <span className="font-mono-tabular text-[#E5A93C]">02.</span> Either paste that HTTPS URL into <strong>PWABuilder.com → Android Package</strong> (instant signed <span className="font-mono-tabular text-[#CBD5E1]">.apk</span> + <span className="font-mono-tabular text-[#CBD5E1]">.aab</span> download in 60s), OR sync this project to GitHub and click <strong>Actions → Build Android APK & Play Store AAB → Run workflow</strong> (cloud build included in repo).
            </li>
            <li>
              <span className="font-mono-tabular text-[#E5A93C]">03.</span> Upload the signed <span className="font-mono-tabular text-[#CBD5E1]">.aab</span> to <strong>Google Play Console</strong> (Internal Testing → Production) and paste your Play App Signing SHA-256 into <span className="font-mono-tabular text-[#CBD5E1]">public/.well-known/assetlinks.json</span> for full-screen status bar verification.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
};

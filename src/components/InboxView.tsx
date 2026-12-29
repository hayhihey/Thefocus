import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  Check,
  Clipboard,
  Code2,
  Copy,
  FileText,
  FileUp,
  Globe,
  Inbox,
  Mic,
  RefreshCw,
  Share2,
  ShieldBan,
  Smartphone,
  Sparkles,
  Trash2,
  Watch,
  Youtube,
} from 'lucide-react';
import type { InboxItem, InboxSourceApp, SummaryNote } from '../types';
import { ANDROID_BRIDGE_KOTLIN_SNIPPET, detectBridgePlatform } from '../utils/nativeBridge';

interface InboxViewProps {
  inboxItems: InboxItem[];
  summaryNotes: SummaryNote[];
  blockedApps: string[];
  wearOsHaptics: boolean;
  activeBlockTitle: string;
  nextPrayerSummary: string;
  onAddInboxItem: (sourceApp: InboxSourceApp, rawText: string, url?: string) => void;
  onDeleteInboxItem: (id: string) => void;
  onAnalyzeWithGemini: (item: InboxItem, preferredAction?: 'auto' | 'task' | 'note' | 'learning') => Promise<void>;
  onManualRouteToTask: (item: InboxItem) => void;
  onManualRouteToNote: (item: InboxItem) => void;
  onSimulateNativeNotification: () => void;
  onToggleBlockedApp: (appName: string) => void;
  onToggleWearOs: (enabled: boolean) => void;
  onDeconstructDocument: (title: string, content: string, sourceType: string) => Promise<void>;
  onPollWebhookInbox: () => Promise<number>;
}

const DISTRACTION_APPS = ['TikTok', 'Instagram', 'YouTube Shorts', 'X / Twitter', 'WhatsApp Groups', 'Reddit'];

const SIMULATED_SHARES: Array<{ label: string; app: InboxSourceApp; text: string; url?: string }> = [
  {
    label: 'WhatsApp Study Reminder',
    app: 'WhatsApp',
    text: 'WhatsApp from Pharmacy Study Group: "Remember to prepare 30-min presentation on Apixaban vs Rivaroxaban dosing in CKD Stage 4 by tomorrow afternoon."',
  },
  {
    label: 'YouTube RF Hardware Video',
    app: 'YouTube',
    text: 'YouTube Shared Link: "ESP32-S3 CSI Amplitude & Phase Filtering in Python — Step-by-Step Butterworth Bandpass & Fresnel Zone Calibration"',
    url: 'https://youtube.com/watch?v=esp32-csi-dsp-tutorial',
  },
  {
    label: 'Chrome Research Article',
    app: 'Chrome',
    text: 'Article excerpt: "First-Principles Unit Economics — Why CAC Payback under 9 months outperforms vanity ARR growth during high-rate cycles."',
    url: 'https://example.org/first-principles-unit-economics',
  },
];

export const InboxView: React.FC<InboxViewProps> = ({
  inboxItems,
  summaryNotes,
  blockedApps,
  wearOsHaptics,
  activeBlockTitle,
  nextPrayerSummary,
  onAddInboxItem,
  onDeleteInboxItem,
  onAnalyzeWithGemini,
  onManualRouteToTask,
  onManualRouteToNote,
  onSimulateNativeNotification,
  onToggleBlockedApp,
  onToggleWearOs,
  onDeconstructDocument,
  onPollWebhookInbox,
}) => {
  const [sourceApp, setSourceApp] = useState<InboxSourceApp>('Clipboard');
  const [captureText, setCaptureText] = useState('');
  const [captureUrl, setCaptureUrl] = useState('');
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [clipboardFeedback, setClipboardFeedback] = useState<string | null>(null);
  const [showBridgeCode, setShowBridgeCode] = useState(false);

  // #19 & #20 PDF/Text Chapter & YouTube Transcript 80/20 Deconstructor
  const [docTitle, setDocTitle] = useState('');
  const [docSourceType, setDocSourceType] = useState<'PDF / Textbook Chapter' | 'YouTube Lecture Transcript'>('PDF / Textbook Chapter');
  const [docContent, setDocContent] = useState('');
  const [docBusy, setDocBusy] = useState(false);
  const [docFeedback, setDocFeedback] = useState<string | null>(null);
  const docFileRef = useRef<HTMLInputElement | null>(null);

  // #41 & #45 Webhook & Browser Extension capture
  const [webhookBusy, setWebhookBusy] = useState(false);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const platform = detectBridgePlatform();
  const webhookUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/api/capture/webhook` : '/api/capture/webhook';

  const handleCaptureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captureText.trim()) {
      setCaptureError('Paste text, a link, or a voice transcript to capture.');
      return;
    }
    setCaptureError(null);
    onAddInboxItem(sourceApp, captureText.trim(), captureUrl.trim() || undefined);
    setCaptureText('');
    setCaptureUrl('');
  };

  const handleReadClipboard = async () => {
    setClipboardFeedback(null);
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip.trim()) {
          onAddInboxItem('Clipboard', clip.trim());
          setClipboardFeedback('Captured latest clipboard content into Inbox.');
          return;
        }
      }
      setClipboardFeedback('Clipboard is empty or blocked by iframe permissions — paste directly into the composer below.');
    } catch {
      setClipboardFeedback('Browser blocked direct clipboard read — paste directly or click a Share Sheet simulation preset.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result.slice(0, 4000) : '';
      onAddInboxItem('Files', `Uploaded file "${file.name}":\n${content || '[Binary PDF/document metadata captured for synthesis]'}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDeconstructorFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocTitle(file.name.replace(/\.[^.]+$/, ''));
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result.slice(0, 6000) : '';
      setDocContent(content || `Document "${file.name}" selected. Paste key chapter excerpts below for 80/20 synthesis.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRunDeconstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docContent.trim()) return;
    setDocBusy(true);
    setDocFeedback(null);
    setAiError(null);
    try {
      await onDeconstructDocument(
        docTitle.trim() || `${docSourceType} Digest`,
        docContent.trim(),
        docSourceType
      );
      setDocFeedback('Deconstructed into a Learning Hub module, SM-2 flashcards, and a scheduled study block.');
      setDocTitle('');
      setDocContent('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to deconstruct document.');
    } finally {
      setDocBusy(false);
    }
  };

  const handlePollWebhook = async () => {
    setWebhookBusy(true);
    try {
      const count = await onPollWebhookInbox();
      setClipboardFeedback(
        count > 0
          ? `Pulled ${count} new message(s) from WhatsApp/Telegram & Browser Extension webhook.`
          : 'Webhook queue is currently empty. Send a JSON POST or test capture to queue items.'
      );
    } finally {
      setWebhookBusy(false);
    }
  };

  const handleAnalyze = async (item: InboxItem, mode: 'auto' | 'task' | 'note' | 'learning') => {
    setAnalyzingId(item.id);
    setAiError(null);
    try {
      await onAnalyzeWithGemini(item, mode);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to analyze item with Gemini.');
    } finally {
      setAnalyzingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2636] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#F8FAFC]">
            Cross-App Capture & Share Inbox
          </h1>
          <p className="mt-1 text-sm text-[#8C9BB5]">
            Receive links, WhatsApp/Telegram messages, articles, PDFs, and voice notes — route into Timetable alarms, Notes, or Learning Hub modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleReadClipboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D] whitespace-nowrap shrink-0"
          >
            <Clipboard className="h-3.5 w-3.5 text-[#E5A93C]" />
            Watch / Read Clipboard
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D] whitespace-nowrap shrink-0"
          >
            <FileUp className="h-3.5 w-3.5 text-[#38BDF8]" />
            Import Text / PDF Notes
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.json,.csv,.pdf"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>

      {clipboardFeedback && (
        <div className="rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 py-2.5 text-xs text-[#BAE6FD]">
          {clipboardFeedback}
        </div>
      )}

      {aiError && (
        <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
          {aiError}
        </div>
      )}

      {/* Composer + Simulated Mobile Share Sheet */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Universal Quick-Capture</h2>
          <p className="mt-0.5 text-xs text-[#8C9BB5]">
            Paste copied text, article links, or voice transcripts from any external app.
          </p>

          <form onSubmit={handleCaptureSubmit} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="inbox-source-app" className="block text-xs font-medium text-[#CBD5E1]">
                  Source App
                </label>
                <select
                  id="inbox-source-app"
                  value={sourceApp}
                  onChange={(e) => setSourceApp(e.target.value as InboxSourceApp)}
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                >
                  <option value="Clipboard">Clipboard</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Chrome">Chrome</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Telegram">Telegram</option>
                  <option value="Files">Files / PDF</option>
                  <option value="Voice">Voice Transcript</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="inbox-url" className="block text-xs font-medium text-[#CBD5E1]">
                  Shared URL (Optional)
                </label>
                <input
                  id="inbox-url"
                  type="url"
                  value={captureUrl}
                  onChange={(e) => setCaptureUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="inbox-raw-text" className="block text-xs font-medium text-[#CBD5E1]">
                Captured Message, Excerpt, or Voice Note
              </label>
              <textarea
                id="inbox-raw-text"
                rows={3}
                value={captureText}
                onChange={(e) => {
                  setCaptureText(e.target.value);
                  setCaptureError(null);
                }}
                placeholder="Paste a WhatsApp message, YouTube summary, book highlight, or voice transcript..."
                className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>

            {captureError && <p className="text-xs text-[#FCA5A5]">{captureError}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
              >
                <Inbox className="h-4 w-4" />
                Capture to Inbox
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceApp('Voice');
                  setCaptureText(
                    'Voice note: Schedule 40 minutes tomorrow morning to calibrate the two ESP32-S3 CSI nodes and test human motion detection across the hallway.'
                  );
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9AA8C1] hover:text-[#F8FAFC]"
              >
                <Mic className="h-3.5 w-3.5 text-[#38BDF8]" />
                Insert Sample Voice Transcript
              </button>
            </div>
          </form>
        </section>

        {/* Simulated Mobile Share Sheet + Android APK Bridge */}
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-[#E5A93C]" />
              <h2 className="text-base font-semibold text-[#F8FAFC]">Simulated Mobile Share Sheet</h2>
            </div>
            <p className="mt-1 text-xs text-[#8C9BB5]">
              Test incoming Android Share Intents & notifications from external phone apps right inside the browser.
            </p>
            <div className="mt-4 space-y-2">
              {SIMULATED_SHARES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onAddInboxItem(preset.app, preset.text, preset.url)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#1E2636] bg-[#0B0E14] px-3.5 py-2.5 text-left text-xs transition-colors hover:border-[#33405B] hover:bg-[#151B28]"
                >
                  <span className="font-medium text-[#E6ECF5]">{preset.label}</span>
                  <span className="text-[#8C9BB5]">{preset.app} →</span>
                </button>
              ))}
            </div>
          </div>

          {/* Android WebView / Capacitor Bridge Adapter Card */}
          <div className="border-t border-[#1E2636] pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#38BDF8]" />
                <span className="text-xs font-semibold text-[#F8FAFC]">
                  Android WebView / Capacitor Bridge
                </span>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#8C9BB5]">
                Runtime: {platform}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#8C9BB5]">
              Exposes <code className="text-[#CBD5E1]">window.FocusFlowNativeBridge</code> for{' '}
              <code className="text-[#CBD5E1]">NotificationListenerService</code> & Share Intent hooks when wrapped as an APK.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSimulateNativeNotification}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-medium text-[#BAE6FD] hover:bg-[#38BDF8]/20"
              >
                Dispatch Native Bridge Event
              </button>
              <button
                type="button"
                onClick={() => setShowBridgeCode((s) => !s)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#232B3D] px-3 py-1.5 text-xs text-[#9AA8C1] hover:text-[#F8FAFC]"
              >
                <Code2 className="h-3.5 w-3.5" />
                {showBridgeCode ? 'Hide Kotlin Adapter' : 'Inspect Kotlin Adapter'}
              </button>
            </div>
            {showBridgeCode && (
              <pre className="font-mono-tabular mt-3 max-h-48 overflow-auto rounded-lg border border-[#1E2636] bg-[#07090D] p-3 text-[11px] leading-relaxed text-[#94A3B8]">
                {ANDROID_BRIDGE_KOTLIN_SNIPPET}
              </pre>
            )}
          </div>
        </section>
      </div>

      {/* Inbox Queue */}
      <section aria-label="Captured Inbox Queue" className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
        <div className="flex items-center justify-between border-b border-[#1E2636] pb-4">
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Inbox / From Other Apps ({inboxItems.length})
          </h2>
          <span className="text-xs text-[#8C9BB5]">
            {inboxItems.filter((i) => i.status === 'pending').length} awaiting routing
          </span>
        </div>

        {inboxItems.length === 0 ? (
          <p className="mt-5 text-sm text-[#8C9BB5]">
            Inbox is clear. Capture a clipboard snippet or trigger a simulated Share Intent above.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#1E2636]">
            {inboxItems.map((item) => {
              const isBusy = analyzingId === item.id;
              return (
                <article key={item.id} className="py-5 first:pt-1 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8C9BB5]">
                    <span>
                      {item.sourceApp} · {item.receivedAt} ·{' '}
                      <span
                        className={
                          item.status === 'pending'
                            ? 'text-[#E5A93C] font-medium'
                            : 'text-[#22C55E] font-medium'
                        }
                      >
                        {item.status === 'pending'
                          ? 'Pending triage'
                          : item.status === 'routed-task'
                          ? 'Routed to Timetable'
                          : item.status === 'routed-learning'
                          ? 'Added to Learning Hub'
                          : 'Saved as Summary Note'}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete inbox item from ${item.sourceApp}`}
                      onClick={() => onDeleteInboxItem(item.id)}
                      className="rounded p-1 text-[#64748B] hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-[#E6ECF5]">{item.rawText}</p>
                  {item.url && (
                    <p className="font-mono-tabular mt-1 truncate text-xs text-[#38BDF8]">{item.url}</p>
                  )}

                  {item.routedSummary && (
                    <div className="mt-3 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5">
                      <p className="text-xs font-semibold text-[#F8FAFC]">{item.routedTitle}</p>
                      <p className="mt-1 text-xs text-[#B6C2D9]">{item.routedSummary}</p>
                      {item.paretoPoints && item.paretoPoints.length > 0 && (
                        <ul className="mt-2 space-y-1 text-xs text-[#9AA8C1]">
                          {item.paretoPoints.map((pt, idx) => (
                            <li key={idx}>· {pt}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAnalyze(item, 'auto')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {isBusy ? 'Analyzing with Gemini...' : 'Smart Route (Gemini)'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAnalyze(item, 'learning')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-medium text-[#BAE6FD] hover:bg-[#38BDF8]/20 disabled:opacity-50 whitespace-nowrap"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Build Learning Module
                    </button>
                    <button
                      type="button"
                      onClick={() => onManualRouteToTask(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-1.5 text-xs font-medium text-[#DCE4F2] hover:bg-[#1F293D] whitespace-nowrap"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Quick-Slot Task
                    </button>
                    <button
                      type="button"
                      onClick={() => onManualRouteToNote(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#232B3D] px-3 py-1.5 text-xs font-medium text-[#9AA8C1] hover:text-[#F8FAFC] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Save Note
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* #19 PDF / Chapter & #20 YouTube Lecture 80/20 Deconstructor */}
      <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Youtube className="h-4 w-4 text-[#E5A93C]" />
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                PDF Chapter & YouTube Transcript 80/20 Deconstructor
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#8C9BB5]">
              Upload a textbook chapter or paste a YouTube lecture transcript — Gemini extracts the vital 20%, builds SM-2 flashcards, and slots a study block into your timetable.
            </p>
          </div>
          <button
            type="button"
            onClick={() => docFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-1.5 text-xs font-medium text-[#E6ECF5] hover:border-[#E5A93C]/50"
          >
            <FileUp className="h-3.5 w-3.5 text-[#38BDF8]" />
            Load .txt / .md / .pdf Excerpt
          </button>
          <input
            ref={docFileRef}
            type="file"
            accept=".txt,.md,.pdf"
            onChange={handleDeconstructorFile}
            className="hidden"
          />
        </div>

        <form onSubmit={handleRunDeconstructor} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Chapter or lecture title..."
              className="sm:col-span-2 rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B]"
            />
            <select
              value={docSourceType}
              onChange={(e) =>
                setDocSourceType(
                  e.target.value as 'PDF / Textbook Chapter' | 'YouTube Lecture Transcript'
                )
              }
              className="rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
            >
              <option value="PDF / Textbook Chapter">PDF / Textbook Chapter</option>
              <option value="YouTube Lecture Transcript">YouTube Lecture Transcript</option>
            </select>
          </div>
          <textarea
            rows={3}
            value={docContent}
            onChange={(e) => setDocContent(e.target.value)}
            placeholder="Paste chapter excerpt or YouTube transcript timestamps here..."
            className="w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="submit"
              disabled={docBusy || !docContent.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {docBusy ? 'Deconstructing 80/20...' : 'Deconstruct into Module + Flashcards'}
            </button>
            {docFeedback && <span className="text-xs text-[#86EFAC]">{docFeedback}</span>}
          </div>
        </form>
      </section>

      {/* #9 App Blocker, #10 Android Widget Preview, #41 Webhook Bot, #43 Wear OS, #45 Browser Extension */}
      <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Android Companion, App Shield & Webhook Capture Ecosystem
          </h2>
          <p className="mt-1 text-xs text-[#8C9BB5]">
            Configure distraction shields for APK Focus Lock, preview your Android home/lock widget, and connect WhatsApp/Telegram bots or browser clippers.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* #9 App Blocker Rules + #43 Wear OS Haptics */}
          <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
              <ShieldBan className="h-4 w-4 text-[#EF4444]" />
              Android Focus Lock App Shield
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DISTRACTION_APPS.map((app) => {
                const blocked = blockedApps.includes(app);
                return (
                  <button
                    key={app}
                    type="button"
                    onClick={() => onToggleBlockedApp(app)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      blocked
                        ? 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#FCA5A5]'
                        : 'border-[#232B3D] bg-[#121722] text-[#9AA8C1]'
                    }`}
                  >
                    {blocked ? `Blocked: ${app}` : app}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 border-t border-[#1E2636] pt-3 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={wearOsHaptics}
                onChange={(e) => onToggleWearOs(e.target.checked)}
                className="h-4 w-4 accent-[#E5A93C]"
              />
              <Watch className="h-3.5 w-3.5 text-[#38BDF8]" />
              Wear OS silent wrist haptic nudges for Salah & blocks
            </label>
          </div>

          {/* #10 Android Home & Lock-Screen Widget Preview */}
          <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
              <Smartphone className="h-4 w-4 text-[#E5A93C]" />
              Android Glance Widget Preview
            </div>
            <div className="rounded-xl border border-[#2A354D] bg-gradient-to-br from-[#131926] to-[#090C12] p-3.5 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#E5A93C]">
                FocusFlow AI · Now
              </p>
              <p className="text-sm font-semibold text-[#F8FAFC] truncate">{activeBlockTitle}</p>
              <p className="font-mono-tabular text-xs text-[#86EFAC]">{nextPrayerSummary}</p>
            </div>
            <p className="text-[11px] text-[#7D8CA8]">
              Exposed via Android AppWidget / Glance provider when packaged via Capacitor APK.
            </p>
          </div>

          {/* #41 WhatsApp/Telegram Webhook + #45 Chrome Extension Clipper */}
          <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
              <Globe className="h-4 w-4 text-[#38BDF8]" />
              WhatsApp/Telegram Webhook & Browser Clipper
            </div>
            <p className="font-mono-tabular truncate rounded border border-[#1E2636] bg-[#121722] px-2.5 py-1.5 text-[11px] text-[#BAE6FD]">
              POST {webhookUrl}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={webhookBusy}
                onClick={handlePollWebhook}
                className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-medium text-[#BAE6FD] hover:bg-[#38BDF8]/20"
              >
                <RefreshCw className={`h-3 w-3 ${webhookBusy ? 'animate-spin' : ''}`} />
                Pull Webhook Queue
              </button>
              <button
                type="button"
                onClick={() => {
                  const snippet = `javascript:fetch('${webhookUrl}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sourceApp:'Chrome',text:document.title+' — '+window.getSelection().toString(),url:location.href})}).then(()=>alert('Sent to FocusFlow Inbox'))`;
                  navigator.clipboard?.writeText(snippet).catch(() => {});
                  setCopiedBookmarklet(true);
                  window.setTimeout(() => setCopiedBookmarklet(false), 2500);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-1.5 text-xs font-medium text-[#E6ECF5]"
              >
                {copiedBookmarklet ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
                {copiedBookmarklet ? 'Copied Clipper' : 'Copy Browser Clipper'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Distilled Summary Notes Archive */}
      <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
        <h2 className="text-base font-semibold text-[#F8FAFC]">
          80/20 Distilled Summary Notes ({summaryNotes.length})
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {summaryNotes.map((note) => (
            <div key={note.id} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
              <p className="text-xs text-[#8C9BB5]">
                {note.sourceApp} · {note.createdAt}
              </p>
              <h3 className="mt-1 text-sm font-semibold text-[#F8FAFC]">{note.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#B6C2D9]">{note.summary}</p>
              {note.paretoPoints.length > 0 && (
                <ul className="mt-2.5 space-y-1 border-t border-[#1A2130] pt-2.5 text-xs text-[#9AA8C1]">
                  {note.paretoPoints.map((pt, i) => (
                    <li key={i}>· {pt}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

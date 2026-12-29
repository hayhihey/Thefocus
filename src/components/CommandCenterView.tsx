import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  Clock,
  Compass,
  Headphones,
  LifeBuoy,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Sliders,
  Sparkles,
  Square,
  Volume2,
  Zap,
} from 'lucide-react';
import type {
  Flashcard,
  FocusEnergyLevel,
  FocusPreferences,
  ParkingLotThought,
  PrayerSettings,
  PrayerTimeEntry,
  RadarBrief,
  ScheduledBlock,
  SmartAlarm,
} from '../types';
import type { CommandBarSnapshot } from '../utils/scheduler';
import type { RegionalClockParts } from '../utils/regionTime';
import {
  formatCountdown,
  formatDurationCompact,
  formatMinutesTo12h,
} from '../utils/prayerTimes';
import { playToneSequence } from '../utils/audio';
import {
  SOUNDSCAPE_OPTIONS,
  soundscapeEngine,
  speakStudyText,
  stopStudySpeech,
  type SoundscapeId,
} from '../utils/soundscapes';
import { getHijriDateInfo } from '../utils/islamicSuite';
import { RegionPickerBar } from './RegionPickerBar';

interface CommandCenterViewProps {
  regionalClock: RegionalClockParts;
  snapshot: CommandBarSnapshot;
  prayerTimes: PrayerTimeEntry[];
  prayerSettings: PrayerSettings;
  blocks: ScheduledBlock[];
  alarms: SmartAlarm[];
  radarBriefs: RadarBrief[];
  dueFlashcards: Flashcard[];
  parkingLot: ParkingLotThought[];
  focusPrefs: FocusPreferences;
  activeSoundscape: SoundscapeId;
  onSelectRegion: (next: PrayerSettings) => void;
  onChangeSoundscape: (id: SoundscapeId) => void;
  onChangeEnergyLevel: (level: FocusEnergyLevel) => void;
  onStartFocus: (block: ScheduledBlock | null, ignition?: boolean) => void;
  onNeedMoreTime: (block: ScheduledBlock) => void;
  onCompleteBlock: (block: ScheduledBlock) => void;
  onToggleChecklistItem: (goalId: string, itemId: string) => void;
  onSimulateAlarm: (alarm: SmartAlarm) => void;
  onNavigate: (tab: 'command' | 'timetable' | 'inbox' | 'learning' | 'recall' | 'analytics' | 'settings') => void;
  onMarkBriefRead: (id: string) => void;
  onRefreshRadar: () => Promise<void>;
  onMarkThoughtProcessed: (id: string) => void;
  onAddParkingThought: (text: string) => void;
  onRescueMyDay: () => void;
  onVoiceReschedule: (transcript: string) => Promise<string>;
}

const ENERGY_ADVICE: Record<FocusEnergyLevel, { label: string; pace: string; suggestion: string }> = {
  high: {
    label: 'High Focus',
    pace: '90/15 Ultradian',
    suggestion: 'Tackle your hardest synthesis, coding, or clinical mechanism problem right now.',
  },
  steady: {
    label: 'Steady',
    pace: '50/10 Deep Work',
    suggestion: 'Work through your checklist one step at a time with soft brown noise.',
  },
  low: {
    label: 'Low Energy / Tired',
    pace: '25/5 Gentle Sprint',
    suggestion: 'Use the 2-Min Ease-In Starter or listen to Audio Study / SM-2 flashcards with zero pressure.',
  },
};

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  regionalClock,
  snapshot,
  prayerTimes,
  prayerSettings,
  blocks,
  alarms,
  radarBriefs,
  dueFlashcards,
  parkingLot,
  focusPrefs,
  activeSoundscape,
  onSelectRegion,
  onChangeSoundscape,
  onChangeEnergyLevel,
  onStartFocus,
  onNeedMoreTime,
  onCompleteBlock,
  onToggleChecklistItem,
  onSimulateAlarm,
  onNavigate,
  onMarkBriefRead,
  onRefreshRadar,
  onMarkThoughtProcessed,
  onAddParkingThought,
  onRescueMyDay,
  onVoiceReschedule,
}) => {
  const [refreshingRadar, setRefreshingRadar] = useState(false);
  const [radarError, setRadarError] = useState<string | null>(null);
  const [quickThought, setQuickThought] = useState('');
  const [speakingBriefId, setSpeakingBriefId] = useState<string | null>(null);
  const [showMixer, setShowMixer] = useState(false);
  const [mixVols, setMixVols] = useState({ brown: 0.4, rain: 0.3, gamma: 0.15, library: 0.1 });
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const hijri = getHijriDateInfo(new Date(), prayerSettings.ianaTimeZone);

  const nowMinutes = regionalClock.minutesOfDay;
  const nextUpcomingAlarm =
    alarms.find((a) => a.triggerMinutes >= nowMinutes && !a.dismissed) ?? alarms[0] ?? null;

  const activeBlock = snapshot.activeBlock;
  const fallbackFocusBlock =
    activeBlock ??
    blocks.find((b) => b.type === 'flexible' && !b.completed) ??
    blocks[0] ??
    null;

  const unprocessedThoughts = parkingLot.filter((t) => !t.processed);
  const energy: FocusEnergyLevel = focusPrefs.energyLevel ?? 'steady';

  const handleRadarRefresh = async () => {
    setRefreshingRadar(true);
    setRadarError(null);
    try {
      await onRefreshRadar();
    } catch (err) {
      setRadarError(err instanceof Error ? err.message : 'Unable to refresh radar brief.');
    } finally {
      setRefreshingRadar(false);
    }
  };

  const handleQuickThoughtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickThought.trim()) return;
    onAddParkingThought(quickThought.trim());
    setQuickThought('');
  };

  const handleToggleBriefAudio = (brief: RadarBrief) => {
    if (speakingBriefId === brief.id) {
      stopStudySpeech();
      setSpeakingBriefId(null);
      return;
    }
    const text = `${brief.domain}. ${brief.headline}. ${brief.signalSummary}. Five minute action: ${brief.actionableTakeaway}`;
    const ok = speakStudyText(text, () => setSpeakingBriefId(null));
    if (ok) setSpeakingBriefId(brief.id);
  };

  return (
    <div className="space-y-6">
      {/* REGION & LOCAL TIME SELECTOR BAR (Nigeria WAT & Global Regions) */}
      <RegionPickerBar
        prayerSettings={prayerSettings}
        regionalClock={regionalClock}
        onSelectRegion={onSelectRegion}
      />

      {/* FOCAL ANCHOR: "What Should I Be Doing Now?" Live Command Bar */}
      <section
        aria-label="What Should I Be Doing Now Command Bar"
        className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2636] pb-4">
          <div>
            <p className="text-xs font-medium text-[#8C9BB5]">
              What Should I Be Doing Now · {prayerSettings.cityName}
              {prayerSettings.countryName ? `, ${prayerSettings.countryName}` : ''} · {regionalClock.tzAbbr} · {hijri.formatted}
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-[#F8FAFC] lg:text-3xl">
              {activeBlock ? activeBlock.title : 'Open Focus Window'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStartFocus(fallbackFocusBlock, false)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#EEB854] whitespace-nowrap shrink-0"
            >
              <Shield className="h-4 w-4" />
              Start Focus Lock
            </button>
            <button
              type="button"
              onClick={() => onStartFocus(fallbackFocusBlock, true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3.5 py-2.5 text-sm font-medium text-[#BAE6FD] transition-colors hover:bg-[#38BDF8]/20 whitespace-nowrap shrink-0"
            >
              <Zap className="h-4 w-4" />
              2-Min Ease-In Starter
            </button>
            <button
              type="button"
              onClick={onRescueMyDay}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-2.5 text-xs font-medium text-[#E6ECF5] hover:border-[#E5A93C]/50 whitespace-nowrap shrink-0"
            >
              <LifeBuoy className="h-3.5 w-3.5 text-[#E5A93C]" />
              Rescue My Day
            </button>
            <button
              type="button"
              onClick={() => setVoiceOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-2.5 text-xs font-medium text-[#E6ECF5] hover:border-[#38BDF8]/50 whitespace-nowrap shrink-0"
            >
              <Mic className="h-3.5 w-3.5 text-[#38BDF8]" />
              Voice Reschedule
            </button>
            {activeBlock && activeBlock.type === 'flexible' && (
              <>
                <button
                  type="button"
                  onClick={() => onNeedMoreTime(activeBlock)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2.5 text-sm font-medium text-[#E6ECF5] transition-colors hover:border-[#3A4866] hover:bg-[#1C2436] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 text-[#E5A93C]" />
                  Need +15m
                </button>
                <button
                  type="button"
                  onClick={() => onCompleteBlock(activeBlock)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#22C55E]/35 bg-[#22C55E]/10 px-3.5 py-2.5 text-sm font-medium text-[#86EFAC] transition-colors hover:bg-[#22C55E]/20 whitespace-nowrap shrink-0"
                >
                  <Check className="h-4 w-4" />
                  Mark Complete
                </button>
              </>
            )}
          </div>
        </div>

        {voiceOpen && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!voiceInput.trim() || voiceBusy) return;
              setVoiceBusy(true);
              setVoiceStatus(null);
              try {
                const msg = await onVoiceReschedule(voiceInput.trim());
                setVoiceStatus(msg);
                setVoiceInput('');
              } catch (err) {
                setVoiceStatus(err instanceof Error ? err.message : 'Unable to reschedule.');
              } finally {
                setVoiceBusy(false);
              }
            }}
            className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-[#232B3D] bg-[#0B0E14] p-3"
          >
            <input
              type="text"
              aria-label="Voice quick reschedule command"
              value={voiceInput}
              onChange={(e) => setVoiceInput(e.target.value)}
              placeholder='Speak or type: "Push pharmacy block after Asr and add 15 minutes"'
              className="min-w-0 flex-1 rounded border border-[#232B3D] bg-[#121722] px-3 py-1.5 text-xs text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => {
                const SR =
                  (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
                    .SpeechRecognition ||
                  (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
                if (!SR) {
                  setVoiceInput('Extend my pharmacy study block by 15 minutes');
                  return;
                }
                const rec = new SR();
                rec.lang = 'en-US';
                rec.onresult = (ev: any) => setVoiceInput(String(ev.results?.[0]?.[0]?.transcript || ''));
                rec.start();
              }}
              className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2.5 py-1.5 text-xs text-[#7DD3FC]"
            >
              Speak
            </button>
            <button
              type="submit"
              disabled={voiceBusy}
              className="rounded bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#0B0E14]"
            >
              {voiceBusy ? 'Applying...' : 'Apply'}
            </button>
            {voiceStatus && <p className="w-full text-[11px] text-[#86EFAC]">{voiceStatus}</p>}
          </form>
        )}

        {/* 4-Column Live Command Bar Telemetry Strip */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {/* Pillar 1: Active Task Countdown */}
          <div>
            <p className="text-xs text-[#8C9BB5]">01. Active Block Countdown</p>
            <p className="font-mono-tabular mt-1.5 text-3xl font-semibold text-[#F8FAFC]">
              {activeBlock ? formatCountdown(snapshot.activeRemainingSeconds) : '00:00:00'}
            </p>
            <p className="mt-1 text-xs text-[#9AA8C1]">
              {activeBlock
                ? `${formatMinutesTo12h(activeBlock.startMinutes)} – ${formatMinutesTo12h(activeBlock.endMinutes)} · ${
                    activeBlock.isImmovable ? 'Immovable Anchor' : 'Auto-Slotted Block'
                  }`
                : 'No block locked right now — use 2-Min Ease-In to build momentum'}
            </p>
          </div>

          {/* Pillar 2: Next Salah Countdown */}
          <div className="border-t border-[#1E2636] pt-4 md:border-t-0 md:border-l md:pl-6 md:pt-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#8C9BB5]">02. Next Salah Anchor</p>
              <button
                type="button"
                aria-label="Test Adhan chime"
                onClick={() => playToneSequence('adhan')}
                className="inline-flex items-center gap-1 text-xs text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Test Adhan
              </button>
            </div>
            <p className="font-mono-tabular mt-1.5 text-3xl font-semibold text-[#E5A93C]">
              {snapshot.nextPrayer ? formatCountdown(snapshot.nextPrayer.secondsUntil) : '--:--:--'}
            </p>
            <p className="mt-1 text-xs text-[#9AA8C1]">
              {snapshot.nextPrayer ? (
                <>
                  {snapshot.nextPrayer.entry.name} at{' '}
                  <span className="font-mono-tabular text-[#E6ECF5]">
                    {formatMinutesTo12h(snapshot.nextPrayer.entry.timeMinutes)} {regionalClock.tzAbbr}
                  </span>{' '}
                  · {snapshot.nextPrayer.inWuduWindow ? 'Wudu window active now' : `Wudu prep ${prayerSettings.preBufferMinutes}m prior`}
                </>
              ) : (
                'Configure coordinates in Timetable'
              )}
            </p>
          </div>

          {/* Pillar 3: Next Scheduled Task + Alarm */}
          <div className="border-t border-[#1E2636] pt-4 xl:border-t-0 xl:border-l xl:pl-6 xl:pt-0">
            <p className="text-xs text-[#8C9BB5]">03. Next Scheduled Task</p>
            <p className="mt-1.5 truncate text-lg font-semibold text-[#F8FAFC]">
              {snapshot.nextScheduledBlock ? snapshot.nextScheduledBlock.title : 'All scheduled blocks done'}
            </p>
            <p className="mt-1 text-xs text-[#9AA8C1]">
              {snapshot.nextScheduledBlock && snapshot.nextBlockAlarmMinutes !== null ? (
                <>
                  Alarm at{' '}
                  <span className="font-mono-tabular text-[#38BDF8]">
                    {formatMinutesTo12h(snapshot.nextBlockAlarmMinutes)} {regionalClock.tzAbbr}
                  </span>{' '}
                  · {formatDurationCompact(snapshot.nextScheduledBlock.endMinutes - snapshot.nextScheduledBlock.startMinutes)}
                </>
              ) : (
                'Add goals in Timetable or Inbox'
              )}
            </p>
          </div>

          {/* Pillar 4: Current / Upcoming Free Gap */}
          <div className="border-t border-[#1E2636] pt-4 md:border-l md:pl-6 xl:border-t-0 xl:pt-0">
            <p className="text-xs text-[#8C9BB5]">
              04. {snapshot.freeGapInfo.inFreeGapNow ? 'Current Free Gap' : 'Next Free Gap'}
            </p>
            <p className="font-mono-tabular mt-1.5 text-3xl font-semibold text-[#22C55E]">
              {formatDurationCompact(snapshot.freeGapInfo.durationMinutes)}
            </p>
            <p className="mt-1 text-xs text-[#9AA8C1]">
              {snapshot.freeGapInfo.durationMinutes > 0 ? (
                <>
                  <span className="font-mono-tabular">
                    {formatMinutesTo12h(snapshot.freeGapInfo.startsAtMinutes)} –{' '}
                    {formatMinutesTo12h(snapshot.freeGapInfo.endsAtMinutes)}
                  </span>{' '}
                  · Available for flexible tasks
                </>
              ) : (
                'Day fully allocated around Salah'
              )}
            </p>
          </div>
        </div>

        {/* Active Task Checklist + Smart Alarm Controls */}
        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#1E2636] pt-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#E6ECF5]">
                {activeBlock ? 'Active Block Checklist' : 'Next Priority Execution Steps'}
              </h2>
              <span className="font-mono-tabular text-xs text-[#8C9BB5]">
                Streak {focusPrefs.unbrokenStreakDays}d · {focusPrefs.totalFocusedMinutesToday}m focused today
              </span>
            </div>
            {fallbackFocusBlock && fallbackFocusBlock.checklist.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {fallbackFocusBlock.checklist.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onToggleChecklistItem(fallbackFocusBlock.sourceId, item.id)}
                      className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-[#171D2B]"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          item.done
                            ? 'border-[#22C55E] bg-[#22C55E] text-[#0B0E14]'
                            : 'border-[#33405B] bg-transparent'
                        }`}
                      >
                        {item.done && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span className={item.done ? 'text-[#64748B] line-through' : 'text-[#DCE4F2]'}>
                        {item.text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-[#8C9BB5]">
                {fallbackFocusBlock?.notes || 'Select any flexible task in Timetable to view its step-by-step checklist.'}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 border-t border-[#1E2636] pt-4 lg:col-span-5 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
            <div>
              <p className="text-xs font-medium text-[#8C9BB5]">Smart Alarm Engine</p>
              <p className="mt-1 text-sm text-[#DCE4F2]">
                {nextUpcomingAlarm
                  ? `Next alert: ${nextUpcomingAlarm.title} at ${formatMinutesTo12h(nextUpcomingAlarm.triggerMinutes)} ${regionalClock.tzAbbr}`
                  : 'All alarms auto-generated from today’s timetable.'}
              </p>
              <p className="mt-1 text-xs text-[#8C9BB5]">
                {alarms.length} automatic alarms active · Prep warning {focusPrefs.prepWarningMinutes}m ·{' '}
                {prayerSettings.silentModeOverride ? 'Salah silent-mode override enabled' : 'Standard volume mode'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {nextUpcomingAlarm && (
                <button
                  type="button"
                  onClick={() => onSimulateAlarm(nextUpcomingAlarm)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5A93C]/40 bg-[#E5A93C]/10 px-3.5 py-2 text-xs font-semibold text-[#F5CB74] transition-colors hover:bg-[#E5A93C]/20 whitespace-nowrap shrink-0"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Trigger Smart Alarm Preview
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#232B3D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#DCE4F2] transition-colors hover:bg-[#1E273B] whitespace-nowrap shrink-0"
              >
                <Clock className="h-3.5 w-3.5" />
                Open Full Timetable
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FOCUS WITH EASE BAR: Energy Pace Adapter + Ambient Focus Soundscapes */}
      <section
        aria-label="Focus With Ease Controls"
        className="grid grid-cols-1 gap-6 rounded-xl border border-[#232B3D] bg-[#121722] p-5 lg:grid-cols-12"
      >
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Energy-Matched Focus Pace</h2>
            <span className="font-mono-tabular text-xs text-[#38BDF8]">
              Auto-set: {ENERGY_ADVICE[energy].pace}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(['high', 'steady', 'low'] as FocusEnergyLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={energy === lvl}
                onClick={() => onChangeEnergyLevel(lvl)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  energy === lvl
                    ? 'bg-[#232B3D] text-[#F8FAFC] border border-[#E5A93C]/55'
                    : 'border border-[#1E2636] bg-[#0B0E14] text-[#8C9BB5] hover:text-[#E6ECF5]'
                }`}
              >
                {ENERGY_ADVICE[lvl].label}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-xs text-[#9AA8C1]">{ENERGY_ADVICE[energy].suggestion}</p>
        </div>

        <div className="border-t border-[#1E2636] pt-4 lg:col-span-6 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Headphones className="h-4 w-4 text-[#E5A93C]" />
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Ambient Focus Soundscapes</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8C9BB5]">
                {activeSoundscape === 'off' ? 'Muted' : `Playing: ${SOUNDSCAPE_OPTIONS.find((s) => s.id === activeSoundscape)?.label}`}
              </span>
              <button
                type="button"
                onClick={() => setShowMixer((m) => !m)}
                className="inline-flex items-center gap-1 rounded border border-[#232B3D] bg-[#0B0E14] px-2 py-1 text-[11px] text-[#CBD5E1] hover:border-[#E5A93C]/50"
              >
                <Sliders className="h-3 w-3 text-[#E5A93C]" />
                {showMixer ? 'Hide Mixer' : 'Layer Mixer'}
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SOUNDSCAPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={activeSoundscape === opt.id}
                onClick={() => onChangeSoundscape(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  activeSoundscape === opt.id
                    ? 'bg-[#232B3D] text-[#F8FAFC] border border-[#38BDF8]/55'
                    : 'border border-[#1E2636] bg-[#0B0E14] text-[#8C9BB5] hover:text-[#E6ECF5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {showMixer && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3 text-[11px]">
              {(
                [
                  { k: 'brown', label: 'Brown Noise' },
                  { k: 'rain', label: 'Soft Rain' },
                  { k: 'gamma', label: '40 Hz Pulse' },
                  { k: 'library', label: 'Library Hum' },
                ] as const
              ).map((ch) => (
                <label key={ch.k} className="space-y-1 text-[#CBD5E1]">
                  <span className="flex justify-between">
                    <span>{ch.label}</span>
                    <span className="font-mono-tabular text-[#E5A93C]">{Math.round(mixVols[ch.k] * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={mixVols[ch.k]}
                    onChange={(e) => {
                      const next = { ...mixVols, [ch.k]: Number(e.target.value) };
                      setMixVols(next);
                      soundscapeEngine.playLayeredMix(next);
                    }}
                    className="w-full accent-[#E5A93C]"
                  />
                </label>
              ))}
            </div>
          )}
          <p className="mt-2.5 text-xs text-[#9AA8C1]">
            Offline Web Audio soundscapes block erratic noise and cue instant deep-focus state.
          </p>
        </div>
      </section>

      {/* TODAY'S SALAH ANCHORS STRIP */}
      <section aria-label="Daily Salah Anchors" className="rounded-xl border border-[#232B3D] bg-[#121722] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1E2636]">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#E5A93C]" />
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Immovable Salah Anchors · {prayerSettings.cityName}
              {prayerSettings.countryName ? `, ${prayerSettings.countryName}` : ''} ({regionalClock.tzAbbr})
            </h2>
          </div>
          <p className="text-xs text-[#8C9BB5]">
            Buffers: -{prayerSettings.preBufferMinutes}m Wudu / +{prayerSettings.postBufferMinutes}m Post-Salah · Tasks never overlap
          </p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
          {prayerTimes.map((p) => {
            const isNext = snapshot.nextPrayer?.entry.name === p.name;
            const passed = p.timeMinutes < nowMinutes;
            return (
              <div
                key={p.name}
                className={`rounded-lg border px-3.5 py-3 transition-colors ${
                  isNext
                    ? 'border-[#E5A93C]/55 bg-[#E5A93C]/10'
                    : 'border-[#1E2636] bg-[#0F131D]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold ${isNext ? 'text-[#F5CB74]' : 'text-[#9AA8C1]'}`}>
                    {p.name}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {isNext ? 'Next' : passed ? 'Done' : p.isHardAnchor ? 'Locked' : 'Marker'}
                  </span>
                </div>
                <p className="font-mono-tabular mt-1.5 text-base font-semibold text-[#F8FAFC]">
                  {formatMinutesTo12h(p.timeMinutes)}
                </p>
                <p className="font-mono-tabular mt-0.5 text-[11px] text-[#7D8CA8]">
                  {p.isHardAnchor
                    ? `${formatMinutesTo12h(p.windowStartMinutes).replace(/ (AM|PM)/, '')}–${formatMinutesTo12h(p.windowEndMinutes).replace(/ (AM|PM)/, '')}`
                    : 'Solar reference'}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* LOWER 2-COLUMN WORKSPACE: DAILY 5-MIN RADAR + RECALL & PARKING LOT */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Daily 5-Minute Radar ("Stay Updated") */}
        <section
          aria-label="Daily 5-Minute Radar"
          className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2636] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">Daily 5-Minute Radar</h2>
              <p className="mt-0.5 text-xs text-[#8C9BB5]">
                High-signal executive briefs across your active disciplines — read or listen hands-free
              </p>
            </div>
            <button
              type="button"
              disabled={refreshingRadar}
              onClick={handleRadarRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-2 text-xs font-medium text-[#E6ECF5] transition-colors hover:bg-[#1E273B] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingRadar ? 'animate-spin' : ''}`} />
              {refreshingRadar ? 'Synthesizing...' : 'Refresh with Gemini'}
            </button>
          </div>

          {radarError && (
            <div className="mt-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
              {radarError}
            </div>
          )}

          <div className="mt-4 divide-y divide-[#1E2636]">
            {radarBriefs.map((brief) => (
              <article key={brief.id} className="py-4 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8C9BB5]">
                  <span>
                    {brief.domain} · {brief.readMinutes} min read · {brief.read ? 'Reviewed' : 'Unread'}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleBriefAudio(brief)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
                    >
                      {speakingBriefId === brief.id ? (
                        <>
                          <Square className="h-3 w-3" /> Stop Audio
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" /> Listen
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkBriefRead(brief.id)}
                      className="text-xs font-medium text-[#38BDF8] hover:underline whitespace-nowrap shrink-0"
                    >
                      {brief.read ? 'Mark Unread' : 'Mark Reviewed'}
                    </button>
                  </div>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-[#F8FAFC]">{brief.headline}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#B6C2D9]">{brief.signalSummary}</p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <p className="text-[#8C9BB5]">
                    <span className="font-semibold text-[#CBD5E1]">Classical Anchor: </span>
                    {brief.classicalAnchor}
                  </p>
                  <p className="text-[#8C9BB5]">
                    <span className="font-semibold text-[#E5A93C]">5-Min Action: </span>
                    {brief.actionableTakeaway}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Right Column: Due SM-2 Recall + Distraction Parking Lot */}
        <div className="space-y-6 lg:col-span-5">
          {/* Active Recall & SM-2 Card */}
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#F8FAFC]">Spaced Repetition Queue</h2>
                <p className="mt-0.5 text-xs text-[#8C9BB5]">SM-2 cadence: 1d · 3d · 7d · 21d auto-alarms</p>
              </div>
              <span className="font-mono-tabular text-2xl font-semibold text-[#38BDF8]">
                {dueFlashcards.length}
              </span>
            </div>
            <p className="mt-3 text-sm text-[#B6C2D9]">
              {dueFlashcards.length > 0
                ? `${dueFlashcards.length} active recall cards are due today across ${new Set(dueFlashcards.map((c) => c.trackId)).size} learning tracks.`
                : 'All scheduled recall reviews are cleared for today.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('recall')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E293B] border border-[#334155] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#273549] whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5 text-[#38BDF8]" />
                Run 3-Minute Recall Drill
              </button>
              <button
                type="button"
                onClick={() => onNavigate('learning')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#232B3D] px-3.5 py-2 text-xs font-medium text-[#9AA8C1] transition-colors hover:text-[#F8FAFC] whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Learning Hub
              </button>
            </div>
          </section>

          {/* Distraction Parking Lot */}
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#F8FAFC]">Distraction Parking Lot</h2>
                <p className="mt-0.5 text-xs text-[#8C9BB5]">
                  Dump off-task urges in 3 seconds · Review after your block ends
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-[#8C9BB5]">
                {unprocessedThoughts.length} parked
              </span>
            </div>

            <form onSubmit={handleQuickThoughtSubmit} className="mt-4 flex gap-2">
              <label htmlFor="dashboard-parking-input" className="sr-only">
                Dashboard parking lot thought
              </label>
              <input
                id="dashboard-parking-input"
                type="text"
                value={quickThought}
                onChange={(e) => setQuickThought(e.target.value)}
                placeholder="Park an off-task thought without breaking focus..."
                className="min-w-0 flex-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#1F293D] whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#E5A93C]" />
                Park
              </button>
            </form>

            {unprocessedThoughts.length > 0 ? (
              <ul className="mt-4 divide-y divide-[#1E2636]">
                {unprocessedThoughts.slice(0, 4).map((thought) => (
                  <li key={thought.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm text-[#DCE4F2]">{thought.text}</p>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {thought.capturedAt} · During {thought.blockTitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMarkThoughtProcessed(thought.id)}
                      className="text-xs font-medium text-[#22C55E] hover:underline whitespace-nowrap shrink-0"
                    >
                      Clear
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-xs text-[#64748B]">
                No unprocessed thoughts parked. Your focus buffer is clear.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

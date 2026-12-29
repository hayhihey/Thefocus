import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  Coffee,
  Eye,
  Headphones,
  Lock,
  Nfc,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  FocusPreferences,
  ParkingLotThought,
  ScheduledBlock,
  UltradianPreset,
} from '../types';
import { formatCountdown, formatMinutesTo12h } from '../utils/prayerTimes';
import { playToneSequence } from '../utils/audio';
import {
  SOUNDSCAPE_OPTIONS,
  soundscapeEngine,
  type SoundscapeId,
} from '../utils/soundscapes';

interface FocusLockOverlayProps {
  block: ScheduledBlock | null;
  startWithIgnition?: boolean;
  focusPrefs: FocusPreferences;
  parkingLot: ParkingLotThought[];
  activeSoundscape: SoundscapeId;
  onChangeSoundscape: (id: SoundscapeId) => void;
  onChangeUltradian: (preset: UltradianPreset) => void;
  onAddParkingThought: (text: string, blockTitle: string) => void;
  onToggleChecklistItem: (goalId: string, itemId: string) => void;
  onFinishSession: (minutesCompleted: number, launchRecall: boolean) => void;
  onExitEarly: (reason: string) => void;
}

const ULTRADIAN_MAP: Record<UltradianPreset, { workMin: number; breakMin: number; label: string }> = {
  '50/10': { workMin: 50, breakMin: 10, label: '50/10 Deep Work' },
  '90/15': { workMin: 90, breakMin: 15, label: '90/15 Ultradian' },
  '25/5': { workMin: 25, breakMin: 5, label: '25/5 Gentle Sprint' },
};

const BREATH_PHASES = [
  { label: 'Inhale slowly', seconds: 4 },
  { label: 'Hold gently', seconds: 4 },
  { label: 'Exhale completely', seconds: 4 },
  { label: 'Rest empty', seconds: 4 },
];

export const FocusLockOverlay: React.FC<FocusLockOverlayProps> = ({
  block,
  startWithIgnition = false,
  focusPrefs,
  parkingLot,
  activeSoundscape,
  onChangeSoundscape,
  onChangeUltradian,
  onAddParkingThought,
  onToggleChecklistItem,
  onFinishSession,
  onExitEarly,
}) => {
  const preset = ULTRADIAN_MAP[focusPrefs.ultradianPreset];
  const fullBlockDurationMin = block
    ? Math.min(preset.workMin, Math.max(10, block.endMinutes - block.startMinutes))
    : preset.workMin;

  const [phase, setPhase] = useState<'ignition' | 'focus' | 'break' | 'post-review'>(
    startWithIgnition ? 'ignition' : 'focus'
  );
  const [secondsLeft, setSecondsLeft] = useState(
    startWithIgnition ? 120 : fullBlockDurationMin * 60
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(true);
  const [volume, setVolume] = useState(0.28);

  const [showBreathGuide, setShowBreathGuide] = useState(false);
  const [showEyeRest, setShowEyeRest] = useState(false);
  const [breathTick, setBreathTick] = useState(0);

  const [thoughtInput, setThoughtInput] = useState('');
  const [sessionThoughts, setSessionThoughts] = useState<string[]>([]);

  const [showExitModal, setShowExitModal] = useState(false);
  const [exitReason, setExitReason] = useState('');
  const [nfcCode, setNfcCode] = useState('');
  const [exitError, setExitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isRunning || phase === 'post-review') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (focusPrefs.audioEnabled) playToneSequence(phase === 'ignition' ? 'chime' : 'wrapup');
          if (phase === 'ignition') {
            setPhase('focus');
            return fullBlockDurationMin * 60;
          }
          if (phase === 'focus') {
            setPhase('post-review');
            return 0;
          }
          setPhase('focus');
          return preset.workMin * 60;
        }
        return prev - 1;
      });
      if (phase === 'focus' || phase === 'ignition') {
        setElapsedSeconds((e) => e + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, phase, focusPrefs.audioEnabled, preset.workMin, fullBlockDurationMin]);

  // 4-4-4-4 Box Breathing calm timer
  useEffect(() => {
    if (!showBreathGuide) return;
    const id = window.setInterval(() => setBreathTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [showBreathGuide]);

  const breathPhaseIndex = Math.floor((breathTick % 16) / 4);
  const breathSecondInPhase = (breathTick % 4) + 1;

  const handlePresetSwitch = (nextPreset: UltradianPreset) => {
    onChangeUltradian(nextPreset);
    setPhase('focus');
    setSecondsLeft(ULTRADIAN_MAP[nextPreset].workMin * 60);
  };

  const handleParkThought = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = thoughtInput.trim();
    if (!cleaned) return;
    onAddParkingThought(cleaned, block?.title ?? 'Deep Focus Lock');
    setSessionThoughts((prev) => [cleaned, ...prev]);
    setThoughtInput('');
  };

  const handleConfirmEmergencyExit = (e: React.FormEvent) => {
    e.preventDefault();
    if (exitReason.trim().length < 15) {
      setExitError('Write at least 15 characters explaining why this interruption cannot wait for your break.');
      return;
    }
    onExitEarly(exitReason.trim());
  };

  const activeTitle = block?.title ?? 'Unbroken Deep Focus Session';
  const parkedDuringBlock = parkingLot.filter((p) => !p.processed);
  const nextSingleStep = block?.checklist.find((item) => !item.done) ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Deep Focus Lock Mode"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#07090D] text-[#E6ECF5]"
    >
      {/* Minimal Lock Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1A2130] px-6 py-4">
        <div className="flex items-center gap-3">
          <Lock className="h-4 w-4 text-[#E5A93C]" />
          <span className="font-display text-sm font-semibold text-[#F8FAFC]">
            Deep Focus Lock
          </span>
          <span className="text-xs text-[#7D8CA8]">
            · Streak {focusPrefs.unbrokenStreakDays} days · Dopamine Shield Active
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBreathTick(0);
              setShowBreathGuide((s) => !s);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showBreathGuide
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#BAE6FD]'
                : 'border-[#1E2636] bg-[#0F131D] text-[#9AA8C1] hover:text-[#F8FAFC]'
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            {showBreathGuide ? 'Hide Calm Breath' : 'Calm Reset (4-4-4)'}
          </button>

          <button
            type="button"
            onClick={() => setShowEyeRest((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              showEyeRest
                ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#86EFAC]'
                : 'border-[#1E2636] bg-[#0F131D] text-[#9AA8C1] hover:text-[#F8FAFC]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            20-20-20 Stretch
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-[#1E2636] bg-[#0F131D] p-1">
            {(['25/5', '50/10', '90/15'] as UltradianPreset[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handlePresetSwitch(key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                  focusPrefs.ultradianPreset === key
                    ? 'bg-[#232B3D] text-[#F8FAFC]'
                    : 'text-[#7D8CA8] hover:text-[#E6ECF5]'
                }`}
              >
                {ULTRADIAN_MAP[key].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowExitModal(true);
              setExitError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3.5 py-2 text-xs font-medium text-[#FCA5A5] transition-colors hover:bg-[#EF4444]/20 whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Emergency Exit
          </button>
        </div>
      </div>

      {showEyeRest && (
        <div className="border-b border-[#22C55E]/30 bg-[#0E1815] px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="text-[#86EFAC]">
            <strong>20-20-20 Eye-Rest & Micro-Stretch:</strong> Look 20 feet away for 20 seconds, roll shoulders back 5x, and unclench your jaw.
          </p>
          <button
            type="button"
            onClick={() => setShowEyeRest(false)}
            className="text-[#CBD5E1] hover:text-white"
          >
            Done Stretching
          </button>
        </div>
      )}

      {/* Optional 4-4-4 Box Breathing Calm Bar */}
      {showBreathGuide && (
        <div className="border-b border-[#1E2636] bg-[#0D1524] px-6 py-3.5">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Wind className="h-4 w-4 text-[#38BDF8]" />
              <div>
                <p className="text-sm font-semibold text-[#F8FAFC]">
                  {BREATH_PHASES[breathPhaseIndex].label}{' '}
                  <span className="font-mono-tabular text-[#38BDF8]">({breathSecondInPhase} / 4s)</span>
                </p>
                <p className="text-xs text-[#8C9BB5]">
                  Three calm cycles lower mental resistance and make deep study feel effortless.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowBreathGuide(false)}
              className="text-xs font-medium text-[#9AA8C1] hover:text-[#F8FAFC]"
            >
              Ready to Focus
            </button>
          </div>
        </div>
      )}

      {/* Center Lock Workspace */}
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-6 py-8">
        {phase === 'post-review' ? (
          <div className="rounded-xl border border-[#232B3D] bg-[#121722] p-8">
            <p className="text-xs font-medium text-[#22C55E]">
              Focus Block Complete · {Math.max(1, Math.round(elapsedSeconds / 60))} minutes logged
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-[#F8FAFC]">
              Lock In Retention Before Checking Other Apps
            </h2>
            <p className="mt-2 text-sm text-[#9AA8C1]">
              Review your parked thoughts and lock in memory with a 3-minute Active Recall & Feynman drill (auto-schedules 1d / 3d / 7d / 21d alarms).
            </p>

            {sessionThoughts.length > 0 && (
              <div className="mt-5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                <p className="text-xs font-semibold text-[#E5A93C]">
                  Thoughts Captured During Focus ({sessionThoughts.length})
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-[#DCE4F2]">
                  {sessionThoughts.map((t, i) => (
                    <li key={i}>· {t}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onFinishSession(Math.max(1, Math.round(elapsedSeconds / 60)), true)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
              >
                <Brain className="h-4 w-4" />
                Launch 3-Minute Active Recall Drill
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhase('break');
                  setSecondsLeft(preset.breakMin * 60);
                  setIsRunning(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#2A354D] bg-[#171D2B] px-4 py-2.5 text-sm font-medium text-[#E6ECF5] hover:bg-[#1F293D]"
              >
                <Coffee className="h-4 w-4 text-[#38BDF8]" />
                Take {preset.breakMin}m Ultradian Micro-Break
              </button>
              <button
                type="button"
                onClick={() => onFinishSession(Math.max(1, Math.round(elapsedSeconds / 60)), false)}
                className="rounded-lg px-4 py-2.5 text-sm font-medium text-[#8C9BB5] hover:text-[#F8FAFC]"
              >
                Return to Command Center
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left: Timer, Single-Step Spotlight & Ambient Soundscape */}
            <div className="flex flex-col justify-between rounded-xl border border-[#1E2636] bg-[#0E131D] p-7 lg:col-span-7">
              <div>
                <p className="text-xs font-medium text-[#8C9BB5]">
                  {phase === 'ignition'
                    ? '2-Minute Ease-In Starter · Zero pressure — just begin step one'
                    : phase === 'break'
                    ? `Scheduled Micro-Break (${preset.breakMin}m) — Rest Your Eyes`
                    : block
                    ? `Active Window · ${formatMinutesTo12h(block.startMinutes)} – ${formatMinutesTo12h(block.endMinutes)}`
                    : 'Manual Deep Focus Block'}
                </p>
                <h1 className="mt-2 text-2xl font-semibold text-[#F8FAFC] lg:text-3xl">
                  {phase === 'break' ? 'Ultradian Recovery Break' : activeTitle}
                </h1>
              </div>

              <div className="my-6">
                <p
                  data-testid="focus-lock-timer"
                  className="font-mono-tabular text-6xl font-semibold tracking-tight text-[#F8FAFC] sm:text-7xl"
                >
                  {formatCountdown(secondsLeft)}
                </p>
                <p className="mt-2 text-xs text-[#7D8CA8]">
                  {phase === 'ignition'
                    ? 'After 2:00, seamlessly flows into your full focus block.'
                    : `App-Check Cooldown active · Next micro-break: ${preset.breakMin}m`}
                </p>
              </div>

              {/* Single-Step Spotlight (Eliminates Overwhelm) */}
              {nextSingleStep && phase !== 'break' && (
                <div className="mb-6 rounded-lg border border-[#E5A93C]/35 bg-[#E5A93C]/[0.06] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#E5A93C]">
                        Focus Only On This One Step
                      </p>
                      <p className="mt-1 text-sm font-medium text-[#F8FAFC]">{nextSingleStep.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => block && onToggleChecklistItem(block.sourceId, nextSingleStep.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854] whitespace-nowrap shrink-0"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Done → Next
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsRunning((r) => !r)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#EEB854]"
                >
                  {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {isRunning ? 'Pause Timer' : 'Resume Timer'}
                </button>
                {phase === 'ignition' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhase('focus');
                      setSecondsLeft(fullBlockDurationMin * 60);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-2.5 text-sm font-medium text-[#BAE6FD] hover:bg-[#38BDF8]/20"
                  >
                    <Zap className="h-4 w-4" />
                    Flow Into Full Block
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPhase('post-review')}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-2.5 text-sm font-medium text-[#86EFAC] transition-colors hover:bg-[#22C55E]/20"
                >
                  <Check className="h-4 w-4" />
                  Finish & Drill Now
                </button>
              </div>

              {/* Built-in Ambient Focus Soundscape Bar */}
              <div className="mt-6 border-t border-[#1A2130] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#CBD5E1]">
                    <Headphones className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Ambient Focus Soundscape
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#8C9BB5]">
                    <label htmlFor="focus-sound-vol">Vol</label>
                    <input
                      id="focus-sound-vol"
                      type="range"
                      min={0.05}
                      max={0.8}
                      step={0.05}
                      value={volume}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVolume(v);
                        soundscapeEngine.setVolume(v);
                      }}
                      className="w-20 accent-[#E5A93C]"
                    />
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {SOUNDSCAPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeSoundscape(opt.id)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                        activeSoundscape === opt.id
                          ? 'bg-[#232B3D] text-[#F8FAFC] border border-[#E5A93C]/50'
                          : 'border border-[#1E2636] bg-[#07090D] text-[#8C9BB5] hover:text-[#E6ECF5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Distraction Parking Lot + Active Material Checklist */}
            <div className="flex flex-col gap-6 lg:col-span-5">
              {/* 3-Second Distraction Parking Lot */}
              <div className="rounded-xl border border-[#1E2636] bg-[#0E131D] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">Distraction Parking Lot</h2>
                  <span className="font-mono-tabular text-xs text-[#E5A93C]">
                    {parkedDuringBlock.length} parked
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#8C9BB5]">
                  Urge to check WhatsApp, search something, or switch tabs? Dump it here in 3 seconds and stay locked.
                </p>
                <form onSubmit={handleParkThought} className="mt-3 flex gap-2">
                  <label htmlFor="focus-parking-input" className="sr-only">
                    Capture random thought
                  </label>
                  <input
                    id="focus-parking-input"
                    type="text"
                    value={thoughtInput}
                    onChange={(e) => setThoughtInput(e.target.value)}
                    placeholder="Capture random thought..."
                    className="min-w-0 flex-1 rounded-lg border border-[#232B3D] bg-[#07090D] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Park thought"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1F293D] whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Dump
                  </button>
                </form>

                {sessionThoughts.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-[#1A2130] pt-3 text-xs text-[#B6C2D9]">
                    {sessionThoughts.map((t, idx) => (
                      <li key={idx} className="truncate">
                        · {t}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Active Study / Work Material Checklist */}
              <div className="flex-1 rounded-xl border border-[#1E2636] bg-[#0E131D] p-5">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">All Block Steps</h2>
                {block && block.checklist.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {block.checklist.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onToggleChecklistItem(block.sourceId, item.id)}
                          className="flex w-full items-start gap-2.5 rounded-lg p-2 text-left text-sm transition-colors hover:bg-[#151C2B]"
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              item.done
                                ? 'border-[#22C55E] bg-[#22C55E] text-[#0B0E14]'
                                : 'border-[#33405B]'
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
                  <p className="mt-3 text-xs leading-relaxed text-[#8C9BB5]">
                    Stay single-threaded on this objective until the wrap-up bell rings. Avoid multi-tasking or opening browser tabs outside your study material.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Emergency Exit Friction Prompt */}
      {showExitModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Emergency Exit Friction Prompt"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleConfirmEmergencyExit}
            className="w-full max-w-md rounded-xl border border-[#EF4444]/40 bg-[#121722] p-6"
          >
            <div className="flex items-center gap-2.5 text-[#FCA5A5]">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-base font-semibold text-[#F8FAFC]">Emergency Exit Friction Check</h3>
            </div>
            <p className="mt-2 text-sm text-[#9AA8C1]">
              Quitting a block early breaks dopamine cooldown momentum. Type specifically why you must exit right now:
            </p>
            <label htmlFor="emergency-exit-reason" className="mt-4 block text-xs font-medium text-[#CBD5E1]">
              Reason for quitting early (minimum 15 characters)
            </label>
            <textarea
              id="emergency-exit-reason"
              rows={3}
              value={exitReason}
              onChange={(e) => {
                setExitReason(e.target.value);
                setExitError(null);
              }}
              placeholder="e.g., Urgent family phone call that cannot wait until the micro-break..."
              className="mt-1.5 w-full rounded-lg border border-[#2A354D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#EF4444] focus:outline-none"
            />
            {exitError && <p className="mt-1.5 text-xs text-[#FCA5A5]">{exitError}</p>}

            {/* #15 NFC / QR Desk Tag Unlock */}
            <div className="mt-4 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
                <Nfc className="h-3.5 w-3.5 text-[#38BDF8]" />
                Or Unlock With NFC / QR Desk Tag ({focusPrefs.nfcDeskTagCode || 'DESK-FOCUS-01'})
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Desk tag unlock code"
                  value={nfcCode}
                  onChange={(e) => setNfcCode(e.target.value)}
                  placeholder="Scan tag or type DESK-FOCUS-01"
                  className="font-mono-tabular flex-1 rounded border border-[#232B3D] bg-[#121722] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const expected = (focusPrefs.nfcDeskTagCode || 'DESK-FOCUS-01').toUpperCase();
                    if (nfcCode.trim().toUpperCase() === expected) {
                      onExitEarly(`Verified physical Desk Tag (${expected})`);
                    } else {
                      setExitError(`Desk tag mismatch. Expected ${expected}.`);
                    }
                  }}
                  className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/12 px-3 py-1.5 text-xs font-semibold text-[#7DD3FC]"
                >
                  Tap Unlock
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
              >
                Stay Focused
              </button>
              <button
                type="submit"
                className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 px-4 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/25"
              >
                Confirm Early Exit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

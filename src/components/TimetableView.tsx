import React, { useState } from 'react';
import {
  Bell,
  Check,
  Compass,
  Lock,
  Plus,
  Printer,
  Shield,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  CalculationMethodId,
  FixedCommitment,
  FlexibleGoal,
  PrayerAlertMode,
  PrayerSettings,
  PrayerTimeEntry,
  PreferredWindow,
  ScheduledBlock,
  SmartAlarm,
  TaskPriority,
} from '../types';
import type { FreeGap } from '../utils/scheduler';
import {
  CALCULATION_METHODS,
  formatDurationCompact,
  formatMinutesTo12h,
} from '../utils/prayerTimes';
import type { RegionalClockParts } from '../utils/regionTime';
import { playToneSequence } from '../utils/audio';
import { RegionPickerBar } from './RegionPickerBar';
import { QiblaHijriPanel } from './QiblaHijriPanel';

interface TimetableViewProps {
  regionalClock: RegionalClockParts;
  prayerSettings: PrayerSettings;
  prayerTimes: PrayerTimeEntry[];
  fixedCommitments: FixedCommitment[];
  flexibleGoals: FlexibleGoal[];
  blocks: ScheduledBlock[];
  unscheduledGoals: FlexibleGoal[];
  alarms: SmartAlarm[];
  freeGaps: FreeGap[];
  onUpdatePrayerSettings: (next: PrayerSettings) => void;
  onAddFixedCommitment: (item: Omit<FixedCommitment, 'id'>) => void;
  onDeleteFixedCommitment: (id: string) => void;
  onAddFlexibleGoal: (goal: Omit<FlexibleGoal, 'id'>) => void;
  onDeleteFlexibleGoal: (id: string) => void;
  onToggleGoalCompleted: (id: string) => void;
  onNeed15mGoal: (goalId: string) => void;
  onStartFocusBlock: (block: ScheduledBlock) => void;
  onTriggerAlarm: (alarm: SmartAlarm) => void;
  onParseNaturalSchedule: (text: string) => Promise<string>;
  adhkarChecked: Record<string, boolean>;
  fajrChallengeEnabled: boolean;
  onToggleAdhkar: (id: string) => void;
  onToggleFajrChallenge: (enabled: boolean) => void;
}

export const TimetableView: React.FC<TimetableViewProps> = ({
  regionalClock,
  prayerSettings,
  prayerTimes,
  fixedCommitments,
  blocks,
  unscheduledGoals,
  alarms,
  freeGaps,
  onUpdatePrayerSettings,
  onAddFixedCommitment,
  onDeleteFixedCommitment,
  onAddFlexibleGoal,
  onDeleteFlexibleGoal,
  onToggleGoalCompleted,
  onNeed15mGoal,
  onStartFocusBlock,
  onTriggerAlarm,
  onParseNaturalSchedule,
  adhkarChecked,
  fajrChallengeEnabled,
  onToggleAdhkar,
  onToggleFajrChallenge,
}) => {
  const [subTab, setSubTab] = useState<'timeline' | 'alarms' | 'salah'>('timeline');
  const [nlPrompt, setNlPrompt] = useState('');
  const [nlLoading, setNlLoading] = useState(false);
  const [nlMessage, setNlMessage] = useState<string | null>(null);
  const [nlError, setNlError] = useState<string | null>(null);

  // Add flexible goal state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDuration, setGoalDuration] = useState(40);
  const [goalPriority, setGoalPriority] = useState<TaskPriority>('high');
  const [goalWindow, setGoalWindow] = useState<PreferredWindow>('any');
  const [goalCategory, setGoalCategory] = useState<FlexibleGoal['category']>('work');
  const [goalNotes, setGoalNotes] = useState('');
  const [goalError, setGoalError] = useState<string | null>(null);

  // Add fixed commitment state
  const [fixedTitle, setFixedTitle] = useState('');
  const [fixedStart, setFixedStart] = useState('14:00');
  const [fixedEnd, setFixedEnd] = useState('15:00');
  const [fixedError, setFixedError] = useState<string | null>(null);

  const handleNlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlPrompt.trim()) {
      setNlError('Describe one or more tasks (e.g., "Study Katzung pharmacokinetics 45m high priority").');
      return;
    }
    setNlLoading(true);
    setNlError(null);
    setNlMessage(null);
    try {
      const rationale = await onParseNaturalSchedule(nlPrompt.trim());
      setNlMessage(rationale);
      setNlPrompt('');
    } catch (err) {
      setNlError(err instanceof Error ? err.message : 'Unable to parse schedule with Gemini.');
    } finally {
      setNlLoading(false);
    }
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) {
      setGoalError('Enter a goal title before adding to the auto-scheduler.');
      return;
    }
    setGoalError(null);
    onAddFlexibleGoal({
      title: goalTitle.trim(),
      durationMinutes: Math.max(10, Math.min(240, Number(goalDuration) || 35)),
      priority: goalPriority,
      category: goalCategory,
      preferredWindow: goalWindow,
      notes: goalNotes.trim() || undefined,
      checklist: [],
      completed: false,
    });
    setGoalTitle('');
    setGoalNotes('');
  };

  const handleCreateFixed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fixedTitle.trim()) {
      setFixedError('Enter a commitment title.');
      return;
    }
    const [sh, sm] = fixedStart.split(':').map(Number);
    const [eh, em] = fixedEnd.split(':').map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    if (endMin <= startMin + 5) {
      setFixedError('End time must be after start time.');
      return;
    }
    setFixedError(null);
    onAddFixedCommitment({
      title: fixedTitle.trim(),
      startMinutes: startMin,
      endMinutes: endMin,
      category: 'work',
    });
    setFixedTitle('');
  };

  return (
    <div className="space-y-8">
      {/* Header + Segmented View Selector */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2636] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#F8FAFC]">
            Timetable, Salah Anchors & Auto-Scheduler
          </h1>
          <p className="mt-1 text-sm text-[#8C9BB5]">
            {prayerSettings.cityName}
            {prayerSettings.countryName ? `, ${prayerSettings.countryName}` : ''} ({regionalClock.tzAbbr}) ·{' '}
            {CALCULATION_METHODS[prayerSettings.method].shortLabel} ·{' '}
            {blocks.filter((b) => b.type === 'salah').length} immovable Salah anchors ·{' '}
            {freeGaps.length} open gaps ({formatDurationCompact(freeGaps.reduce((s, g) => s + g.durationMinutes, 0))} free)
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#232B3D] bg-[#121722] p-1">
          {[
            { id: 'timeline', label: 'Auto-Slotted Timeline' },
            { id: 'alarms', label: `Smart Alarms (${alarms.length})` },
            { id: 'salah', label: 'Salah & Buffers' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id
                  ? 'bg-[#232B3D] text-[#F8FAFC]'
                  : 'text-[#8C9BB5] hover:text-[#E6ECF5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gemini Natural-Language Auto-Scheduler Bar */}
      <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-5">
        <form onSubmit={handleNlSubmit} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="nl-scheduler-input" className="text-sm font-semibold text-[#F8FAFC]">
              Gemini Natural-Language Auto-Scheduler
            </label>
            <span className="text-xs text-[#8C9BB5]">
              Automatically parses tasks & slots them into gaps between fixed work and Salah
            </span>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="nl-scheduler-input"
              type="text"
              value={nlPrompt}
              onChange={(e) => {
                setNlPrompt(e.target.value);
                setNlError(null);
              }}
              placeholder='e.g., "Memorize Surah Al-Mulk 25m after Fajr, drill beta-blockers 45m high priority, prototype ESP32 CSI 50m"'
              className="min-w-0 flex-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
            />
            <button
              type="submit"
              disabled={nlLoading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#EEB854] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-4 w-4" />
              {nlLoading ? 'Slotting...' : 'Auto-Slot with Gemini'}
            </button>
          </div>
          {nlError && <p className="text-xs text-[#FCA5A5]">{nlError}</p>}
          {nlMessage && <p className="text-xs text-[#86EFAC]">{nlMessage}</p>}
        </form>
      </section>

      {subTab === 'timeline' && (
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
          {/* Chronological Daily Timetable */}
          <section aria-label="Daily Timetable" className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 xl:col-span-8">
            <div className="flex items-center justify-between border-b border-[#1E2636] pb-4">
              <h2 className="text-base font-semibold text-[#F8FAFC]">Today’s Protected Timetable</h2>
              <span className="text-xs text-[#8C9BB5]">
                Salah windows locked · Flexible blocks auto-reflow
              </span>
            </div>

            {unscheduledGoals.length > 0 && (
              <div className="mt-4 rounded-lg border border-[#D97706]/40 bg-[#D97706]/10 px-4 py-3 text-xs text-[#FCD34D]">
                {unscheduledGoals.length} flexible goal(s) could not fit today without overlapping Salah or fixed commitments:{' '}
                {unscheduledGoals.map((g) => g.title).join(', ')}.
              </div>
            )}

            <div className="mt-4 divide-y divide-[#1E2636]">
              {blocks.map((block) => {
                const duration = block.endMinutes - block.startMinutes;
                const isSalah = block.type === 'salah';
                const isFixed = block.type === 'fixed';

                return (
                  <div
                    key={block.id}
                    className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between ${
                      isSalah ? 'rounded-lg bg-[#E5A93C]/[0.05] px-3.5 my-1.5 border border-[#E5A93C]/25' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="w-36 shrink-0">
                        <p className="font-mono-tabular text-sm font-semibold text-[#F8FAFC] whitespace-nowrap">
                          {formatMinutesTo12h(block.startMinutes)}
                        </p>
                        <p className="font-mono-tabular text-xs text-[#7D8CA8] whitespace-nowrap">
                          {formatMinutesTo12h(block.endMinutes)} · {formatDurationCompact(duration)}
                        </p>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {isSalah && <Compass className="h-3.5 w-3.5 shrink-0 text-[#E5A93C]" />}
                          {isFixed && <Lock className="h-3.5 w-3.5 shrink-0 text-[#7D8CA8]" />}
                          <h3
                            className={`truncate text-sm font-semibold ${
                              block.completed
                                ? 'text-[#64748B] line-through'
                                : isSalah
                                ? 'text-[#F5CB74]'
                                : 'text-[#F8FAFC]'
                            }`}
                          >
                            {block.title}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-xs text-[#8C9BB5]">
                          {isSalah && block.exactPrayerMinutes !== undefined
                            ? `Adhan ${formatMinutesTo12h(block.exactPrayerMinutes)} · Hard Immovable Anchor · Wudu & Post-Salah Protected`
                            : isFixed
                            ? `Fixed Commitment · ${block.notes || 'Protected window'}`
                            : `${block.category} · ${block.priority} priority${block.notes ? ` · ${block.notes}` : ''}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isSalah && !isFixed && (
                        <>
                          <button
                            type="button"
                            onClick={() => onStartFocusBlock(block)}
                            aria-label={`Focus on ${block.title}`}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E5A93C]/40 bg-[#E5A93C]/10 px-2.5 py-1.5 text-xs font-medium text-[#F5CB74] hover:bg-[#E5A93C]/20 whitespace-nowrap"
                          >
                            <Shield className="h-3 w-3" />
                            Focus
                          </button>
                          <button
                            type="button"
                            onClick={() => onNeed15mGoal(block.sourceId)}
                            aria-label={`Add 15 minutes to ${block.title}`}
                            className="inline-flex items-center gap-1 rounded-md border border-[#2A354D] bg-[#171D2B] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] hover:bg-[#1E273B] whitespace-nowrap"
                          >
                            <Plus className="h-3 w-3" />
                            +15m
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleGoalCompleted(block.sourceId)}
                            aria-label={`Mark ${block.title} complete`}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                              block.completed
                                ? 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#86EFAC]'
                                : 'border-[#232B3D] text-[#9AA8C1] hover:text-[#F8FAFC]'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                            {block.completed ? 'Done' : 'Complete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFlexibleGoal(block.sourceId)}
                            aria-label={`Delete ${block.title}`}
                            className="rounded-md p-1.5 text-[#64748B] hover:bg-[#1C2436] hover:text-[#FCA5A5]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {isFixed && (
                        <button
                          type="button"
                          onClick={() => onDeleteFixedCommitment(block.sourceId)}
                          aria-label={`Remove fixed commitment ${block.title}`}
                          className="rounded-md p-1.5 text-[#64748B] hover:bg-[#1C2436] hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right Column: Add Flexible Goal + Add Fixed Commitment */}
          <div className="space-y-6 xl:col-span-4">
            <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-5">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Add Flexible Goal (Auto-Slotted)</h2>
              <p className="mt-0.5 text-xs text-[#8C9BB5]">
                Placed automatically into the earliest matching gap around Salah.
              </p>

              <form onSubmit={handleCreateGoal} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="flex-goal-title" className="block text-xs font-medium text-[#CBD5E1]">
                    Goal Title
                  </label>
                  <input
                    id="flex-goal-title"
                    type="text"
                    value={goalTitle}
                    onChange={(e) => {
                      setGoalTitle(e.target.value);
                      setGoalError(null);
                    }}
                    placeholder="e.g., Review Katzung Renal Pharmacology"
                    className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="flex-goal-duration" className="block text-xs font-medium text-[#CBD5E1]">
                      Duration (min)
                    </label>
                    <input
                      id="flex-goal-duration"
                      type="number"
                      min={10}
                      max={180}
                      value={goalDuration}
                      onChange={(e) => setGoalDuration(Number(e.target.value))}
                      className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="flex-goal-priority" className="block text-xs font-medium text-[#CBD5E1]">
                      Priority
                    </label>
                    <select
                      id="flex-goal-priority"
                      value={goalPriority}
                      onChange={(e) => setGoalPriority(e.target.value as TaskPriority)}
                      className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="flex-goal-window" className="block text-xs font-medium text-[#CBD5E1]">
                      Preferred Slot
                    </label>
                    <select
                      id="flex-goal-window"
                      value={goalWindow}
                      onChange={(e) => setGoalWindow(e.target.value as PreferredWindow)}
                      className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                    >
                      <option value="post-fajr">Post-Fajr</option>
                      <option value="morning">Morning</option>
                      <option value="afternoon">Afternoon</option>
                      <option value="evening">Evening</option>
                      <option value="any">Any Open Gap</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="flex-goal-category" className="block text-xs font-medium text-[#CBD5E1]">
                      Track / Domain
                    </label>
                    <select
                      id="flex-goal-category"
                      value={goalCategory}
                      onChange={(e) => setGoalCategory(e.target.value as FlexibleGoal['category'])}
                      className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                    >
                      <option value="quran">Qur’an & Islamic</option>
                      <option value="pharmacy">Pharmacy & Clinical</option>
                      <option value="hardware">Hardware & Embedded</option>
                      <option value="innovation">Innovation</option>
                      <option value="finance">Finance & Strategy</option>
                      <option value="leadership">Leadership</option>
                      <option value="work">Work</option>
                      <option value="personal">Personal</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="flex-goal-notes" className="block text-xs font-medium text-[#CBD5E1]">
                    Notes (Optional)
                  </label>
                  <input
                    id="flex-goal-notes"
                    type="text"
                    value={goalNotes}
                    onChange={(e) => setGoalNotes(e.target.value)}
                    placeholder="Key pages, target objective..."
                    className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>

                {goalError && <p className="text-xs text-[#FCA5A5]">{goalError}</p>}

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0B0E14] transition-colors hover:bg-[#EEB854]"
                >
                  <Plus className="h-4 w-4" />
                  Auto-Slot Into Timetable
                </button>
              </form>
            </section>

            {/* Fixed Commitment Form */}
            <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-5">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Add Fixed Commitment</h2>
              <p className="mt-0.5 text-xs text-[#8C9BB5]">
                Work shifts, commute, or sleep windows ({fixedCommitments.length} active).
              </p>

              <form onSubmit={handleCreateFixed} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="fixed-title" className="block text-xs font-medium text-[#CBD5E1]">
                    Commitment Name
                  </label>
                  <input
                    id="fixed-title"
                    type="text"
                    value={fixedTitle}
                    onChange={(e) => {
                      setFixedTitle(e.target.value);
                      setFixedError(null);
                    }}
                    placeholder="e.g., Evening Commute"
                    className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="fixed-start" className="block text-xs font-medium text-[#CBD5E1]">
                      Start Time
                    </label>
                    <input
                      id="fixed-start"
                      type="time"
                      value={fixedStart}
                      onChange={(e) => setFixedStart(e.target.value)}
                      className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="fixed-end" className="block text-xs font-medium text-[#CBD5E1]">
                      End Time
                    </label>
                    <input
                      id="fixed-end"
                      type="time"
                      value={fixedEnd}
                      onChange={(e) => setFixedEnd(e.target.value)}
                      className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                    />
                  </div>
                </div>
                {fixedError && <p className="text-xs text-[#FCA5A5]">{fixedError}</p>}
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#1F293D]"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Add Fixed Window
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      {subTab === 'alarms' && (
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2636] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F8FAFC]">Auto-Generated Smart Alarms</h2>
              <p className="mt-0.5 text-xs text-[#8C9BB5]">
                Zero manual alarm creation — prep warnings, start bells, wrap-up chimes, and Salah Adhan alerts update live with your timetable.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playToneSequence('chime')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#E5A93C]" />
              Test Chime
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#1E2636] text-xs text-[#8C9BB5]">
                  <th className="py-2.5 pr-4 font-medium">Trigger Time</th>
                  <th className="py-2.5 pr-4 font-medium">Alarm Event</th>
                  <th className="py-2.5 pr-4 font-medium">Alert Type</th>
                  <th className="py-2.5 pr-4 font-medium">Sound Policy</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2130]">
                {alarms.map((alarm) => (
                  <tr key={alarm.id} className="hover:bg-[#161C29]">
                    <td className="font-mono-tabular py-3 pr-4 font-medium text-[#F8FAFC] whitespace-nowrap">
                      {formatMinutesTo12h(alarm.triggerMinutes)}
                    </td>
                    <td className="py-3 pr-4 text-[#DCE4F2]">{alarm.title}</td>
                    <td className="py-3 pr-4 text-xs text-[#9AA8C1] whitespace-nowrap">
                      {alarm.kind === 'salah-adhan'
                        ? 'Salah Adhan'
                        : alarm.kind === 'prep'
                        ? 'Prep Warning'
                        : alarm.kind === 'wrapup'
                        ? 'End Wrap-Up'
                        : 'Block Start'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#8C9BB5] whitespace-nowrap">
                      {alarm.alertMode} {alarm.silentOverride ? '· Silent Override' : ''}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onTriggerAlarm(alarm)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#E5A93C] hover:underline whitespace-nowrap"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        Preview Alarm
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'salah' && (
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-6">
          <div className="border-b border-[#1E2636] pb-4">
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Regional Prayer Times (Salah) Calculation & Buffer Engine
            </h2>
            <p className="mt-1 text-xs text-[#8C9BB5]">
              Pick your country and city (Nigeria WAT, Saudi AST, UK, USA, and more) — times and live countdowns adapt immediately to that region’s local clock.
            </p>
          </div>

          <RegionPickerBar
            prayerSettings={prayerSettings}
            regionalClock={regionalClock}
            onSelectRegion={onUpdatePrayerSettings}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="salah-method" className="block text-xs font-medium text-[#CBD5E1]">
                Calculation Method
              </label>
              <select
                id="salah-method"
                value={prayerSettings.method}
                onChange={(e) =>
                  onUpdatePrayerSettings({ ...prayerSettings, method: e.target.value as CalculationMethodId })
                }
                className="mt-1.5 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
              >
                {(Object.keys(CALCULATION_METHODS) as CalculationMethodId[]).map((id) => (
                  <option key={id} value={id}>
                    {CALCULATION_METHODS[id].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="salah-asr" className="block text-xs font-medium text-[#CBD5E1]">
                Asr Juristic Method
              </label>
              <select
                id="salah-asr"
                value={prayerSettings.asrJuristic}
                onChange={(e) =>
                  onUpdatePrayerSettings({
                    ...prayerSettings,
                    asrJuristic: e.target.value as 'standard' | 'hanafi',
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
              >
                <option value="standard">Standard (Shafi‘i / Maliki / Hanbali)</option>
                <option value="hanafi">Hanafi (2x shadow)</option>
              </select>
            </div>

            <div>
              <label htmlFor="salah-pre-buffer" className="block text-xs font-medium text-[#CBD5E1]">
                Pre-Salah Wudu & Prep Buffer (minutes)
              </label>
              <input
                id="salah-pre-buffer"
                type="number"
                min={0}
                max={45}
                value={prayerSettings.preBufferMinutes}
                onChange={(e) =>
                  onUpdatePrayerSettings({
                    ...prayerSettings,
                    preBufferMinutes: Math.max(0, Math.min(45, Number(e.target.value) || 0)),
                  })
                }
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="salah-post-buffer" className="block text-xs font-medium text-[#CBD5E1]">
                Post-Salah Sunnah & Transition Buffer (minutes)
              </label>
              <input
                id="salah-post-buffer"
                type="number"
                min={5}
                max={60}
                value={prayerSettings.postBufferMinutes}
                onChange={(e) =>
                  onUpdatePrayerSettings({
                    ...prayerSettings,
                    postBufferMinutes: Math.max(5, Math.min(60, Number(e.target.value) || 15)),
                  })
                }
                className="font-mono-tabular mt-1.5 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2.5 text-sm text-[#DCE4F2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prayerSettings.includeTahajjud}
                  onChange={(e) =>
                    onUpdatePrayerSettings({ ...prayerSettings, includeTahajjud: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#E5A93C]"
                />
                Include Tahajjud (last third of night)
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#DCE4F2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prayerSettings.silentModeOverride}
                  onChange={(e) =>
                    onUpdatePrayerSettings({ ...prayerSettings, silentModeOverride: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#E5A93C]"
                />
                Silent-mode override for Salah Adhan alerts
              </label>
            </div>
          </div>

          {/* Per-Prayer Alert Mode Table */}
          <div className="border-t border-[#1E2636] pt-5">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Per-Prayer Alert & Calculated Windows</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1E2636] text-xs text-[#8C9BB5]">
                    <th className="py-2 pr-4 font-medium">Prayer</th>
                    <th className="py-2 pr-4 font-medium">Adhan Time</th>
                    <th className="py-2 pr-4 font-medium">Protected Anchor Window</th>
                    <th className="py-2 font-medium">Alert Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2130]">
                  {prayerTimes.map((pt) => (
                    <tr key={pt.name}>
                      <td className="py-2.5 pr-4 font-medium text-[#F8FAFC]">{pt.name}</td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-[#E5A93C]">
                        {formatMinutesTo12h(pt.timeMinutes)}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-xs text-[#9AA8C1]">
                        {pt.isHardAnchor
                          ? `${formatMinutesTo12h(pt.windowStartMinutes)} – ${formatMinutesTo12h(pt.windowEndMinutes)}`
                          : 'Reference marker only'}
                      </td>
                      <td className="py-2.5">
                        {pt.name === 'Sunrise' ? (
                          <span className="text-xs text-[#64748B]">Silent visual marker</span>
                        ) : (
                          <select
                            aria-label={`${pt.name} alert mode`}
                            value={
                              prayerSettings.alertModes[
                                pt.name as keyof PrayerSettings['alertModes']
                              ] ?? 'adhan'
                            }
                            onChange={(e) =>
                              onUpdatePrayerSettings({
                                ...prayerSettings,
                                alertModes: {
                                  ...prayerSettings.alertModes,
                                  [pt.name]: e.target.value as PrayerAlertMode,
                                },
                              })
                            }
                            className="rounded-md border border-[#232B3D] bg-[#0B0E14] px-2.5 py-1 text-xs text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                          >
                            <option value="adhan">Adhan Tone</option>
                            <option value="chime">Gentle Chime</option>
                            <option value="silent-visual">Silent Visual</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t border-[#1E2636] pt-6">
            <QiblaHijriPanel
              prayerSettings={prayerSettings}
              adhkarChecked={adhkarChecked}
              fajrChallengeEnabled={fajrChallengeEnabled}
              onUpdatePrayerSettings={onUpdatePrayerSettings}
              onToggleAdhkar={onToggleAdhkar}
              onToggleFajrChallenge={onToggleFajrChallenge}
            />
          </div>
        </section>
      )}

      {/* #46 Printable Timetable PDF Footer Action */}
      <div className="flex justify-end print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#E5A93C]/60"
        >
          <Printer className="h-3.5 w-3.5 text-[#E5A93C]" />
          Print / Save Weekly Timetable PDF
        </button>
      </div>
    </div>
  );
};

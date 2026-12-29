import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Flame,
  HeartPulse,
  Shield,
  Users,
} from 'lucide-react';
import type { FocusFlowState, PrayerName, SalahHabitItem, UltradianPreset } from '../types';
import {
  buildAccountabilityDigest,
  DEFAULT_WEEKLY_HEATMAP,
  evaluateBurnoutRisk,
} from '../utils/focusPower';
import { formatCountdown } from '../utils/prayerTimes';

interface AnalyticsCoWorkViewProps {
  state: FocusFlowState;
  regionalLabel: string;
  onUpdateSleepHours: (hours: number) => void;
  onApplyRecommendedPreset: (preset: UltradianPreset) => void;
  onToggleHabit: (habitId: string) => void;
  onAddHabit: (title: string, anchorPrayer: PrayerName) => void;
  onUseStreakShield: () => void;
}

const WINDOWS = ['Post-Fajr', 'Morning', 'Afternoon', 'Evening'];

export const AnalyticsCoWorkView: React.FC<AnalyticsCoWorkViewProps> = ({
  state,
  regionalLabel,
  onUpdateSleepHours,
  onApplyRecommendedPreset,
  onToggleHabit,
  onAddHabit,
  onUseStreakShield,
}) => {
  const sleepHours = state.focusPrefs.sleepHoursLastNight ?? 7.0;
  const burnout = useMemo(
    () => evaluateBurnoutRisk(sleepHours, state.focusPrefs.totalFocusedMinutesToday),
    [sleepHours, state.focusPrefs.totalFocusedMinutesToday]
  );

  const heatmap = state.focusHistoryMinutes ?? DEFAULT_WEEKLY_HEATMAP;
  const weeklyTotal = Object.values(heatmap)
    .flat()
    .reduce((acc, v) => acc + v, 0);

  // #47 Silent Co-Working Focus Room (synchronized to global UTC 60-minute clock: 00-49 Focus, 50-59 Break)
  const [roomJoined, setRoomJoined] = useState(false);
  const [roomTick, setRoomTick] = useState(() => new Date());
  const [roomGoal, setRoomGoal] = useState('');

  useEffect(() => {
    const t = window.setInterval(() => setRoomTick(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const utcMin = roomTick.getUTCMinutes();
  const utcSec = roomTick.getUTCSeconds();
  const inFocusPhase = utcMin < 50;
  const remainingRoomSec = inFocusPhase ? (50 - utcMin) * 60 - utcSec : (60 - utcMin) * 60 - utcSec;

  // #48 Accountability Digest
  const [digestCopied, setDigestCopied] = useState(false);
  const digestText = useMemo(
    () => buildAccountabilityDigest(state, regionalLabel),
    [state, regionalLabel]
  );

  // #49 Salah-Anchored Habit Stack
  const habits: SalahHabitItem[] = state.salahHabits ?? [];
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitAnchor, setNewHabitAnchor] = useState<PrayerName>('Fajr');

  return (
    <div className="space-y-8">
      <div className="border-b border-[#1E2636] pb-5">
        <h1 className="text-2xl font-semibold text-[#F8FAFC]">
          Focus Analytics, Burnout Guard & Silent Co-Working
        </h1>
        <p className="mt-1 text-sm text-[#8C9BB5]">
          Weekly focus intensity heatmap, sleep-debt cognitive guard, zero-chat body doubling, and Salah-anchored habit stacking.
        </p>
      </div>

      {/* Row 1: #13 Weekly Time-Audit & Focus Heatmap + #14 Burnout Guard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-xl border border-[#232B3D] bg-[#121722] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
                <Activity className="h-4 w-4 text-[#E5A93C]" />
                Weekly Focus Heatmap & Time Audit
              </h2>
              <p className="mt-0.5 text-xs text-[#8C9BB5]">
                Minutes of deep focus across daily solar windows · Total: <span className="font-mono-tabular text-[#E5A93C]">{Math.round(weeklyTotal / 60)}h {weeklyTotal % 60}m</span>
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[#7D8CA8]">
                  <th className="pb-2 pr-3 font-medium">Day</th>
                  {WINDOWS.map((w) => (
                    <th key={w} className="pb-2 px-1.5 font-medium text-center">{w}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2130]">
                {Object.entries(heatmap).map(([day, vals]) => (
                  <tr key={day}>
                    <td className="py-2 pr-3 font-medium text-[#CBD5E1]">{day}</td>
                    {vals.map((mins, idx) => {
                      const intensity =
                        mins >= 90
                          ? 'bg-[#E5A93C]/35 text-[#F8FAFC] border-[#E5A93C]/50'
                          : mins >= 55
                          ? 'bg-[#E5A93C]/18 text-[#F5CB74] border-[#E5A93C]/30'
                          : mins >= 30
                          ? 'bg-[#1D283E] text-[#CBD5E1] border-[#2A354D]'
                          : 'bg-[#0B0E14] text-[#64748B] border-[#1E2636]';
                      return (
                        <td key={idx} className="py-1.5 px-1.5">
                          <div className={`font-mono-tabular rounded border py-1.5 text-center text-[11px] ${intensity}`}>
                            {mins}m
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
            <HeartPulse className="h-4 w-4 text-[#E5A93C]" />
            Burnout Guard & Sleep-Debt Detector
          </h2>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sleep-hours-slider" className="text-[#CBD5E1]">
                Last Night’s Sleep Duration
              </label>
              <span className="font-mono-tabular font-semibold text-[#E5A93C]">
                {sleepHours.toFixed(1)} hrs
              </span>
            </div>
            <input
              id="sleep-hours-slider"
              type="range"
              min={3.5}
              max={9.5}
              step={0.5}
              value={sleepHours}
              onChange={(e) => onUpdateSleepHours(Number(e.target.value))}
              className="mt-2 w-full accent-[#E5A93C]"
            />
          </div>

          <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#8C9BB5]">Cognitive Readiness</span>
              <span
                className={`font-semibold uppercase ${
                  burnout.level === 'optimal'
                    ? 'text-[#22C55E]'
                    : burnout.level === 'caution'
                    ? 'text-[#E5A93C]'
                    : 'text-[#F87171]'
                }`}
              >
                {burnout.level}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#CBD5E1]">{burnout.guidance}</p>
            <p className="font-mono-tabular text-[11px] text-[#7D8CA8]">
              Safe deep-work cap today: {burnout.maxDeepMinutes} min · Logged: {state.focusPrefs.totalFocusedMinutesToday} min
            </p>
          </div>

          <button
            type="button"
            onClick={() => onApplyRecommendedPreset(burnout.recommendedPreset)}
            className="w-full rounded-lg border border-[#E5A93C]/50 bg-[#E5A93C]/12 py-2 text-xs font-semibold text-[#F5CB74] hover:bg-[#E5A93C]/22"
          >
            Auto-Tune Focus Cycle to {burnout.recommendedPreset}
          </button>
        </section>
      </div>

      {/* Row 2: #47 Silent Co-Working Focus Room + #49 Salah-Anchored Habit Stack */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
                <Users className="h-4 w-4 text-[#E5A93C]" />
                Silent Co-Working Room (Body Doubling)
              </h2>
              <p className="mt-0.5 text-xs text-[#8C9BB5]">
                Synchronized global 50/10 clock — zero chat, pure shared quiet accountability.
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-medium text-[#22C55E]">
              {roomJoined ? 'You + 18 silent focusers' : '18 active'}
            </span>
          </div>

          <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 text-center">
            <p className="text-xs font-medium text-[#E5A93C]">
              {inFocusPhase ? 'Synchronized 50-Min Deep Work Block' : 'Synchronized 10-Min Micro-Break'}
            </p>
            <p className="font-mono-tabular mt-1 text-3xl font-semibold text-[#F8FAFC]">
              {formatCountdown(remainingRoomSec)}
            </p>
            <p className="mt-1 text-[11px] text-[#7D8CA8]">
              Next synchronized block starts at the top of the hour (:00)
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Declare silent co-working block intention"
              value={roomGoal}
              onChange={(e) => setRoomGoal(e.target.value)}
              placeholder="Declare your 1-sentence goal for this silent room..."
              className="flex-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => setRoomJoined((j) => !j)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold ${
                roomJoined
                  ? 'border border-[#22C55E]/40 bg-[#22C55E]/15 text-[#86EFAC]'
                  : 'bg-[#E5A93C] text-[#0B0E14] hover:bg-[#EEB854]'
              }`}
            >
              {roomJoined ? 'In Quiet Room' : 'Join Silently'}
            </button>
          </div>
        </section>

        {/* #49 Habit Stacking & Streak Recovery Shield */}
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#F8FAFC]">
                <Flame className="h-4 w-4 text-[#E5A93C]" />
                Salah-Anchored Habit Stack
              </h2>
              <p className="mt-0.5 text-xs text-[#8C9BB5]">
                Attach tiny 2-minute habits to immovable daily Salah anchors.
              </p>
            </div>
            <button
              type="button"
              onClick={onUseStreakShield}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#7DD3FC]"
            >
              <Shield className="h-3.5 w-3.5" />
              Shields: {state.focusPrefs.streakRecoveryShields ?? 2}
            </button>
          </div>

          <ul className="space-y-2">
            {habits.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => onToggleHabit(h.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-xs ${
                    h.doneToday
                      ? 'border-[#22C55E]/35 bg-[#22C55E]/8 text-[#86EFAC]'
                      : 'border-[#1E2636] bg-[#0B0E14] text-[#DCE4F2]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {h.doneToday ? (
                      <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                    ) : (
                      <Circle className="h-4 w-4 text-[#4B5873]" />
                    )}
                    <span>
                      <strong className="text-[#E5A93C]">After {h.anchorPrayer}:</strong> {h.title}
                    </span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#8C9BB5]">{h.streakDays}d</span>
                </button>
              </li>
            ))}
          </ul>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newHabitTitle.trim()) return;
              onAddHabit(newHabitTitle.trim(), newHabitAnchor);
              setNewHabitTitle('');
            }}
            className="flex flex-wrap gap-2"
          >
            <select
              aria-label="Habit anchor prayer"
              value={newHabitAnchor}
              onChange={(e) => setNewHabitAnchor(e.target.value as PrayerName)}
              className="rounded-lg border border-[#232B3D] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
            >
              <option value="Fajr">After Fajr</option>
              <option value="Dhuhr">After Dhuhr</option>
              <option value="Asr">After Asr</option>
              <option value="Maghrib">After Maghrib</option>
              <option value="Isha">After Isha</option>
            </select>
            <input
              type="text"
              aria-label="New Salah habit"
              value={newHabitTitle}
              onChange={(e) => setNewHabitTitle(e.target.value)}
              placeholder="Add 2-min habit..."
              className="min-w-0 flex-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F8FAFC]"
            />
            <button
              type="submit"
              className="rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-1.5 text-xs font-medium text-[#E6ECF5] hover:border-[#E5A93C]"
            >
              Stack
            </button>
          </form>
        </section>
      </div>

      {/* Row 3: #48 Accountability Partner Daily Digest */}
      <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">Accountability Partner Daily Digest</h2>
            <p className="text-xs text-[#8C9BB5]">
              One-click WhatsApp / mentor check-in summarizing today’s deep focus, habits, and priorities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(digestText).catch(() => {});
              setDigestCopied(true);
              window.setTimeout(() => setDigestCopied(false), 2500);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/50 bg-[#E5A93C]/12 px-3.5 py-2 text-xs font-semibold text-[#F5CB74]"
          >
            {digestCopied ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Copy className="h-3.5 w-3.5" />}
            {digestCopied ? 'Copied Digest' : 'Copy Daily Digest'}
          </button>
        </div>
        <pre className="font-mono-tabular overflow-x-auto rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 text-xs leading-relaxed text-[#CBD5E1] whitespace-pre-wrap">
          {digestText}
        </pre>
      </section>
    </div>
  );
};

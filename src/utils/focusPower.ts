import type { FixedCommitment, FlexibleGoal, FocusFlowState, ScheduledBlock } from '../types';
import { formatMinutesTo12h } from './prayerTimes';

/**
 * #17 Emergency "Rescue My Day" rescheduler:
 * Prioritizes unfinished goals, trims oversized durations to fit remaining evening/afternoon gaps,
 * and drops low-priority overflow into tomorrow's backlog without touching hard Salah anchors.
 */
export function rescueRemainingDayGoals(
  goals: FlexibleGoal[],
  remainingMinutesAvailable: number
): { updatedGoals: FlexibleGoal[]; rescuedCount: number; deferredCount: number } {
  const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  const incomplete = goals
    .filter((g) => !g.completed)
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  let budget = Math.max(25, remainingMinutesAvailable);
  const keepIds = new Set<string>();
  const trimmedMap = new Map<string, number>();

  for (const g of incomplete) {
    if (budget <= 0) break;
    const minBlock = Math.min(g.durationMinutes, 25);
    if (budget >= g.durationMinutes) {
      keepIds.add(g.id);
      trimmedMap.set(g.id, g.durationMinutes);
      budget -= g.durationMinutes;
    } else if (budget >= minBlock) {
      keepIds.add(g.id);
      trimmedMap.set(g.id, Math.max(20, Math.floor(budget / 5) * 5));
      budget = 0;
    }
  }

  let deferredCount = 0;
  const updatedGoals = goals.map((g) => {
    if (g.completed) return g;
    if (keepIds.has(g.id)) {
      return {
        ...g,
        durationMinutes: trimmedMap.get(g.id) ?? g.durationMinutes,
        preferredWindow: 'any' as const,
      };
    }
    deferredCount += 1;
    return {
      ...g,
      priority: 'low' as const,
      notes: `${g.notes ? `${g.notes} · ` : ''}[Deferred by Rescue My Day]`,
    };
  });

  return {
    updatedGoals,
    rescuedCount: keepIds.size,
    deferredCount,
  };
}

/**
 * #14 Burnout Guard & Sleep-Debt Detector
 */
export function evaluateBurnoutRisk(sleepHours: number, focusedMinutesToday: number): {
  level: 'optimal' | 'caution' | 'high-risk';
  recommendedPreset: '90/15' | '50/10' | '25/5';
  maxDeepMinutes: number;
  guidance: string;
} {
  if (sleepHours < 5.5 || focusedMinutesToday > 360) {
    return {
      level: 'high-risk',
      recommendedPreset: '25/5',
      maxDeepMinutes: 120,
      guidance: 'Sleep debt detected. Switch to 25/5 gentle sprints, insert a 20-minute Qailulah power nap after Dhuhr, and cap heavy memorization.',
    };
  }
  if (sleepHours < 6.8 || focusedMinutesToday > 240) {
    return {
      level: 'caution',
      recommendedPreset: '50/10',
      maxDeepMinutes: 210,
      guidance: 'Moderate cognitive load. Stick to 50/10 Ultradian blocks and enforce 20-20-20 eye-rest breaks.',
    };
  }
  return {
    level: 'optimal',
    recommendedPreset: '90/15',
    maxDeepMinutes: 300,
    guidance: 'Well rested. Ideal conditions for 90/15 deep analytical blocks right after Fajr and mid-morning.',
  };
}

/**
 * #13 Weekly Focus Heatmap default dataset (7 days x 4 time windows: Fajr, Morning, Afternoon, Evening)
 */
export const DEFAULT_WEEKLY_HEATMAP: Record<string, number[]> = {
  Mon: [45, 95, 60, 30],
  Tue: [50, 110, 45, 40],
  Wed: [35, 80, 75, 25],
  Thu: [55, 105, 50, 35],
  Fri: [60, 70, 40, 20],
  Sat: [40, 90, 65, 45],
  Sun: [50, 85, 55, 30],
};

/**
 * #48 Accountability Partner Daily Digest generator
 */
export function buildAccountabilityDigest(state: FocusFlowState, cityDateLabel: string): string {
  const completed = state.flexibleGoals.filter((g) => g.completed);
  const pending = state.flexibleGoals.filter((g) => !g.completed);
  const habitsDone = (state.salahHabits ?? []).filter((h) => h.doneToday).length;
  const totalHabits = (state.salahHabits ?? []).length;

  return [
    `FocusFlow AI — Daily Accountability Digest (${cityDateLabel})`,
    `Focus Logged: ${state.focusPrefs.totalFocusedMinutesToday} min | Streak: ${state.focusPrefs.unbrokenStreakDays} days`,
    `Completed Blocks (${completed.length}/${state.flexibleGoals.length}): ${
      completed.length ? completed.map((g) => g.title).join('; ') : 'In progress'
    }`,
    `Remaining Priorities: ${pending.slice(0, 3).map((g) => g.title).join('; ') || 'All cleared'}`,
    `Salah-Anchored Habits: ${habitsDone}/${totalHabits} complete`,
    `Active Recall Deck: ${state.flashcards.length} SM-2 cards tracked`,
  ].join('\n');
}

/**
 * #40 Two-Way Calendar Sync (.ics iCalendar Exporter for Google Calendar & Outlook)
 */
export function exportScheduleToIcs(blocks: ScheduledBlock[], isoDate: string): string {
  const ymd = isoDate.replace(/-/g, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const toIcsTime = (mins: number) => `${ymd}T${pad(Math.floor(mins / 60))}${pad(mins % 60)}00`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FocusFlow AI//Personal OS//EN',
  ];

  for (const blk of blocks) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${blk.id}@focusflow.ai`,
      `DTSTART:${toIcsTime(blk.startMinutes)}`,
      `DTEND:${toIcsTime(blk.endMinutes)}`,
      `SUMMARY:${blk.title.replace(/[\r\n,;]/g, ' ')}`,
      `DESCRIPTION:${(blk.notes || `${blk.type.toUpperCase()} block (${formatMinutesTo12h(blk.startMinutes)}–${formatMinutesTo12h(blk.endMinutes)})`).replace(/[\r\n]/g, ' ')}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * #40 Two-Way Calendar Sync (.ics iCalendar Importer -> Fixed Commitments)
 */
export function parseIcsToFixedCommitments(icsText: string): Omit<FixedCommitment, 'id'>[] {
  const events: Omit<FixedCommitment, 'id'>[] = [];
  const chunks = icsText.split('BEGIN:VEVENT').slice(1);
  for (const chunk of chunks) {
    const summaryMatch = chunk.match(/SUMMARY[^:]*:(.+)/);
    const startMatch = chunk.match(/DTSTART[^:]*:\d{8}T(\d{2})(\d{2})/);
    const endMatch = chunk.match(/DTEND[^:]*:\d{8}T(\d{2})(\d{2})/);
    if (summaryMatch && startMatch && endMatch) {
      const startMinutes = Number(startMatch[1]) * 60 + Number(startMatch[2]);
      const endMinutes = Number(endMatch[1]) * 60 + Number(endMatch[2]);
      if (endMinutes > startMinutes) {
        events.push({
          title: summaryMatch[1].trim(),
          startMinutes,
          endMinutes,
          category: 'work',
          notes: 'Imported from external .ics calendar',
        });
      }
    }
  }
  return events;
}

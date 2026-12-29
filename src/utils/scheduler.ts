import type {
  FixedCommitment,
  FlexibleGoal,
  PrayerSettings,
  PrayerTimeEntry,
  PreferredWindow,
  ScheduledBlock,
  SmartAlarm,
  TaskPriority,
} from '../types';

export interface FreeGap {
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
}

export interface ScheduleResult {
  blocks: ScheduledBlock[];
  unscheduledGoals: FlexibleGoal[];
  alarms: SmartAlarm[];
  freeGaps: FreeGap[];
}

export interface CommandBarSnapshot {
  activeBlock: ScheduledBlock | null;
  activeRemainingSeconds: number;
  nextPrayer: {
    entry: PrayerTimeEntry;
    secondsUntil: number;
    inWuduWindow: boolean;
  } | null;
  nextScheduledBlock: ScheduledBlock | null;
  nextBlockAlarmMinutes: number | null;
  freeGapInfo: {
    inFreeGapNow: boolean;
    durationMinutes: number;
    startsAtMinutes: number;
    endsAtMinutes: number;
  };
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const WINDOW_RANGES: Record<PreferredWindow, [number, number]> = {
  'post-fajr': [300, 510], // 05:00 - 08:30
  morning: [480, 720], // 08:00 - 12:00
  afternoon: [720, 1050], // 12:00 - 17:30
  evening: [1050, 1380], // 17:30 - 23:00
  any: [300, 1380],
};

function subtractInterval(gaps: FreeGap[], start: number, end: number): FreeGap[] {
  const result: FreeGap[] = [];
  for (const gap of gaps) {
    if (end <= gap.startMinutes || start >= gap.endMinutes) {
      result.push(gap);
      continue;
    }
    if (start > gap.startMinutes) {
      result.push({
        startMinutes: gap.startMinutes,
        endMinutes: start,
        durationMinutes: start - gap.startMinutes,
      });
    }
    if (end < gap.endMinutes) {
      result.push({
        startMinutes: end,
        endMinutes: gap.endMinutes,
        durationMinutes: gap.endMinutes - end,
      });
    }
  }
  return result.filter((g) => g.durationMinutes > 0);
}

/**
 * Auto-schedules flexible goals into open gaps between hard immovable Salah anchors
 * (including Wudu/prep and post-Salah buffers) and fixed commitments.
 * Guarantees zero overlap with Salah windows or fixed events.
 */
export function buildDailySchedule(params: {
  prayerTimes: PrayerTimeEntry[];
  prayerSettings: PrayerSettings;
  fixedCommitments: FixedCommitment[];
  flexibleGoals: FlexibleGoal[];
  prepWarningMinutes: number;
}): ScheduleResult {
  const { prayerTimes, prayerSettings, fixedCommitments, flexibleGoals, prepWarningMinutes } = params;

  const blocks: ScheduledBlock[] = [];
  let openGaps: FreeGap[] = [{ startMinutes: 0, endMinutes: 1440, durationMinutes: 1440 }];

  // 1. Place hard immovable Salah anchors first (highest priority, never overlapped)
  for (const prayer of prayerTimes) {
    if (!prayer.isHardAnchor) continue;
    const start = Math.max(0, prayer.windowStartMinutes);
    const end = Math.min(1440, prayer.windowEndMinutes);
    if (end <= start) continue;

    blocks.push({
      id: `salah-${prayer.name.toLowerCase()}`,
      sourceId: `salah-${prayer.name.toLowerCase()}`,
      title: `${prayer.name} Salah`,
      type: 'salah',
      category: 'salah',
      startMinutes: start,
      endMinutes: end,
      exactPrayerMinutes: prayer.timeMinutes,
      prayerName: prayer.name,
      notes: `Hard anchor · ${prayerSettings.preBufferMinutes}m Wudu prep · ${prayerSettings.postBufferMinutes}m post-prayer buffer`,
      checklist: [
        { id: `${prayer.name}-wudu`, text: 'Perform Wudu & silence distractions', done: false },
        { id: `${prayer.name}-fard`, text: `Pray ${prayer.name} on time`, done: false },
        { id: `${prayer.name}-adhkar`, text: 'Post-prayer Sunnah & Adhkar', done: false },
      ],
      completed: false,
      isImmovable: true,
    });
    openGaps = subtractInterval(openGaps, start, end);
  }

  // 2. Place fixed commitments (work, sleep, commute), trimming around Salah if a fixed block spans a Salah window
  for (const fixed of fixedCommitments) {
    const start = Math.max(0, Math.min(1439, fixed.startMinutes));
    const end = Math.max(start + 5, Math.min(1440, fixed.endMinutes));

    // Check which portions of this fixed commitment do not collide with hard Salah blocks
    let fixedSegments: FreeGap[] = [{ startMinutes: start, endMinutes: end, durationMinutes: end - start }];
    for (const salah of blocks) {
      fixedSegments = subtractInterval(fixedSegments, salah.startMinutes, salah.endMinutes);
    }

    fixedSegments.forEach((seg, idx) => {
      if (seg.durationMinutes < 10) return;
      blocks.push({
        id: fixedSegments.length > 1 ? `${fixed.id}-part-${idx + 1}` : fixed.id,
        sourceId: fixed.id,
        title: fixedSegments.length > 1 ? `${fixed.title} (Part ${idx + 1})` : fixed.title,
        type: 'fixed',
        category: fixed.category,
        startMinutes: seg.startMinutes,
        endMinutes: seg.endMinutes,
        notes: fixed.notes,
        checklist: [],
        completed: false,
        isImmovable: true,
      });
      openGaps = subtractInterval(openGaps, seg.startMinutes, seg.endMinutes);
    });
  }

  // 3. Place flexible goals into remaining open gaps using priority + preferred window scoring
  const sortedGoals = [...flexibleGoals].sort((a, b) => {
    // Post-Fajr Hifz / anchored morning goals get first pick of post-Fajr gap
    if (a.preferredWindow === 'post-fajr' && b.preferredWindow !== 'post-fajr') return -1;
    if (b.preferredWindow === 'post-fajr' && a.preferredWindow !== 'post-fajr') return 1;
    const pDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (pDiff !== 0) return pDiff;
    return (a.deadline || '9999').localeCompare(b.deadline || '9999');
  });

  const unscheduledGoals: FlexibleGoal[] = [];
  const fajrAnchor = blocks.find((b) => b.prayerName === 'Fajr');

  for (const goal of sortedGoals) {
    const duration = Math.max(10, goal.durationMinutes + (goal.extraMinutesAdded ?? 0));
    const [prefStart, prefEnd] =
      goal.preferredWindow === 'post-fajr' && fajrAnchor
        ? [fajrAnchor.endMinutes, fajrAnchor.endMinutes + 180]
        : WINDOW_RANGES[goal.preferredWindow];

    // First try gaps overlapping the preferred window
    let chosenSlot: { start: number; end: number } | null = null;
    for (const gap of openGaps) {
      const candidateStart = Math.max(gap.startMinutes, prefStart);
      if (candidateStart + duration <= gap.endMinutes && candidateStart < prefEnd) {
        chosenSlot = { start: candidateStart, end: candidateStart + duration };
        break;
      }
    }

    // Fallback: earliest gap in waking hours (05:00..23:30) that fits
    if (!chosenSlot) {
      for (const gap of openGaps) {
        const candidateStart = Math.max(gap.startMinutes, 300);
        if (candidateStart + duration <= Math.min(gap.endMinutes, 1410)) {
          chosenSlot = { start: candidateStart, end: candidateStart + duration };
          break;
        }
      }
    }

    // Second fallback: any remaining gap
    if (!chosenSlot) {
      for (const gap of openGaps) {
        if (gap.durationMinutes >= duration) {
          chosenSlot = { start: gap.startMinutes, end: gap.startMinutes + duration };
          break;
        }
      }
    }

    if (chosenSlot) {
      blocks.push({
        id: `flex-${goal.id}`,
        sourceId: goal.id,
        title: goal.title,
        type: 'flexible',
        category: goal.category,
        startMinutes: chosenSlot.start,
        endMinutes: chosenSlot.end,
        priority: goal.priority,
        notes: goal.notes,
        checklist: goal.checklist,
        completed: goal.completed,
        isImmovable: false,
        linkedTrackId: goal.linkedTrackId,
      });
      openGaps = subtractInterval(openGaps, chosenSlot.start, chosenSlot.end);
    } else {
      unscheduledGoals.push(goal);
    }
  }

  blocks.sort((a, b) => a.startMinutes - b.startMinutes);

  // 4. Auto-generate Smart Alarms for every block (zero manual alarm creation)
  const alarms: SmartAlarm[] = [];
  const prepOffset = Math.max(3, Math.min(20, prepWarningMinutes));

  for (const block of blocks) {
    if (block.type === 'salah' && block.exactPrayerMinutes !== undefined) {
      const prayerEntry = prayerTimes.find((p) => p.name === block.prayerName);
      const alertMode = prayerEntry?.alertMode ?? 'adhan';

      // Wudu prep alert at window start
      if (block.startMinutes < block.exactPrayerMinutes) {
        alarms.push({
          id: `alarm-prep-${block.id}`,
          blockId: block.id,
          title: `Wudu & Prep for ${block.prayerName}`,
          triggerMinutes: block.startMinutes,
          kind: 'prep',
          silentOverride: prayerSettings.silentModeOverride,
          alertMode: 'chime',
          dismissed: false,
        });
      }

      // Exact Adhan alarm
      alarms.push({
        id: `alarm-adhan-${block.id}`,
        blockId: block.id,
        title: `${block.prayerName} Adhan`,
        triggerMinutes: block.exactPrayerMinutes,
        kind: 'salah-adhan',
        silentOverride: prayerSettings.silentModeOverride,
        alertMode,
        dismissed: false,
      });
    } else if (block.type === 'flexible' || (block.type === 'fixed' && !block.title.toLowerCase().includes('sleep'))) {
      // Pre-block prep warning
      if (block.startMinutes >= prepOffset) {
        alarms.push({
          id: `alarm-prep-${block.id}`,
          blockId: block.id,
          title: `Prep in ${prepOffset}m: ${block.title}`,
          triggerMinutes: block.startMinutes - prepOffset,
          kind: 'prep',
          silentOverride: false,
          alertMode: 'chime',
          dismissed: false,
        });
      }
      // Start-time alarm
      alarms.push({
        id: `alarm-start-${block.id}`,
        blockId: block.id,
        title: `Start: ${block.title}`,
        triggerMinutes: block.startMinutes,
        kind: 'start',
        silentOverride: false,
        alertMode: 'chime',
        dismissed: false,
      });
      // End-of-block wrap-up chime (for flexible blocks)
      if (block.type === 'flexible' && block.endMinutes - block.startMinutes >= 20) {
        alarms.push({
          id: `alarm-wrap-${block.id}`,
          blockId: block.id,
          title: `Wrap-up & Active Recall: ${block.title}`,
          triggerMinutes: block.endMinutes,
          kind: 'wrapup',
          silentOverride: false,
          alertMode: 'chime',
          dismissed: false,
        });
      }
    }
  }

  alarms.sort((a, b) => a.triggerMinutes - b.triggerMinutes);

  return {
    blocks,
    unscheduledGoals,
    alarms,
    freeGaps: openGaps.filter((g) => g.durationMinutes >= 5),
  };
}

/**
 * Extends a flexible goal by `deltaMinutes` (e.g. +15m from Smart Alarm "Need +15m").
 * When fed back into `buildDailySchedule`, subsequent flexible blocks dynamically reflow
 * around immovable Salah anchors and fixed commitments.
 */
export function extendGoalDuration(
  goals: FlexibleGoal[],
  goalId: string,
  deltaMinutes: number
): FlexibleGoal[] {
  return goals.map((g) =>
    g.id === goalId
      ? { ...g, extraMinutesAdded: (g.extraMinutesAdded ?? 0) + deltaMinutes }
      : g
  );
}

/**
 * Computes the live "What Should I Be Doing Now?" Command Bar state for any timestamp.
 */
export function getCommandBarSnapshot(params: {
  blocks: ScheduledBlock[];
  prayerTimes: PrayerTimeEntry[];
  freeGaps: FreeGap[];
  alarms: SmartAlarm[];
  now: Date;
  regionalMinutesOfDay?: number;
  regionalSecondsOfDay?: number;
}): CommandBarSnapshot {
  const { blocks, prayerTimes, freeGaps, alarms, now, regionalMinutesOfDay, regionalSecondsOfDay } = params;
  const nowMinutes = regionalMinutesOfDay ?? now.getHours() * 60 + now.getMinutes();
  const nowSecondsOfDay = regionalSecondsOfDay ?? nowMinutes * 60 + now.getSeconds();

  const activeBlock =
    blocks.find((b) => nowMinutes >= b.startMinutes && nowMinutes < b.endMinutes) ?? null;

  const activeRemainingSeconds = activeBlock
    ? Math.max(0, activeBlock.endMinutes * 60 - nowSecondsOfDay)
    : 0;

  // Next prayer (5 Fard prayers)
  const fardPrayers = prayerTimes.filter((p) =>
    p.name === 'Fajr' || p.name === 'Dhuhr' || p.name === 'Asr' || p.name === 'Maghrib' || p.name === 'Isha'
  );
  let nextPrayerEntry = fardPrayers.find((p) => p.timeMinutes * 60 > nowSecondsOfDay) ?? null;
  let secondsUntilPrayer = 0;

  if (nextPrayerEntry) {
    secondsUntilPrayer = nextPrayerEntry.timeMinutes * 60 - nowSecondsOfDay;
  } else if (fardPrayers.length > 0) {
    // Wrap to tomorrow's Fajr
    nextPrayerEntry = fardPrayers[0];
    secondsUntilPrayer = 86400 - nowSecondsOfDay + nextPrayerEntry.timeMinutes * 60;
  }

  const nextPrayer = nextPrayerEntry
    ? {
        entry: nextPrayerEntry,
        secondsUntil: secondsUntilPrayer,
        inWuduWindow:
          nowMinutes >= nextPrayerEntry.windowStartMinutes &&
          nowMinutes < nextPrayerEntry.timeMinutes,
      }
    : null;

  // Next scheduled task (non-completed block starting after now)
  const nextScheduledBlock =
    blocks.find((b) => b.startMinutes > nowMinutes && !b.completed && !b.title.toLowerCase().includes('sleep')) ??
    blocks.find((b) => !b.completed && b.type === 'flexible') ??
    null;

  const nextBlockAlarm = nextScheduledBlock
    ? alarms.find((a) => a.blockId === nextScheduledBlock.id && (a.kind === 'start' || a.kind === 'salah-adhan'))
    : null;

  // Current or next free gap
  const currentGap = freeGaps.find((g) => nowMinutes >= g.startMinutes && nowMinutes < g.endMinutes);
  if (currentGap) {
    return {
      activeBlock,
      activeRemainingSeconds,
      nextPrayer,
      nextScheduledBlock,
      nextBlockAlarmMinutes: nextBlockAlarm?.triggerMinutes ?? nextScheduledBlock?.startMinutes ?? null,
      freeGapInfo: {
        inFreeGapNow: true,
        durationMinutes: currentGap.endMinutes - nowMinutes,
        startsAtMinutes: nowMinutes,
        endsAtMinutes: currentGap.endMinutes,
      },
    };
  }

  const upcomingGap =
    freeGaps.find((g) => g.startMinutes >= nowMinutes && g.durationMinutes >= 10) ??
    freeGaps[0] ?? { startMinutes: nowMinutes, endMinutes: nowMinutes, durationMinutes: 0 };

  return {
    activeBlock,
    activeRemainingSeconds,
    nextPrayer,
    nextScheduledBlock,
    nextBlockAlarmMinutes: nextBlockAlarm?.triggerMinutes ?? nextScheduledBlock?.startMinutes ?? null,
    freeGapInfo: {
      inFreeGapNow: false,
      durationMinutes: upcomingGap.durationMinutes,
      startsAtMinutes: upcomingGap.startMinutes,
      endsAtMinutes: upcomingGap.endMinutes,
    },
  };
}

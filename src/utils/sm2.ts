import type { Flashcard } from '../types';

export type Sm2Rating = 'again' | 'hard' | 'good' | 'easy';

export const MILESTONE_INTERVALS = [1, 3, 7, 21] as const;

export function toIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

/**
 * SM-2 Spaced Repetition engine tuned for accelerated mastery cadence:
 * 1-day -> 3-day -> 7-day -> 21-day intervals, then adaptive easeFactor scaling.
 */
export function reviewFlashcard(
  card: Flashcard,
  rating: Sm2Rating,
  todayIso: string = toIsoDate()
): Flashcard {
  const qualityMap: Record<Sm2Rating, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[rating];

  let easeFactor = card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;
  easeFactor = Math.round(easeFactor * 100) / 100;

  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;

  if (rating === 'again') {
    repetitions = 0;
    intervalDays = 1;
  } else if (rating === 'hard') {
    repetitions = Math.max(1, repetitions);
    intervalDays = repetitions <= 1 ? 1 : Math.max(2, Math.round(intervalDays * 0.8));
  } else {
    repetitions += 1;
    if (repetitions <= MILESTONE_INTERVALS.length) {
      intervalDays = MILESTONE_INTERVALS[repetitions - 1];
      if (rating === 'easy' && repetitions >= 2) {
        intervalDays = Math.round(intervalDays * 1.25);
      }
    } else {
      intervalDays = Math.round(intervalDays * easeFactor * (rating === 'easy' ? 1.15 : 1));
    }
  }

  return {
    ...card,
    repetitions,
    intervalDays,
    easeFactor,
    lastReviewedIso: todayIso,
    dueDateIso: addDaysToIso(todayIso, intervalDays),
  };
}

export function getDueFlashcards(cards: Flashcard[], todayIso: string = toIsoDate()): Flashcard[] {
  return cards.filter((c) => c.dueDateIso <= todayIso);
}

export function previewNextIntervals(card: Flashcard): Record<Sm2Rating, number> {
  const base = '2026-01-01';
  return {
    again: reviewFlashcard(card, 'again', base).intervalDays,
    hard: reviewFlashcard(card, 'hard', base).intervalDays,
    good: reviewFlashcard(card, 'good', base).intervalDays,
    easy: reviewFlashcard(card, 'easy', base).intervalDays,
  };
}

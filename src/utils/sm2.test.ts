import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewFlashcard, getDueFlashcards } from './sm2';
import { parseImportedJson, serializeStateForExport } from './storage';
import type { Flashcard, FocusFlowState } from '../types';

const sampleCard: Flashcard = {
  id: 'fc-1',
  trackId: 'hardware',
  topic: 'WiFi CSI Motion Tracking',
  front: 'Why is Channel State Information (CSI) superior to RSSI for motion tracking?',
  back: 'RSSI averages power across the whole channel, while CSI measures amplitude and phase per OFDM subcarrier.',
  repetitions: 0,
  intervalDays: 0,
  easeFactor: 2.5,
  dueDateIso: '2026-01-01',
};

test('SM-2 progresses along 1d -> 3d -> 7d -> 21d intervals on Good ratings', () => {
  const r1 = reviewFlashcard(sampleCard, 'good', '2026-01-01');
  assert.equal(r1.intervalDays, 1);
  assert.equal(r1.dueDateIso, '2026-01-02');

  const r2 = reviewFlashcard(r1, 'good', '2026-01-02');
  assert.equal(r2.intervalDays, 3);
  assert.equal(r2.dueDateIso, '2026-01-05');

  const r3 = reviewFlashcard(r2, 'good', '2026-01-05');
  assert.equal(r3.intervalDays, 7);
  assert.equal(r3.dueDateIso, '2026-01-12');

  const r4 = reviewFlashcard(r3, 'good', '2026-01-12');
  assert.equal(r4.intervalDays, 21);
  assert.equal(r4.dueDateIso, '2026-02-02');

  // Lapse resets back to 1d
  const lapsed = reviewFlashcard(r4, 'again', '2026-02-02');
  assert.equal(lapsed.repetitions, 0);
  assert.equal(lapsed.intervalDays, 1);
});

test('getDueFlashcards filters cards due on or before today', () => {
  const futureCard: Flashcard = { ...sampleCard, id: 'fc-2', dueDateIso: '2099-01-01' };
  const due = getDueFlashcards([sampleCard, futureCard], '2026-05-01');
  assert.equal(due.length, 1);
  assert.equal(due[0].id, 'fc-1');
});

test('JSON export and import round-trips cleanly and rejects invalid payloads', () => {
  const minimalState = {
    version: 1,
    prayerSettings: {
      cityName: 'London',
      latitude: 51.5,
      longitude: -0.12,
      timezoneOffsetHours: 0,
      method: 'MWL',
      asrJuristic: 'standard',
      preBufferMinutes: 15,
      postBufferMinutes: 20,
      includeTahajjud: false,
      includeSunriseMarker: true,
      silentModeOverride: true,
      alertModes: { Fajr: 'adhan', Dhuhr: 'adhan', Asr: 'adhan', Maghrib: 'adhan', Isha: 'adhan', Tahajjud: 'chime' },
    },
    fixedCommitments: [],
    flexibleGoals: [],
    parkingLot: [],
    inboxItems: [],
    summaryNotes: [],
    customModules: [],
    flashcards: [sampleCard],
    radarBriefs: [],
    focusPrefs: {
      ultradianPreset: '50/10',
      prepWarningMinutes: 10,
      audioEnabled: true,
      unbrokenStreakDays: 4,
      totalFocusedMinutesToday: 60,
    },
    quranRepetitionCounts: {},
    hardwareChecklistDone: {},
  } as FocusFlowState;

  const exported = serializeStateForExport(minimalState);
  const parsed = parseImportedJson(exported);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.state.flashcards.length, 1);
  }

  const invalid = parseImportedJson('{"hello":"world"}');
  assert.equal(invalid.ok, false);
});

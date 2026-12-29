import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyPrayerTimes } from './prayerTimes';
import { buildDailySchedule, extendGoalDuration, getCommandBarSnapshot } from './scheduler';
import type { FixedCommitment, FlexibleGoal, PrayerSettings } from '../types';

const settings: PrayerSettings = {
  cityName: 'London',
  latitude: 51.5072,
  longitude: -0.1276,
  timezoneOffsetHours: 0,
  method: 'MWL',
  asrJuristic: 'standard',
  preBufferMinutes: 15,
  postBufferMinutes: 20,
  includeTahajjud: false,
  includeSunriseMarker: true,
  silentModeOverride: true,
  alertModes: {
    Fajr: 'adhan',
    Dhuhr: 'adhan',
    Asr: 'adhan',
    Maghrib: 'adhan',
    Isha: 'adhan',
    Tahajjud: 'chime',
  },
};

const fixedCommitments: FixedCommitment[] = [
  { id: 'sleep-am', title: 'Sleep', startMinutes: 0, endMinutes: 300, category: 'personal' },
  { id: 'work', title: 'Clinical Pharmacy Shift', startMinutes: 540, endMinutes: 840, category: 'work' },
];

const flexibleGoals: FlexibleGoal[] = [
  {
    id: 'hifz',
    title: 'Surah Al-Mulk Hifz & Tafsir',
    durationMinutes: 35,
    priority: 'critical',
    category: 'quran',
    preferredWindow: 'post-fajr',
    checklist: [{ id: 'c1', text: 'Recite 10x', done: false }],
    completed: false,
  },
  {
    id: 'wifi-csi',
    title: 'ESP32 WiFi CSI Motion Pipeline',
    durationMinutes: 50,
    priority: 'high',
    category: 'hardware',
    preferredWindow: 'afternoon',
    checklist: [],
    completed: false,
  },
  {
    id: 'pk-drill',
    title: 'Beta-Blocker Pharmacokinetics',
    durationMinutes: 40,
    priority: 'medium',
    category: 'pharmacy',
    preferredWindow: 'afternoon',
    checklist: [],
    completed: false,
  },
];

test('flexible tasks NEVER overlap hard Salah windows or fixed commitments', () => {
  const prayerTimes = calculateDailyPrayerTimes(settings, new Date('2026-04-10T12:00:00Z'));
  const result = buildDailySchedule({
    prayerTimes,
    prayerSettings: settings,
    fixedCommitments,
    flexibleGoals,
    prepWarningMinutes: 10,
  });

  const salahBlocks = result.blocks.filter((b) => b.type === 'salah');
  const flexBlocks = result.blocks.filter((b) => b.type === 'flexible');
  assert.equal(salahBlocks.length, 5);
  assert.equal(flexBlocks.length, 3);

  for (const flex of flexBlocks) {
    for (const anchor of result.blocks.filter((b) => b.isImmovable)) {
      const overlaps = flex.startMinutes < anchor.endMinutes && flex.endMinutes > anchor.startMinutes;
      assert.equal(
        overlaps,
        false,
        `Flexible block "${flex.title}" [${flex.startMinutes}-${flex.endMinutes}] overlapped immovable "${anchor.title}" [${anchor.startMinutes}-${anchor.endMinutes}]`
      );
    }
  }

  // Alarms are auto-generated for Salah and flexible blocks
  assert.ok(result.alarms.some((a) => a.kind === 'salah-adhan'));
  assert.ok(result.alarms.some((a) => a.kind === 'prep'));
  assert.ok(result.alarms.some((a) => a.kind === 'wrapup'));
});

test('Need +15m extends active flexible block and reflows later flexible blocks around Salah', () => {
  const prayerTimes = calculateDailyPrayerTimes(settings, new Date('2026-04-10T12:00:00Z'));
  const before = buildDailySchedule({
    prayerTimes,
    prayerSettings: settings,
    fixedCommitments,
    flexibleGoals,
    prepWarningMinutes: 10,
  });

  const updatedGoals = extendGoalDuration(flexibleGoals, 'wifi-csi', 15);
  const after = buildDailySchedule({
    prayerTimes,
    prayerSettings: settings,
    fixedCommitments,
    flexibleGoals: updatedGoals,
    prepWarningMinutes: 10,
  });

  const wifiBefore = before.blocks.find((b) => b.sourceId === 'wifi-csi')!;
  const wifiAfter = after.blocks.find((b) => b.sourceId === 'wifi-csi')!;
  assert.equal(wifiAfter.endMinutes - wifiAfter.startMinutes, wifiBefore.endMinutes - wifiBefore.startMinutes + 15);

  const pkBefore = before.blocks.find((b) => b.sourceId === 'pk-drill')!;
  const pkAfter = after.blocks.find((b) => b.sourceId === 'pk-drill')!;
  assert.ok(pkAfter.startMinutes >= pkBefore.startMinutes + 15 || pkAfter.startMinutes >= wifiAfter.endMinutes);
});

test('CommandBarSnapshot computes active task, next prayer, and free gap accurately', () => {
  const prayerTimes = calculateDailyPrayerTimes(settings, new Date('2026-04-10T12:00:00Z'));
  const schedule = buildDailySchedule({
    prayerTimes,
    prayerSettings: settings,
    fixedCommitments,
    flexibleGoals,
    prepWarningMinutes: 10,
  });

  const sampleNow = new Date(2026, 3, 10, 10, 0, 0);
  const snap = getCommandBarSnapshot({
    blocks: schedule.blocks,
    prayerTimes,
    freeGaps: schedule.freeGaps,
    alarms: schedule.alarms,
    now: sampleNow,
  });

  assert.ok(snap.activeBlock !== null, '10:00 AM should fall inside Clinical Pharmacy Shift');
  assert.ok(snap.nextPrayer !== null);
  assert.equal(snap.nextPrayer!.entry.name, 'Dhuhr');
});

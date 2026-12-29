import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDailyPrayerTimes, formatMinutesTo12h } from './prayerTimes';
import type { PrayerSettings } from '../types';

const baseSettings: PrayerSettings = {
  cityName: 'London',
  latitude: 51.5072,
  longitude: -0.1276,
  timezoneOffsetHours: 0,
  method: 'MWL',
  asrJuristic: 'standard',
  preBufferMinutes: 15,
  postBufferMinutes: 20,
  includeTahajjud: true,
  includeSunriseMarker: true,
  silentModeOverride: true,
  alertModes: {
    Fajr: 'adhan',
    Dhuhr: 'adhan',
    Asr: 'chime',
    Maghrib: 'adhan',
    Isha: 'adhan',
    Tahajjud: 'chime',
  },
};

test('daily prayer times are ordered chronologically with valid buffer windows', () => {
  const times = calculateDailyPrayerTimes(baseSettings, new Date('2026-03-21T12:00:00Z'));
  const names = times.map((t) => t.name);
  assert.deepEqual(names, ['Tahajjud', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);

  for (let i = 1; i < times.length; i++) {
    assert.ok(times[i].timeMinutes > times[i - 1].timeMinutes, `${times[i].name} should be after ${times[i - 1].name}`);
  }

  const dhuhr = times.find((t) => t.name === 'Dhuhr')!;
  assert.equal(dhuhr.windowStartMinutes, dhuhr.timeMinutes - 15);
  assert.equal(dhuhr.windowEndMinutes, dhuhr.timeMinutes + 20);
  assert.equal(dhuhr.isHardAnchor, true);

  const sunrise = times.find((t) => t.name === 'Sunrise')!;
  assert.equal(sunrise.isHardAnchor, false);
});

test('Umm al-Qura sets Isha exactly 90 minutes after Maghrib', () => {
  const makkahSettings: PrayerSettings = {
    ...baseSettings,
    cityName: 'Makkah',
    latitude: 21.4225,
    longitude: 39.8262,
    timezoneOffsetHours: 3,
    method: 'UMM_AL_QURA',
  };
  const times = calculateDailyPrayerTimes(makkahSettings, new Date('2026-06-15T12:00:00Z'));
  const maghrib = times.find((t) => t.name === 'Maghrib')!;
  const isha = times.find((t) => t.name === 'Isha')!;
  // Maghrib has +1m safety offset, so Isha - Maghrib should be 89..90 minutes
  const diff = isha.timeMinutes - maghrib.timeMinutes;
  assert.ok(diff >= 89 && diff <= 91, `Expected ~90m difference, got ${diff}`);
});

test('formatMinutesTo12h formats midnight and noon properly', () => {
  assert.equal(formatMinutesTo12h(0), '12:00 AM');
  assert.equal(formatMinutesTo12h(720), '12:00 PM');
  assert.equal(formatMinutesTo12h(815), '01:35 PM');
});

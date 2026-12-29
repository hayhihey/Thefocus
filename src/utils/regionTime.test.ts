import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectUserRegionPreset,
  findNearestCityByCoords,
  getRegionalClockParts,
  REGION_CATALOG,
} from './regionTime';
import { calculateDailyPrayerTimes } from './prayerTimes';
import type { PrayerSettings } from '../types';

test('Nigeria (Africa/Lagos) computes exact WAT UTC+1 time independent of host timezone', () => {
  const utcNoon = new Date('2026-06-15T12:00:00Z');
  const lagos = getRegionalClockParts(utcNoon, 'Africa/Lagos');
  assert.equal(lagos.utcOffsetHours, 1);
  assert.equal(lagos.hour, 13);
  assert.equal(lagos.minute, 0);
  assert.equal(lagos.formatted12h, '01:00 PM');

  const makkah = getRegionalClockParts(utcNoon, 'Asia/Riyadh');
  assert.equal(makkah.utcOffsetHours, 3);
  assert.equal(makkah.hour, 15);
  assert.equal(makkah.formatted12h, '03:00 PM');

  const ny = getRegionalClockParts(utcNoon, 'America/New_York');
  assert.equal(ny.utcOffsetHours, -4); // June EDT
  assert.equal(ny.hour, 8);
});

test('detectUserRegionPreset maps Africa/Lagos to Lagos, Nigeria and other zones to their regions', () => {
  const ng = detectUserRegionPreset('Africa/Lagos');
  assert.equal(ng.country, 'Nigeria');
  assert.equal(ng.city, 'Lagos');

  const uk = detectUserRegionPreset('Europe/London');
  assert.equal(uk.country, 'United Kingdom');

  const us = detectUserRegionPreset('America/New_York');
  assert.equal(us.country, 'United States');
});

test('findNearestCityByCoords resolves Nigerian coordinates accurately', () => {
  assert.equal(findNearestCityByCoords(6.52, 3.38).city, 'Lagos');
  assert.equal(findNearestCityByCoords(9.07, 7.40).city, 'Abuja');
  assert.equal(findNearestCityByCoords(12.0, 8.59).city, 'Kano');
});

test('Nigeria prayer times calculate valid WAT times for Lagos', () => {
  const lagos = REGION_CATALOG.find((c) => c.id === 'ng-lagos')!;
  const settings: PrayerSettings = {
    countryName: lagos.country,
    cityName: lagos.city,
    ianaTimeZone: lagos.ianaTimeZone,
    latitude: lagos.latitude,
    longitude: lagos.longitude,
    timezoneOffsetHours: 1,
    method: lagos.recommendedMethod,
    asrJuristic: 'standard',
    preBufferMinutes: 15,
    postBufferMinutes: 20,
    includeTahajjud: false,
    includeSunriseMarker: true,
    silentModeOverride: true,
    alertModes: { Fajr: 'adhan', Dhuhr: 'adhan', Asr: 'chime', Maghrib: 'adhan', Isha: 'adhan', Tahajjud: 'chime' },
  };
  const parts = getRegionalClockParts(new Date('2026-06-15T12:00:00Z'), 'Africa/Lagos');
  const times = calculateDailyPrayerTimes(settings, new Date('2026-06-15T12:00:00Z'), parts);
  const dhuhr = times.find((t) => t.name === 'Dhuhr')!;
  const maghrib = times.find((t) => t.name === 'Maghrib')!;
  // Lagos Dhuhr in June is around 12:45–12:55 PM WAT (765..775m); Maghrib ~7:00 PM WAT (1135..1150m)
  assert.ok(dhuhr.timeMinutes >= 750 && dhuhr.timeMinutes <= 785, `Unexpected Lagos Dhuhr: ${dhuhr.timeMinutes}`);
  assert.ok(maghrib.timeMinutes >= 1120 && maghrib.timeMinutes <= 1165, `Unexpected Lagos Maghrib: ${maghrib.timeMinutes}`);
});

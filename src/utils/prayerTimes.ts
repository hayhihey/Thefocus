import type { CalculationMethodId, PrayerName, PrayerSettings, PrayerTimeEntry } from '../types';
import { getRegionalClockParts, type RegionalClockParts } from './regionTime';

export interface CityPreset {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  recommendedMethod: CalculationMethodId;
}

export const CITY_PRESETS: CityPreset[] = [
  { name: 'Makkah', country: 'Saudi Arabia', latitude: 21.4225, longitude: 39.8262, timezoneOffsetHours: 3, recommendedMethod: 'UMM_AL_QURA' },
  { name: 'Madinah', country: 'Saudi Arabia', latitude: 24.4672, longitude: 39.6111, timezoneOffsetHours: 3, recommendedMethod: 'UMM_AL_QURA' },
  { name: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276, timezoneOffsetHours: 0, recommendedMethod: 'MWL' },
  { name: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, timezoneOffsetHours: -5, recommendedMethod: 'ISNA' },
  { name: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832, timezoneOffsetHours: -5, recommendedMethod: 'ISNA' },
  { name: 'Istanbul', country: 'Turkey', latitude: 41.0082, longitude: 28.9784, timezoneOffsetHours: 3, recommendedMethod: 'MWL' },
  { name: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357, timezoneOffsetHours: 2, recommendedMethod: 'EGYPT' },
  { name: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708, timezoneOffsetHours: 4, recommendedMethod: 'UMM_AL_QURA' },
  { name: 'Kuala Lumpur', country: 'Malaysia', latitude: 3.139, longitude: 101.6869, timezoneOffsetHours: 8, recommendedMethod: 'MWL' },
  { name: 'Lagos', country: 'Nigeria', latitude: 6.5244, longitude: 3.3792, timezoneOffsetHours: 1, recommendedMethod: 'EGYPT' },
  { name: 'Karachi', country: 'Pakistan', latitude: 24.8607, longitude: 67.0011, timezoneOffsetHours: 5, recommendedMethod: 'KARACHI' },
];

export const CALCULATION_METHODS: Record<
  CalculationMethodId,
  { label: string; shortLabel: string; fajrAngle: number; ishaAngle?: number; ishaMinutesAfterMaghrib?: number }
> = {
  MWL: { label: 'Muslim World League (18° / 17°)', shortLabel: 'MWL', fajrAngle: 18, ishaAngle: 17 },
  ISNA: { label: 'ISNA North America (15° / 15°)', shortLabel: 'ISNA', fajrAngle: 15, ishaAngle: 15 },
  UMM_AL_QURA: { label: 'Umm al-Qura, Makkah (18.5° / 90m)', shortLabel: 'Umm al-Qura', fajrAngle: 18.5, ishaMinutesAfterMaghrib: 90 },
  EGYPT: { label: 'Egyptian General Authority (19.5° / 17.5°)', shortLabel: 'Egyptian', fajrAngle: 19.5, ishaAngle: 17.5 },
  KARACHI: { label: 'Univ. of Islamic Sciences, Karachi (18° / 18°)', shortLabel: 'Karachi', fajrAngle: 18, ishaAngle: 18 },
};

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function dsin(d: number) {
  return Math.sin(d * DEG_TO_RAD);
}
function dcos(d: number) {
  return Math.cos(d * DEG_TO_RAD);
}
function dtan(d: number) {
  return Math.tan(d * DEG_TO_RAD);
}
function darccos(x: number) {
  return Math.acos(Math.max(-0.9995, Math.min(0.9995, x))) * RAD_TO_DEG;
}
function darcsin(x: number) {
  return Math.asin(Math.max(-1, Math.min(1, x))) * RAD_TO_DEG;
}
function darctan(x: number) {
  return Math.atan(x) * RAD_TO_DEG;
}
function darctan2(y: number, x: number) {
  return Math.atan2(y, x) * RAD_TO_DEG;
}
function fixAngle(a: number) {
  return a - 360 * Math.floor(a / 360);
}
function fixHour(h: number) {
  return h - 24 * Math.floor(h / 24);
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { declination: number; equationOfTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
  const declination = darcsin(dsin(e) * dsin(L));
  const equationOfTime = q / 15 - fixHour(RA);
  return { declination, equationOfTime };
}

function hourAngleForAltitude(altitudeDeg: number, latitude: number, declination: number): number {
  const cosH =
    (dsin(altitudeDeg) - dsin(latitude) * dsin(declination)) /
    (dcos(latitude) * dcos(declination));
  return darccos(cosH) / 15;
}

function clampMinutes(mins: number): number {
  const rounded = Math.round(mins);
  return Math.max(0, Math.min(1439, rounded));
}

export function formatMinutesTo12h(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatMinutesTo24h(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDurationCompact(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Calculates daily Muslim Prayer Times (Salah) using standard solar geometry.
 * Returns chronologically sorted entries with configurable Wudu/prep & post-Salah hard buffers.
 */
export function calculateDailyPrayerTimes(
  settings: PrayerSettings,
  date: Date = new Date(),
  regionalParts?: RegionalClockParts
): PrayerTimeEntry[] {
  const clock =
    regionalParts ??
    (settings.ianaTimeZone
      ? getRegionalClockParts(date, settings.ianaTimeZone, settings.timezoneOffsetHours)
      : null);

  const year = clock ? clock.year : date.getFullYear();
  const month = clock ? clock.month : date.getMonth() + 1;
  const day = clock ? clock.day : date.getDate();
  const effectiveTzOffset = clock ? clock.utcOffsetHours : settings.timezoneOffsetHours;

  const jd = julianDate(year, month, day) - settings.longitude / (15 * 24);
  const { declination, equationOfTime } = sunPosition(jd + 0.5);

  const method = CALCULATION_METHODS[settings.method];
  const dhuhrHour = fixHour(12 + effectiveTzOffset - settings.longitude / 15 - equationOfTime);

  const sunriseOffset = hourAngleForAltitude(-0.833, settings.latitude, declination);
  const sunriseHour = dhuhrHour - sunriseOffset;
  const maghribHour = dhuhrHour + sunriseOffset;

  const fajrOffset = hourAngleForAltitude(-method.fajrAngle, settings.latitude, declination);
  const fajrHour = dhuhrHour - fajrOffset;

  const asrShadowFactor = settings.asrJuristic === 'hanafi' ? 2 : 1;
  const asrAltitude = darctan(1 / (asrShadowFactor + dtan(Math.abs(settings.latitude - declination))));
  const asrOffset = hourAngleForAltitude(asrAltitude, settings.latitude, declination);
  const asrHour = dhuhrHour + asrOffset;

  let ishaHour: number;
  if (method.ishaMinutesAfterMaghrib !== undefined) {
    ishaHour = maghribHour + method.ishaMinutesAfterMaghrib / 60;
  } else {
    const ishaOffset = hourAngleForAltitude(-(method.ishaAngle ?? 17), settings.latitude, declination);
    ishaHour = dhuhrHour + ishaOffset;
  }

  const fajrMin = clampMinutes(fajrHour * 60);
  const sunriseMin = clampMinutes(sunriseHour * 60);
  const dhuhrMin = clampMinutes(dhuhrHour * 60 + 2); // +2m zenith safety
  const asrMin = clampMinutes(asrHour * 60);
  const maghribMin = clampMinutes(maghribHour * 60 + 1);
  const ishaMin = clampMinutes(ishaHour * 60);

  const pre = Math.max(0, Math.min(45, settings.preBufferMinutes));
  const post = Math.max(5, Math.min(60, settings.postBufferMinutes));

  const entries: PrayerTimeEntry[] = [];

  if (settings.includeTahajjud) {
    // Last third of the night between Maghrib and Fajr
    const nightDuration = 1440 - maghribMin + fajrMin;
    const tahajjudMin = ((maghribMin + Math.round((nightDuration * 2) / 3)) % 1440 + 1440) % 1440;
    // Only place in pre-Fajr morning window if after midnight
    const effectiveTahajjud = tahajjudMin < fajrMin - 30 ? tahajjudMin : Math.max(120, fajrMin - 65);
    entries.push({
      name: 'Tahajjud',
      timeMinutes: effectiveTahajjud,
      isHardAnchor: true,
      windowStartMinutes: Math.max(0, effectiveTahajjud - 10),
      windowEndMinutes: Math.min(fajrMin - pre, effectiveTahajjud + 30),
      alertMode: settings.alertModes.Tahajjud,
    });
  }

  const jamaah = Math.max(0, Math.min(30, settings.jamaahOffsetMinutes ?? 0));

  const makeEntry = (name: PrayerName, timeMinutes: number, isHardAnchor: boolean): PrayerTimeEntry => {
    const alertMode =
      name === 'Sunrise'
        ? 'silent-visual'
        : settings.alertModes[name as keyof PrayerSettings['alertModes']] ?? 'adhan';

    let effPre = pre + jamaah;
    let effPost = post;

    if (settings.travelQasrMode && isHardAnchor) {
      effPre = Math.min(effPre, 10);
      effPost = Math.min(effPost, 12);
    }
    if (settings.ramadanMode && name === 'Fajr') {
      effPre = Math.max(effPre, 40); // Suhoor window before Fajr
    }
    if (settings.ramadanMode && name === 'Isha') {
      effPost = Math.max(effPost, 60); // Tarawih window after Isha
    }
    if (settings.jumuahMode && name === 'Dhuhr') {
      effPre = Math.max(effPre, 30); // Ghusl & Masjid commute
      effPost = Math.max(effPost, 45); // Khutbah + Jumu'ah prayer
    }

    return {
      name,
      timeMinutes,
      isHardAnchor,
      windowStartMinutes: isHardAnchor ? Math.max(0, timeMinutes - effPre) : timeMinutes,
      windowEndMinutes: isHardAnchor ? Math.min(1439, timeMinutes + effPost) : Math.min(1439, timeMinutes + 5),
      alertMode,
    };
  };

  entries.push(makeEntry('Fajr', fajrMin, true));
  if (settings.includeSunriseMarker) {
    entries.push(makeEntry('Sunrise', sunriseMin, false));
  }
  entries.push(makeEntry('Dhuhr', dhuhrMin, true));
  entries.push(makeEntry('Asr', asrMin, true));
  entries.push(makeEntry('Maghrib', maghribMin, true));
  entries.push(makeEntry('Isha', ishaMin, true));

  return entries.sort((a, b) => a.timeMinutes - b.timeMinutes);
}

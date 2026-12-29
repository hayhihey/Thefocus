import type { CalculationMethodId } from '../types';

export interface RegionCityPreset {
  id: string;
  country: string;
  city: string;
  ianaTimeZone: string;
  tzLabel: string;
  latitude: number;
  longitude: number;
  recommendedMethod: CalculationMethodId;
}

export const REGION_CATALOG: RegionCityPreset[] = [
  // Nigeria (West Africa Time — Africa/Lagos, UTC+1)
  { id: 'ng-lagos', country: 'Nigeria', city: 'Lagos', ianaTimeZone: 'Africa/Lagos', tzLabel: 'WAT', latitude: 6.5244, longitude: 3.3792, recommendedMethod: 'EGYPT' },
  { id: 'ng-abuja', country: 'Nigeria', city: 'Abuja', ianaTimeZone: 'Africa/Lagos', tzLabel: 'WAT', latitude: 9.0765, longitude: 7.3986, recommendedMethod: 'EGYPT' },
  { id: 'ng-kano', country: 'Nigeria', city: 'Kano', ianaTimeZone: 'Africa/Lagos', tzLabel: 'WAT', latitude: 12.0022, longitude: 8.592, recommendedMethod: 'EGYPT' },
  { id: 'ng-ibadan', country: 'Nigeria', city: 'Ibadan', ianaTimeZone: 'Africa/Lagos', tzLabel: 'WAT', latitude: 7.3775, longitude: 3.947, recommendedMethod: 'EGYPT' },
  { id: 'ng-ph', country: 'Nigeria', city: 'Port Harcourt', ianaTimeZone: 'Africa/Lagos', tzLabel: 'WAT', latitude: 4.8156, longitude: 7.0498, recommendedMethod: 'EGYPT' },
  { id: 'ng-kaduna', country: 'Nigeria', city: 'Kaduna', ianaTimeZone: 'Africa/Lagos', tzLabel: 'WAT', latitude: 10.5105, longitude: 7.4165, recommendedMethod: 'EGYPT' },
  { id: 'ng-maiduguri', country: 'Nigeria', city: 'Maiduguri', ianaTimeZone: 'Africa/Lagos', tzLabel: 'WAT', latitude: 11.8333, longitude: 13.15, recommendedMethod: 'EGYPT' },

  // Other African Regions
  { id: 'gh-accra', country: 'Ghana', city: 'Accra', ianaTimeZone: 'Africa/Accra', tzLabel: 'GMT', latitude: 5.6037, longitude: -0.187, recommendedMethod: 'EGYPT' },
  { id: 'eg-cairo', country: 'Egypt', city: 'Cairo', ianaTimeZone: 'Africa/Cairo', tzLabel: 'EET', latitude: 30.0444, longitude: 31.2357, recommendedMethod: 'EGYPT' },
  { id: 'ke-nairobi', country: 'Kenya', city: 'Nairobi', ianaTimeZone: 'Africa/Nairobi', tzLabel: 'EAT', latitude: -1.2921, longitude: 36.8219, recommendedMethod: 'MWL' },
  { id: 'za-joburg', country: 'South Africa', city: 'Johannesburg', ianaTimeZone: 'Africa/Johannesburg', tzLabel: 'SAST', latitude: -26.2041, longitude: 28.0473, recommendedMethod: 'MWL' },
  { id: 'ma-casablanca', country: 'Morocco', city: 'Casablanca', ianaTimeZone: 'Africa/Casablanca', tzLabel: 'WET', latitude: 33.5731, longitude: -7.5898, recommendedMethod: 'MWL' },

  // Middle East
  { id: 'sa-makkah', country: 'Saudi Arabia', city: 'Makkah', ianaTimeZone: 'Asia/Riyadh', tzLabel: 'AST', latitude: 21.4225, longitude: 39.8262, recommendedMethod: 'UMM_AL_QURA' },
  { id: 'sa-madinah', country: 'Saudi Arabia', city: 'Madinah', ianaTimeZone: 'Asia/Riyadh', tzLabel: 'AST', latitude: 24.4672, longitude: 39.6111, recommendedMethod: 'UMM_AL_QURA' },
  { id: 'sa-riyadh', country: 'Saudi Arabia', city: 'Riyadh', ianaTimeZone: 'Asia/Riyadh', tzLabel: 'AST', latitude: 24.7136, longitude: 46.6753, recommendedMethod: 'UMM_AL_QURA' },
  { id: 'ae-dubai', country: 'UAE', city: 'Dubai', ianaTimeZone: 'Asia/Dubai', tzLabel: 'GST', latitude: 25.2048, longitude: 55.2708, recommendedMethod: 'UMM_AL_QURA' },
  { id: 'tr-istanbul', country: 'Turkey', city: 'Istanbul', ianaTimeZone: 'Europe/Istanbul', tzLabel: 'TRT', latitude: 41.0082, longitude: 28.9784, recommendedMethod: 'MWL' },

  // Europe
  { id: 'gb-london', country: 'United Kingdom', city: 'London', ianaTimeZone: 'Europe/London', tzLabel: 'GMT/BST', latitude: 51.5072, longitude: -0.1276, recommendedMethod: 'MWL' },
  { id: 'gb-birmingham', country: 'United Kingdom', city: 'Birmingham', ianaTimeZone: 'Europe/London', tzLabel: 'GMT/BST', latitude: 52.4862, longitude: -1.8904, recommendedMethod: 'MWL' },
  { id: 'fr-paris', country: 'France', city: 'Paris', ianaTimeZone: 'Europe/Paris', tzLabel: 'CET', latitude: 48.8566, longitude: 2.3522, recommendedMethod: 'MWL' },
  { id: 'de-berlin', country: 'Germany', city: 'Berlin', ianaTimeZone: 'Europe/Berlin', tzLabel: 'CET', latitude: 52.52, longitude: 13.405, recommendedMethod: 'MWL' },

  // North America
  { id: 'us-ny', country: 'United States', city: 'New York', ianaTimeZone: 'America/New_York', tzLabel: 'ET', latitude: 40.7128, longitude: -74.006, recommendedMethod: 'ISNA' },
  { id: 'us-chicago', country: 'United States', city: 'Chicago', ianaTimeZone: 'America/Chicago', tzLabel: 'CT', latitude: 41.8781, longitude: -87.6298, recommendedMethod: 'ISNA' },
  { id: 'us-la', country: 'United States', city: 'Los Angeles', ianaTimeZone: 'America/Los_Angeles', tzLabel: 'PT', latitude: 34.0522, longitude: -118.2437, recommendedMethod: 'ISNA' },
  { id: 'ca-toronto', country: 'Canada', city: 'Toronto', ianaTimeZone: 'America/Toronto', tzLabel: 'ET', latitude: 43.6532, longitude: -79.3832, recommendedMethod: 'ISNA' },

  // Asia
  { id: 'pk-karachi', country: 'Pakistan', city: 'Karachi', ianaTimeZone: 'Asia/Karachi', tzLabel: 'PKT', latitude: 24.8607, longitude: 67.0011, recommendedMethod: 'KARACHI' },
  { id: 'in-mumbai', country: 'India', city: 'Mumbai', ianaTimeZone: 'Asia/Kolkata', tzLabel: 'IST', latitude: 19.076, longitude: 72.8777, recommendedMethod: 'KARACHI' },
  { id: 'my-kl', country: 'Malaysia', city: 'Kuala Lumpur', ianaTimeZone: 'Asia/Kuala_Lumpur', tzLabel: 'MYT', latitude: 3.139, longitude: 101.6869, recommendedMethod: 'MWL' },
  { id: 'id-jakarta', country: 'Indonesia', city: 'Jakarta', ianaTimeZone: 'Asia/Jakarta', tzLabel: 'WIB', latitude: -6.2088, longitude: 106.8456, recommendedMethod: 'MWL' },
];

export interface RegionalClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  minutesOfDay: number;
  secondsOfDay: number;
  utcOffsetHours: number;
  tzAbbr: string;
  formatted12h: string;
  formattedTimeWithSeconds: string;
  formattedDate: string;
  isoDate: string;
}

/**
 * Computes exact wall-clock date, time, and real UTC offset (DST-aware)
 * for any IANA timezone (e.g. "Africa/Lagos" -> Nigeria WAT UTC+1).
 */
export function getRegionalClockParts(
  now: Date,
  ianaTimeZone?: string,
  fallbackOffsetHours: number = 1
): RegionalClockParts {
  try {
    if (!ianaTimeZone) {
      throw new Error('use-offset-fallback');
    }
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaTimeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'short',
    });

    const parts = formatter.formatToParts(now);
    const getNum = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);

    const year = getNum('year');
    const month = getNum('month');
    const day = getNum('day');
    const rawHour = getNum('hour');
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = getNum('minute');
    const second = getNum('second');
    const tzAbbr = parts.find((p) => p.type === 'timeZoneName')?.value ?? ianaTimeZone;

    // Derive exact UTC offset in hours by comparing local wall-clock timestamp vs UTC timestamp
    const asUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
    const actualUtcMs = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      now.getUTCHours(),
      now.getUTCMinutes(),
      now.getUTCSeconds()
    );
    const utcOffsetHours = Math.round(((asUtcMs - actualUtcMs) / 3600000) * 4) / 4;

    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    const formatted12h = `${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
    const formattedTimeWithSeconds = `${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')} ${period}`;

    const dateLabel = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaTimeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(now);

    const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
      minutesOfDay: hour * 60 + minute,
      secondsOfDay: hour * 3600 + minute * 60 + second,
      utcOffsetHours,
      tzAbbr,
      formatted12h,
      formattedTimeWithSeconds,
      formattedDate: dateLabel,
      isoDate,
    };
  } catch {
    // Safe fallback using fixed offset hours if an invalid IANA zone string is supplied
    const shifted = new Date(now.getTime() + fallbackOffsetHours * 3600000);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth() + 1;
    const day = shifted.getUTCDate();
    const hour = shifted.getUTCHours();
    const minute = shifted.getUTCMinutes();
    const second = shifted.getUTCSeconds();
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    const sign = fallbackOffsetHours >= 0 ? '+' : '';
    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
      minutesOfDay: hour * 60 + minute,
      secondsOfDay: hour * 3600 + minute * 60 + second,
      utcOffsetHours: fallbackOffsetHours,
      tzAbbr: `UTC${sign}${fallbackOffsetHours}`,
      formatted12h: `${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`,
      formattedTimeWithSeconds: `${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')} ${period}`,
      formattedDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      isoDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }
}

/**
 * Auto-detects the best matching regional city from the user's browser IANA timezone.
 * Users in Nigeria (Africa/Lagos) get Lagos, Nigeria (WAT) automatically;
 * users in other countries get their local region automatically.
 */
export function detectUserRegionPreset(browserTimeZone?: string): RegionCityPreset {
  const tz =
    browserTimeZone ||
    (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : '');

  if (tz) {
    const exact = REGION_CATALOG.find((r) => r.ianaTimeZone.toLowerCase() === tz.toLowerCase());
    if (exact) return exact;

    // Match by continent/region prefix if exact city isn't in catalog
    if (tz.startsWith('Africa/')) {
      return REGION_CATALOG.find((r) => r.id === 'ng-lagos')!;
    }
    if (tz.startsWith('America/')) {
      return REGION_CATALOG.find((r) => r.id === 'us-ny')!;
    }
    if (tz.startsWith('Europe/')) {
      return REGION_CATALOG.find((r) => r.id === 'gb-london')!;
    }
    if (tz.startsWith('Asia/')) {
      return REGION_CATALOG.find((r) => r.id === 'sa-makkah')!;
    }
  }

  // Default to Lagos, Nigeria when timezone is unavailable (e.g., generic UTC/headless)
  return REGION_CATALOG.find((r) => r.id === 'ng-lagos')!;
}

/**
 * Finds the nearest catalog city by Haversine distance (used for GPS Auto-Detect).
 */
export function findNearestCityByCoords(lat: number, lng: number): RegionCityPreset {
  let best = REGION_CATALOG[0];
  let bestDist = Infinity;
  for (const city of REGION_CATALOG) {
    const dLat = (city.latitude - lat) * (Math.PI / 180);
    const dLng = (city.longitude - lng) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat * (Math.PI / 180)) *
        Math.cos(city.latitude * (Math.PI / 180)) *
        Math.sin(dLng / 2) ** 2;
    const dist = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (dist < bestDist) {
      bestDist = dist;
      best = city;
    }
  }
  return best;
}

export function getUniqueCountries(): string[] {
  return Array.from(new Set(REGION_CATALOG.map((r) => r.country)));
}

import type { AdhanVoiceProfile, SalahHabitItem } from '../types';

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Computes exact great-circle Qibla bearing (degrees clockwise from True North)
 * and Haversine distance in km to the Kaaba in Makkah.
 */
export function calculateQiblaDirection(
  lat: number,
  lng: number
): { bearingDegrees: number; compassLabel: string; distanceKm: number } {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const dLambda = toRad(KAABA_LNG - lng);

  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360;

  const dPhi = phi2 - phi1;
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const distanceKm = Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const compassLabel = dirs[Math.round(bearing / 22.5) % 16];

  return {
    bearingDegrees: Math.round(bearing * 10) / 10,
    compassLabel,
    distanceKm,
  };
}

export interface HijriDateInfo {
  formatted: string;
  day: number;
  monthName: string;
  year: number;
  isWhiteDay: boolean;
  isRamadan: boolean;
  upcomingMilestones: Array<{ name: string; note: string }>;
}

/**
 * Computes Hijri (Islamic) calendar date in the selected IANA timezone using Umm al-Qura ICU calendar.
 */
export function getHijriDateInfo(now: Date, ianaTimeZone?: string): HijriDateInfo {
  try {
    const fmt = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      timeZone: ianaTimeZone || 'Africa/Lagos',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const parts = fmt.formatToParts(now);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
    const monthName = parts.find((p) => p.type === 'month')?.value ?? 'Rajab';
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? 1448);

    const isWhiteDay = day === 13 || day === 14 || day === 15;
    const isRamadan = monthName.toLowerCase().includes('ramadan');

    const upcomingMilestones = [
      {
        name: 'White Days Sunnah Fast (13th–15th)',
        note: isWhiteDay ? 'Active today — Sunnah fasting window' : `Day ${day} of ${monthName} — plan Suhoor before Fajr`,
      },
      {
        name: 'Ramadan Deep-Focus Rhythm',
        note: isRamadan ? 'Active — enable Ramadan Mode to anchor Suhoor & Tarawih' : 'Toggle Ramadan Mode in Salah settings for Suhoor/Tarawih slotting',
      },
      {
        name: 'Day of Arafah (9 Dhul-Hijjah) & Ashura (10 Muharram)',
        note: 'High-reward fasting & reflection days automatically highlighted',
      },
    ];

    return {
      formatted: `${day} ${monthName} ${year} AH`,
      day,
      monthName,
      year,
      isWhiteDay,
      isRamadan,
      upcomingMilestones,
    };
  } catch {
    return {
      formatted: '1448 AH',
      day: 1,
      monthName: 'Rajab',
      year: 1448,
      isWhiteDay: false,
      isRamadan: false,
      upcomingMilestones: [],
    };
  }
}

export const ADHAN_VOICE_PROFILES: Array<{
  id: AdhanVoiceProfile;
  label: string;
  regionNote: string;
}> = [
  { id: 'makkah', label: 'Makkah Al-Mukarramah (Hijaz)', regionNote: 'Warm resonant Maqam Hijaz cadence' },
  { id: 'madinah', label: 'Al-Masjid an-Nabawi (Madinah)', regionNote: 'Calm lyrical descending cadence' },
  { id: 'alaqsa', label: 'Al-Aqsa Classic (Bayati)', regionNote: 'Reflective harmonic chime sequence' },
  { id: 'chime', label: 'Minimal Ambient Chime', regionNote: 'Soft unobtrusive tone for office/ward' },
];

export const POST_SALAH_ADHKAR: Array<{
  id: string;
  title: string;
  arabic: string;
  targetCount: number;
  virtue: string;
}> = [
  { id: 'adh-istighfar', title: 'Astaghfirullah (3x)', arabic: 'أَسْتَغْفِرُ اللَّهَ', targetCount: 3, virtue: 'Immediate post-Salam reflection' },
  { id: 'adh-kursi', title: 'Ayat al-Kursi (2:255)', arabic: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ', targetCount: 1, virtue: 'Recited after every obligatory Salah' },
  { id: 'adh-tasbih', title: 'SubhanAllah · Alhamdulillah · Allahu Akbar', arabic: 'سُبْحَانَ اللَّهِ · الْحَمْدُ لِلَّهِ · اللَّهُ أَكْبَرُ', targetCount: 33, virtue: '33x each + La ilaha illallah to complete 100' },
  { id: 'adh-sunnah', title: '2-Rak’ah Sunnah Rawatib', arabic: 'السُّنَنُ الرَّوَاتِبُ', targetCount: 1, virtue: 'Built into the +20m post-Salah buffer' },
];

export const DEFAULT_SALAH_HABITS: SalahHabitItem[] = [
  { id: 'hab-1', title: 'Recite 5 Ayahs + root-word review', anchorPrayer: 'Fajr', doneToday: true, streakDays: 11 },
  { id: 'hab-2', title: 'Review 3 due SM-2 flashcards (2 min)', anchorPrayer: 'Dhuhr', doneToday: false, streakDays: 9 },
  { id: 'hab-3', title: 'Clear Distraction Parking Lot notes', anchorPrayer: 'Asr', doneToday: false, streakDays: 7 },
  { id: 'hab-4', title: 'Read 1 Daily 5-Minute Radar brief', anchorPrayer: 'Maghrib', doneToday: false, streakDays: 14 },
  { id: 'hab-5', title: 'Set tomorrow’s top 3 priorities & sleep', anchorPrayer: 'Isha', doneToday: false, streakDays: 10 },
];

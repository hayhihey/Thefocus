export type CalculationMethodId = 'MWL' | 'ISNA' | 'UMM_AL_QURA' | 'EGYPT' | 'KARACHI';

export type PrayerName = 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha' | 'Tahajjud';

export type PrayerAlertMode = 'adhan' | 'chime' | 'silent-visual';

export type AdhanVoiceProfile = 'makkah' | 'madinah' | 'alaqsa' | 'chime';

export interface PrayerSettings {
  countryName?: string;
  cityName: string;
  ianaTimeZone?: string;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  method: CalculationMethodId;
  asrJuristic: 'standard' | 'hanafi';
  preBufferMinutes: number; // Wudu / prep before Salah
  postBufferMinutes: number; // Sunnah / dhikr / transition after Salah
  includeTahajjud: boolean;
  includeSunriseMarker: boolean;
  silentModeOverride: boolean;
  alertModes: Record<'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha' | 'Tahajjud', PrayerAlertMode>;
  adhanVoiceProfile?: AdhanVoiceProfile;
  ramadanMode?: boolean;
  jumuahMode?: boolean;
  travelQasrMode?: boolean;
  jamaahOffsetMinutes?: number;
}

export interface PrayerTimeEntry {
  name: PrayerName;
  timeMinutes: number; // minutes from 00:00 (0..1439)
  isHardAnchor: boolean; // true for the 5 Fard prayers (and optional Tahajjud)
  windowStartMinutes: number; // timeMinutes - preBuffer
  windowEndMinutes: number; // timeMinutes + postBuffer
  alertMode: PrayerAlertMode;
}

export type BlockCategory =
  | 'salah'
  | 'fixed'
  | 'quran'
  | 'pharmacy'
  | 'hardware'
  | 'innovation'
  | 'finance'
  | 'leadership'
  | 'work'
  | 'personal'
  | 'review';

export type TaskPriority = 'critical' | 'high' | 'medium' | 'low';

export type PreferredWindow = 'post-fajr' | 'morning' | 'afternoon' | 'evening' | 'any';

export interface FixedCommitment {
  id: string;
  title: string;
  startMinutes: number;
  endMinutes: number;
  category: 'fixed' | 'work' | 'personal';
  notes?: string;
}

export interface FlexibleGoal {
  id: string;
  title: string;
  durationMinutes: number;
  priority: TaskPriority;
  category: Exclude<BlockCategory, 'salah' | 'fixed'>;
  preferredWindow: PreferredWindow;
  deadline?: string;
  notes?: string;
  checklist: { id: string; text: string; done: boolean }[];
  completed: boolean;
  extraMinutesAdded?: number;
  linkedTrackId?: LearningTrackId;
}

export interface ScheduledBlock {
  id: string;
  sourceId: string;
  title: string;
  type: 'salah' | 'fixed' | 'flexible';
  category: BlockCategory;
  startMinutes: number;
  endMinutes: number;
  /** For Salah anchors: exact adhan minute inside the buffered window */
  exactPrayerMinutes?: number;
  prayerName?: PrayerName;
  priority?: TaskPriority;
  notes?: string;
  checklist: { id: string; text: string; done: boolean }[];
  completed: boolean;
  isImmovable: boolean;
  linkedTrackId?: LearningTrackId;
}

export interface SmartAlarm {
  id: string;
  blockId: string;
  title: string;
  triggerMinutes: number;
  kind: 'prep' | 'start' | 'wrapup' | 'salah-adhan' | 'sm2-review';
  silentOverride: boolean;
  alertMode: PrayerAlertMode;
  dismissed: boolean;
  snoozedUntilMinutes?: number;
}

export interface ParkingLotThought {
  id: string;
  text: string;
  capturedAt: string;
  blockTitle: string;
  processed: boolean;
}

export type InboxSourceApp = 'WhatsApp' | 'Chrome' | 'YouTube' | 'Telegram' | 'Files' | 'Clipboard' | 'Voice' | 'AndroidIntent';

export interface InboxItem {
  id: string;
  sourceApp: InboxSourceApp;
  rawText: string;
  url?: string;
  receivedAt: string;
  status: 'pending' | 'routed-task' | 'routed-note' | 'routed-learning';
  routedSummary?: string;
  paretoPoints?: string[];
  routedTitle?: string;
}

export interface SummaryNote {
  id: string;
  title: string;
  sourceApp: InboxSourceApp;
  summary: string;
  paretoPoints: string[];
  createdAt: string;
}

export type LearningTrackId =
  | 'quran'
  | 'pharmacy'
  | 'hardware'
  | 'innovation'
  | 'finance'
  | 'leadership'
  | 'custom';

export interface CustomLearningModule {
  id: string;
  trackId: LearningTrackId;
  title: string;
  subtitle: string;
  paretoCore20: string[];
  classicalTitle: string;
  classicalPoints: string[];
  modernTitle: string;
  modernPoints: string[];
  feynmanPrompt: string;
  studyBlocks: {
    title: string;
    durationMinutes: number;
    focusObjective: string;
    checklist: string[];
  }[];
  createdAt: string;
}

export interface Flashcard {
  id: string;
  trackId: LearningTrackId;
  topic: string;
  front: string;
  back: string;
  feynmanPrompt?: string;
  // SM-2 state
  repetitions: number;
  intervalDays: number; // 1 -> 3 -> 7 -> 21 -> ...
  easeFactor: number;
  dueDateIso: string; // YYYY-MM-DD
  lastReviewedIso?: string;
}

export interface RadarBrief {
  id: string;
  domain: string;
  headline: string;
  readMinutes: number;
  signalSummary: string;
  classicalAnchor: string;
  actionableTakeaway: string;
  read: boolean;
}

export interface SalahHabitItem {
  id: string;
  title: string;
  anchorPrayer: PrayerName;
  doneToday: boolean;
  streakDays: number;
}

export interface MistakeLogEntry {
  id: string;
  trackId: LearningTrackId;
  question: string;
  missedReason: string;
  correction: string;
  loggedAt: string;
  resolved: boolean;
}

export interface ClozeCardItem {
  id: string;
  title: string;
  domain: string;
  beforeBlank: string;
  hiddenAnswer: string;
  afterBlank: string;
  hint: string;
}

export interface LanguageMineEntry {
  id: string;
  language: string;
  term: string;
  rootOrPattern: string;
  meaning: string;
  exampleSentence: string;
}

export type UltradianPreset = '50/10' | '90/15' | '25/5';

export type FocusEnergyLevel = 'high' | 'steady' | 'low';

export interface FocusPreferences {
  ultradianPreset: UltradianPreset;
  prepWarningMinutes: number;
  audioEnabled: boolean;
  unbrokenStreakDays: number;
  totalFocusedMinutesToday: number;
  lastFocusSessionIso?: string;
  energyLevel?: FocusEnergyLevel;
  oledPureBlack?: boolean;
  dyslexiaFont?: boolean;
  rtlArabicUi?: boolean;
  sleepHoursLastNight?: number;
  nfcDeskTagCode?: string;
  fajrChallengeEnabled?: boolean;
  streakRecoveryShields?: number;
  blockedApps?: string[];
  wearOsHaptics?: boolean;
  cloudSyncHandle?: string;
}

export interface FocusFlowState {
  version: number;
  prayerSettings: PrayerSettings;
  fixedCommitments: FixedCommitment[];
  flexibleGoals: FlexibleGoal[];
  parkingLot: ParkingLotThought[];
  inboxItems: InboxItem[];
  summaryNotes: SummaryNote[];
  customModules: CustomLearningModule[];
  flashcards: Flashcard[];
  radarBriefs: RadarBrief[];
  focusPrefs: FocusPreferences;
  quranRepetitionCounts: Record<string, number>;
  hardwareChecklistDone: Record<string, boolean>;
  adhkarChecked?: Record<string, boolean>;
  salahHabits?: SalahHabitItem[];
  mistakeLog?: MistakeLogEntry[];
  clozeCards?: ClozeCardItem[];
  languageEntries?: LanguageMineEntry[];
  focusHistoryMinutes?: Record<string, number[]>;
}

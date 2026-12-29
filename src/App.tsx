import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Brain,
  CalendarClock,
  Compass,
  Inbox,
  Menu,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import type {
  ClozeCardItem,
  CustomLearningModule,
  FixedCommitment,
  Flashcard,
  FlexibleGoal,
  FocusEnergyLevel,
  FocusFlowState,
  InboxItem,
  InboxSourceApp,
  LanguageMineEntry,
  LearningTrackId,
  MistakeLogEntry,
  PrayerName,
  ScheduledBlock,
  SmartAlarm,
  UltradianPreset,
} from './types';
import { createInitialSeedState } from './data/seedData';
import { calculateDailyPrayerTimes, formatMinutesTo12h } from './utils/prayerTimes';
import { getRegionalClockParts, REGION_CATALOG } from './utils/regionTime';
import { soundscapeEngine, type SoundscapeId } from './utils/soundscapes';
import {
  buildDailySchedule,
  extendGoalDuration,
  getCommandBarSnapshot,
} from './utils/scheduler';
import { DEFAULT_SALAH_HABITS } from './utils/islamicSuite';
import { rescueRemainingDayGoals } from './utils/focusPower';
import { getDueFlashcards, reviewFlashcard, toIsoDate, type Sm2Rating } from './utils/sm2';
import {
  loadStateFromLocalStorage,
  recoverStateFromIndexedDB,
  saveStateToLocalStorage,
} from './utils/storage';
import { mountNativeBridge } from './utils/nativeBridge';
import { playToneSequence } from './utils/audio';
import { CommandCenterView } from './components/CommandCenterView';
import { TimetableView } from './components/TimetableView';
import { InboxView } from './components/InboxView';
import { LearningHubView } from './components/LearningHubView';
import { RecallLabView } from './components/RecallLabView';
import { AnalyticsCoWorkView } from './components/AnalyticsCoWorkView';
import { SettingsView } from './components/SettingsView';
import { SmartAlarmModal } from './components/SmartAlarmModal';
import { FocusLockOverlay } from './components/FocusLockOverlay';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type NavTab = 'command' | 'timetable' | 'inbox' | 'learning' | 'recall' | 'analytics' | 'settings';

const STARTER_CLOZE_CARDS: ClozeCardItem[] = [
  {
    id: 'clz-1',
    title: 'First-Order Half-Life Formula',
    domain: 'Pharmacy & PK',
    beforeBlank: 'Elimination half-life t½ = (',
    hiddenAnswer: '0.693 × Vd',
    afterBlank: ') / Clearance (CL)',
    hint: 'Natural log of 2 multiplied by Volume of Distribution',
  },
  {
    id: 'clz-2',
    title: 'WiFi CSI Channel Matrix',
    domain: 'Hardware & WiFi CSI',
    beforeBlank: 'Received OFDM symbol Y(f,t) = ',
    hiddenAnswer: 'H(f,t) · X(f,t)',
    afterBlank: ' + N(f,t) across subcarriers',
    hint: 'Complex channel frequency response times transmitted pilot',
  },
];

const STARTER_MISTAKE_LOG: MistakeLogEntry[] = [
  {
    id: 'mst-1',
    trackId: 'pharmacy',
    question: 'Which CYP450 interaction causes bleeding with Warfarin + Fluconazole?',
    missedReason: 'Confused Fluconazole with an inducer instead of a potent CYP2C9 inhibitor.',
    correction: 'Fluconazole potently INHIBITS CYP2C9, increasing S-warfarin levels and spiking INR.',
    loggedAt: 'Yesterday',
    resolved: false,
  },
];

const STARTER_LANGUAGE_ENTRIES: LanguageMineEntry[] = [
  {
    id: 'lng-1',
    language: 'Arabic (Qur’anic)',
    term: 'عِلْم (Ilm)',
    rootOrPattern: 'ع - ل - م',
    meaning: 'Deep verified knowledge, awareness, and discernment',
    exampleSentence: 'وَقُل رَّبِّ زِدْنِي عِلْمًا — "My Lord, increase me in knowledge."',
  },
  {
    id: 'lng-2',
    language: 'Medical Latin/Greek',
    term: 'Nephrotoxicity',
    rootOrPattern: 'nephros (kidney) + toxikon (poison)',
    meaning: 'Drug-induced impairment of glomerular filtration or renal tubules',
    exampleSentence: 'Monitor serum creatinine and CrCl closely when combining vancomycin with aminoglycosides.',
  },
];

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'command', label: 'Command Center', breadcrumb: 'FocusFlow OS / Command Center', icon: Compass },
  { id: 'timetable', label: 'Timetable & Salah', breadcrumb: 'FocusFlow OS / Timetable & Salah', icon: CalendarClock },
  { id: 'inbox', label: 'Capture Inbox', breadcrumb: 'FocusFlow OS / Cross-App Inbox', icon: Inbox },
  { id: 'learning', label: 'Learning Hub', breadcrumb: 'FocusFlow OS / Learning Hub', icon: BookOpen },
  { id: 'recall', label: 'Active Recall SM-2', breadcrumb: 'FocusFlow OS / Active Recall & Mastery Labs', icon: Brain },
  { id: 'analytics', label: 'Analytics & Co-Work', breadcrumb: 'FocusFlow OS / Heatmap, Burnout & Habits', icon: BarChart3 },
  { id: 'settings', label: 'Settings & Backup', breadcrumb: 'FocusFlow OS / Settings, Accessibility & APK', icon: Settings },
];

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export default function App() {
  const [state, setState] = useState<FocusFlowState>(() =>
    loadStateFromLocalStorage(createInitialSeedState())
  );
  const [activeTab, setActiveTab] = useState<NavTab>('command');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());

  const [focusLockBlock, setFocusLockBlock] = useState<ScheduledBlock | null | undefined>(undefined);
  const [focusStartIgnition, setFocusStartIgnition] = useState(false);
  const [activeSoundscape, setActiveSoundscape] = useState<SoundscapeId>('off');
  const [activeAlarm, setActiveAlarm] = useState<SmartAlarm | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const firedAlarmIdsRef = useRef<Set<string>>(new Set());

  const handleChangeSoundscape = (id: SoundscapeId) => {
    setActiveSoundscape(id);
    soundscapeEngine.play(id);
  };

  useEffect(() => {
    return () => soundscapeEngine.stop();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  // Attempt IndexedDB recovery if localStorage was cleared
  useEffect(() => {
    const raw = window.localStorage.getItem('focusflow_ai_state_v1');
    if (!raw) {
      recoverStateFromIndexedDB().then((recovered) => {
        if (recovered) setState(recovered);
      });
    }
  }, []);

  // Persist every state change to localStorage + IndexedDB
  useEffect(() => {
    saveStateToLocalStorage(state);
  }, [state]);

  // Live 1-second clock for countdowns & automatic alarm trigger checks
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Mount Android WebView / Capacitor Native Bridge
  useEffect(() => {
    return mountNativeBridge({
      onShareIntent: (payload) => {
        setState((prev) => ({
          ...prev,
          inboxItems: [
            {
              id: `inb-${Date.now()}`,
              sourceApp: payload.sourceApp,
              rawText: payload.text,
              url: payload.url,
              receivedAt: 'Just now (Android Share Intent)',
              status: 'pending',
            },
            ...prev.inboxItems,
          ],
        }));
        showToast(`Received Share Intent from ${payload.sourceApp} into Inbox.`);
      },
      onNotification: (payload) => {
        setState((prev) => ({
          ...prev,
          inboxItems: [
            {
              id: `inb-${Date.now()}`,
              sourceApp: payload.appLabel,
              rawText: `${payload.title}: ${payload.body}`,
              receivedAt: 'Just now (NotificationListener)',
              status: 'pending',
            },
            ...prev.inboxItems,
          ],
        }));
        showToast(`Captured ${payload.appLabel} notification via Android Bridge.`);
      },
      onCalendarSync: (events) => {
        setState((prev) => ({
          ...prev,
          fixedCommitments: [
            ...prev.fixedCommitments,
            ...events.map((ev) => ({
              id: `cal-${ev.id}-${Date.now()}`,
              title: `${ev.title} (${ev.calendarName})`,
              startMinutes: ev.startMinutes,
              endMinutes: ev.endMinutes,
              category: 'work' as const,
            })),
          ],
        }));
        showToast(`Synced ${events.length} external calendar event(s).`);
      },
    });
  }, []);

  // Region-aware local clock (e.g., Africa/Lagos -> Nigeria WAT, Asia/Riyadh -> Saudi AST, etc.)
  const resolvedIanaTimeZone = useMemo(() => {
    if (state.prayerSettings.ianaTimeZone) return state.prayerSettings.ianaTimeZone;
    const matched = REGION_CATALOG.find(
      (c) => c.city.toLowerCase() === state.prayerSettings.cityName.trim().toLowerCase()
    );
    return matched?.ianaTimeZone;
  }, [state.prayerSettings.ianaTimeZone, state.prayerSettings.cityName]);

  const regionalClock = useMemo(
    () =>
      getRegionalClockParts(
        now,
        resolvedIanaTimeZone,
        state.prayerSettings.timezoneOffsetHours
      ),
    [now, resolvedIanaTimeZone, state.prayerSettings.timezoneOffsetHours]
  );

  // Derived Salah times & Auto-Slotted Timetable in selected region's local time
  const prayerTimes = useMemo(
    () => calculateDailyPrayerTimes(state.prayerSettings, now, regionalClock),
    [state.prayerSettings, regionalClock.isoDate, regionalClock.utcOffsetHours]
  );

  const schedule = useMemo(
    () =>
      buildDailySchedule({
        prayerTimes,
        prayerSettings: state.prayerSettings,
        fixedCommitments: state.fixedCommitments,
        flexibleGoals: state.flexibleGoals,
        prepWarningMinutes: state.focusPrefs.prepWarningMinutes,
      }),
    [
      prayerTimes,
      state.prayerSettings,
      state.fixedCommitments,
      state.flexibleGoals,
      state.focusPrefs.prepWarningMinutes,
    ]
  );

  const commandSnapshot = useMemo(
    () =>
      getCommandBarSnapshot({
        blocks: schedule.blocks,
        prayerTimes,
        freeGaps: schedule.freeGaps,
        alarms: schedule.alarms,
        now,
        regionalMinutesOfDay: regionalClock.minutesOfDay,
        regionalSecondsOfDay: regionalClock.secondsOfDay,
      }),
    [schedule.blocks, prayerTimes, schedule.freeGaps, schedule.alarms, now, regionalClock.minutesOfDay, regionalClock.secondsOfDay]
  );

  const dueFlashcards = useMemo(
    () => getDueFlashcards(state.flashcards, regionalClock.isoDate || toIsoDate(now)),
    [state.flashcards, regionalClock.isoDate, now]
  );

  // Automatic real-time alarm trigger when selected region's clock minute hits an alarm triggerMinute
  useEffect(() => {
    const nowMin = regionalClock.minutesOfDay;
    if (regionalClock.second !== 0) return;
    const dueAlarm = schedule.alarms.find(
      (a) => a.triggerMinutes === nowMin && !firedAlarmIdsRef.current.has(a.id)
    );
    if (dueAlarm) {
      firedAlarmIdsRef.current.add(dueAlarm.id);
      setActiveAlarm(dueAlarm);
      if (state.focusPrefs.audioEnabled) {
        playToneSequence(dueAlarm.kind === 'salah-adhan' ? 'adhan' : 'chime');
      }
    }
  }, [regionalClock.minutesOfDay, regionalClock.second, schedule.alarms, state.focusPrefs.audioEnabled]);

  const triggerAlarmPreview = (alarm: SmartAlarm) => {
    setActiveAlarm(alarm);
    if (state.focusPrefs.audioEnabled) {
      playToneSequence(alarm.kind === 'salah-adhan' ? 'adhan' : 'chime');
    }
  };

  // State mutation helpers
  const handleNeed15mGoal = (goalId: string) => {
    setState((prev) => ({
      ...prev,
      flexibleGoals: extendGoalDuration(prev.flexibleGoals, goalId, 15),
    }));
    showToast('Extended block by +15m and dynamically reflowed later flexible tasks around Salah.');
  };

  const handleToggleGoalCompleted = (goalId: string) => {
    setState((prev) => ({
      ...prev,
      flexibleGoals: prev.flexibleGoals.map((g) =>
        g.id === goalId ? { ...g, completed: !g.completed } : g
      ),
    }));
  };

  const handleToggleChecklistItem = (goalId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      flexibleGoals: prev.flexibleGoals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              checklist: g.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
            }
          : g
      ),
    }));
  };

  const handleAddParkingThought = (text: string, blockTitle?: string) => {
    const nowTimeStr = `${regionalClock.formatted12h} ${regionalClock.tzAbbr}`;
    setState((prev) => ({
      ...prev,
      parkingLot: [
        {
          id: `pl-${Date.now()}`,
          text,
          capturedAt: nowTimeStr,
          blockTitle: blockTitle || commandSnapshot.activeBlock?.title || 'Command Center',
          processed: false,
        },
        ...prev.parkingLot,
      ],
    }));
  };

  const handleAddFlexibleGoals = (goals: Omit<FlexibleGoal, 'id'>[]) => {
    setState((prev) => ({
      ...prev,
      flexibleGoals: [
        ...prev.flexibleGoals,
        ...goals.map((g, i) => ({ ...g, id: `goal-${Date.now()}-${i}` })),
      ],
    }));
  };

  const handleAddFixedCommitment = (item: Omit<FixedCommitment, 'id'>) => {
    setState((prev) => ({
      ...prev,
      fixedCommitments: [...prev.fixedCommitments, { ...item, id: `fix-${Date.now()}` }],
    }));
  };

  const handleAddInboxItem = (sourceApp: InboxSourceApp, rawText: string, url?: string) => {
    setState((prev) => ({
      ...prev,
      inboxItems: [
        {
          id: `inb-${Date.now()}`,
          sourceApp,
          rawText,
          url,
          receivedAt: `Today · ${formatMinutesTo12h(regionalClock.minutesOfDay)} ${regionalClock.tzAbbr}`,
          status: 'pending',
        },
        ...prev.inboxItems,
      ],
    }));
    showToast(`Captured ${sourceApp} item into Cross-App Inbox.`);
  };

  const handleReviewCard = (cardId: string, rating: Sm2Rating) => {
    const today = regionalClock.isoDate || toIsoDate(now);
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.map((c) => (c.id === cardId ? reviewFlashcard(c, rating, today) : c)),
    }));
  };

  const handleAddFlashcards = (
    cards: Omit<Flashcard, 'id' | 'repetitions' | 'intervalDays' | 'easeFactor' | 'dueDateIso'>[]
  ) => {
    const today = regionalClock.isoDate || toIsoDate(now);
    setState((prev) => ({
      ...prev,
      flashcards: [
        ...cards.map((c, idx) => ({
          ...c,
          id: `fc-${Date.now()}-${idx}`,
          repetitions: 0,
          intervalDays: 0,
          easeFactor: 2.5,
          dueDateIso: today,
        })),
        ...prev.flashcards,
      ],
    }));
  };

  // Gemini API Integrations (Server-side /api/ai/*)
  const handleParseNaturalSchedule = async (text: string): Promise<string> => {
    const summary = schedule.blocks
      .map((b) => `${formatMinutesTo12h(b.startMinutes)}-${formatMinutesTo12h(b.endMinutes)} ${b.title}`)
      .join('; ');
    const data = await postJson<{
      goals: Array<{
        title: string;
        durationMinutes: number;
        priority: FlexibleGoal['priority'];
        category: FlexibleGoal['category'];
        preferredWindow: FlexibleGoal['preferredWindow'];
        notes: string;
        checklist: string[];
      }>;
      rationale: string;
    }>('/api/ai/parse-schedule', { text, existingSummary: summary });

    handleAddFlexibleGoals(
      data.goals.map((g) => ({
        title: g.title,
        durationMinutes: g.durationMinutes,
        priority: g.priority,
        category: g.category,
        preferredWindow: g.preferredWindow,
        notes: g.notes,
        checklist: g.checklist.map((step, i) => ({ id: `ai-chk-${Date.now()}-${i}`, text: step, done: false })),
        completed: false,
      }))
    );
    showToast(`Auto-slotted ${data.goals.length} Gemini-parsed goal(s) around Salah anchors.`);
    return data.rationale;
  };

  const handleAnalyzeInboxItem = async (
    item: InboxItem,
    preferredAction: 'auto' | 'task' | 'note' | 'learning' = 'auto'
  ) => {
    const data = await postJson<{
      routeType: 'task' | 'note' | 'learning';
      title: string;
      summary: string;
      paretoPoints: string[];
      durationMinutes: number;
      priority: FlexibleGoal['priority'];
      trackId: LearningTrackId;
      classicalFoundation: string;
      modernFrontier: string;
      checklist: string[];
      flashcards: { front: string; back: string }[];
    }>('/api/ai/parse-inbox', {
      content: `${item.rawText}${item.url ? `\nURL: ${item.url}` : ''}`,
      sourceApp: item.sourceApp,
      preferredAction,
    });

    const routeType = preferredAction === 'auto' ? data.routeType : preferredAction;

    if (routeType === 'task') {
      handleAddFlexibleGoals([
        {
          title: data.title,
          durationMinutes: Math.max(15, Math.min(90, data.durationMinutes || 35)),
          priority: data.priority || 'high',
          category: data.trackId === 'custom' ? 'work' : data.trackId,
          preferredWindow: 'any',
          notes: data.summary,
          checklist: data.checklist.map((c, idx) => ({ id: `inb-c-${Date.now()}-${idx}`, text: c, done: false })),
          completed: false,
        },
      ]);
    } else if (routeType === 'learning') {
      const mod: CustomLearningModule = {
        id: `mod-${Date.now()}`,
        trackId: data.trackId,
        title: data.title,
        subtitle: `Captured from ${item.sourceApp}`,
        paretoCore20: data.paretoPoints,
        classicalTitle: 'Classical / Standard Foundations',
        classicalPoints: [data.classicalFoundation],
        modernTitle: 'Modern Developments & Frontiers',
        modernPoints: [data.modernFrontier],
        feynmanPrompt: `Explain the core takeaway of "${data.title}" in plain language.`,
        studyBlocks: [
          {
            title: `Study: ${data.title}`,
            durationMinutes: Math.max(25, Math.min(45, data.durationMinutes || 35)),
            focusObjective: data.summary,
            checklist: data.checklist,
          },
        ],
        createdAt: `Today · ${formatMinutesTo12h(regionalClock.minutesOfDay)} ${regionalClock.tzAbbr}`,
      };
      setState((prev) => ({
        ...prev,
        customModules: [mod, ...prev.customModules],
      }));
      if (data.flashcards.length > 0) {
        handleAddFlashcards(
          data.flashcards.map((fc) => ({
            trackId: data.trackId,
            topic: data.title,
            front: fc.front,
            back: fc.back,
          }))
        );
      }
    }

    // Always also record summary note & update inbox item status
    setState((prev) => ({
      ...prev,
      inboxItems: prev.inboxItems.map((i) =>
        i.id === item.id
          ? {
              ...i,
              status:
                routeType === 'task'
                  ? 'routed-task'
                  : routeType === 'learning'
                  ? 'routed-learning'
                  : 'routed-note',
              routedTitle: data.title,
              routedSummary: data.summary,
              paretoPoints: data.paretoPoints,
            }
          : i
      ),
      summaryNotes: [
        {
          id: `note-${Date.now()}`,
          title: data.title,
          sourceApp: item.sourceApp,
          summary: data.summary,
          paretoPoints: data.paretoPoints,
          createdAt: `Today · ${formatMinutesTo12h(regionalClock.minutesOfDay)} ${regionalClock.tzAbbr}`,
        },
        ...prev.summaryNotes,
      ],
    }));

    showToast(
      routeType === 'task'
        ? `Routed "${data.title}" to Timetable with automatic alarm.`
        : routeType === 'learning'
        ? `Created Learning Hub module + SM-2 cards for "${data.title}".`
        : `Saved 80/20 Summary Note "${data.title}".`
    );
  };

  const handleGenerateCustomCurriculum = async (
    topic: string,
    blockMinutes: number
  ): Promise<CustomLearningModule> => {
    const data = await postJson<{
      title: string;
      subtitle: string;
      paretoCore20: string[];
      classicalTitle: string;
      classicalPoints: string[];
      modernTitle: string;
      modernPoints: string[];
      studyBlocks: CustomLearningModule['studyBlocks'];
      feynmanPrompt: string;
      flashcards: { front: string; back: string }[];
    }>('/api/ai/generate-curriculum', { topic, blockMinutes });

    const mod: CustomLearningModule = {
      id: `mod-${Date.now()}`,
      trackId: 'custom',
      title: data.title,
      subtitle: data.subtitle,
      paretoCore20: data.paretoCore20,
      classicalTitle: data.classicalTitle,
      classicalPoints: data.classicalPoints,
      modernTitle: data.modernTitle,
      modernPoints: data.modernPoints,
      feynmanPrompt: data.feynmanPrompt,
      studyBlocks: data.studyBlocks,
      createdAt: `Today · ${formatMinutesTo12h(regionalClock.minutesOfDay)} ${regionalClock.tzAbbr}`,
    };

    setState((prev) => ({
      ...prev,
      customModules: [mod, ...prev.customModules],
    }));

    if (data.flashcards?.length) {
      handleAddFlashcards(
        data.flashcards.map((f) => ({
          trackId: 'custom',
          topic: data.title,
          front: f.front,
          back: f.back,
          feynmanPrompt: data.feynmanPrompt,
        }))
      );
    }

    return mod;
  };

  const handleRefreshRadar = async () => {
    const data = await postJson<{
      briefs: Array<{
        domain: string;
        headline: string;
        readMinutes: number;
        signalSummary: string;
        classicalAnchor: string;
        actionableTakeaway: string;
      }>;
    }>('/api/ai/radar-brief', {
      domains: [
        'Clinical Pharmacy & Biologics',
        'Embedded Hardware & WiFi CSI Sensing',
        'First-Principles Innovation & AI',
        'Value Finance & Unit Economics',
      ],
    });
    setState((prev) => ({
      ...prev,
      radarBriefs: data.briefs.map((b, idx) => ({
        ...b,
        id: `rad-${Date.now()}-${idx}`,
        read: false,
      })),
    }));
    showToast('Refreshed Daily 5-Minute Radar executive briefs.');
  };

  // --- 50-Feature Expansion Handlers ---
  const activeSalahHabits = state.salahHabits ?? DEFAULT_SALAH_HABITS;
  const activeClozeCards = state.clozeCards ?? STARTER_CLOZE_CARDS;
  const activeMistakeLog = state.mistakeLog ?? STARTER_MISTAKE_LOG;
  const activeLanguageEntries = state.languageEntries ?? STARTER_LANGUAGE_ENTRIES;
  const activeBlockedApps = state.focusPrefs.blockedApps ?? ['TikTok', 'Instagram', 'YouTube Shorts'];
  const activeAdhkarChecked = state.adhkarChecked ?? {};

  const handleRescueMyDay = () => {
    const remainingBudget = Math.max(
      45,
      schedule.freeGaps
        .filter((g) => g.endMinutes > regionalClock.minutesOfDay)
        .reduce((acc, g) => acc + Math.max(0, g.endMinutes - Math.max(g.startMinutes, regionalClock.minutesOfDay)), 0)
    );
    const rescued = rescueRemainingDayGoals(state.flexibleGoals, remainingBudget);
    setState((prev) => ({
      ...prev,
      flexibleGoals: rescued.updatedGoals,
    }));
    showToast(
      `Rescued ${rescued.rescuedCount} high-priority block(s) into remaining gaps (${rescued.deferredCount} deferred) around Salah.`
    );
  };

  const handleVoiceReschedule = async (transcript: string): Promise<string> => {
    const res = await postJson<{
      actionType: 'add' | 'extend' | 'defer' | 'move-window';
      targetKeyword: string;
      newTitle: string;
      minutesDelta: number;
      preferredWindow: FlexibleGoal['preferredWindow'];
      confirmation: string;
    }>('/api/ai/voice-reschedule', {
      transcript,
      existingGoals: state.flexibleGoals.filter((g) => !g.completed).map((g) => g.title),
    });

    const matchGoal = state.flexibleGoals.find(
      (g) =>
        !g.completed &&
        res.targetKeyword &&
        g.title.toLowerCase().includes(res.targetKeyword.toLowerCase())
    );

    if (res.actionType === 'extend') {
      const targetId =
        matchGoal?.id ||
        (commandSnapshot.activeBlock?.type === 'flexible' ? commandSnapshot.activeBlock.sourceId : undefined) ||
        schedule.blocks.find((b) => b.type === 'flexible' && !b.completed)?.sourceId;
      if (targetId) {
        setState((prev) => ({
          ...prev,
          flexibleGoals: extendGoalDuration(prev.flexibleGoals, targetId, Math.max(5, res.minutesDelta || 15)),
        }));
      }
    } else if (res.actionType === 'add') {
      handleAddFlexibleGoals([
        {
          title: res.newTitle || transcript.slice(0, 55),
          durationMinutes: Math.max(15, Math.min(90, res.minutesDelta || 30)),
          priority: 'high',
          category: 'work',
          preferredWindow: res.preferredWindow || 'any',
          notes: `Voice command: ${transcript}`,
          checklist: [],
          completed: false,
        },
      ]);
    } else if (res.actionType === 'move-window' && matchGoal) {
      setState((prev) => ({
        ...prev,
        flexibleGoals: prev.flexibleGoals.map((g) =>
          g.id === matchGoal.id ? { ...g, preferredWindow: res.preferredWindow || 'evening' } : g
        ),
      }));
    } else if (res.actionType === 'defer') {
      handleRescueMyDay();
    }
    showToast(res.confirmation);
    return res.confirmation;
  };

  const handleDeconstructDocument = async (title: string, content: string, sourceType: string) => {
    const data = await postJson<{
      title: string;
      summary: string;
      paretoCore20: string[];
      classicalAnchor: string;
      modernFrontier: string;
      studyBlocks: Array<{ title: string; durationMinutes: number; focusObjective: string }>;
      flashcards: Array<{ front: string; back: string }>;
    }>('/api/ai/deconstruct-document', { title, content, sourceType });

    const firstBlockDuration = Math.max(20, Math.min(60, data.studyBlocks?.[0]?.durationMinutes || 30));
    const mod: CustomLearningModule = {
      id: `doc-mod-${Date.now()}`,
      trackId: 'custom',
      title: data.title,
      subtitle: `${sourceType} · 80/20 Deconstructed`,
      paretoCore20: data.paretoCore20,
      classicalTitle: 'Core Foundations',
      classicalPoints: [data.classicalAnchor],
      modernTitle: 'Modern Context & Frontier',
      modernPoints: [data.modernFrontier],
      feynmanPrompt: `Explain the vital 20% of "${data.title}" in simple terms without looking at notes.`,
      studyBlocks: (data.studyBlocks?.length
        ? data.studyBlocks
        : [{ title: `Master: ${data.title}`, durationMinutes: firstBlockDuration, focusObjective: data.summary }]
      ).map((sb) => ({
        ...sb,
        checklist: data.paretoCore20.slice(0, 3),
      })),
      createdAt: `Today · ${formatMinutesTo12h(regionalClock.minutesOfDay)} ${regionalClock.tzAbbr}`,
    };

    setState((prev) => ({
      ...prev,
      customModules: [mod, ...prev.customModules],
    }));

    if (data.flashcards?.length) {
      handleAddFlashcards(
        data.flashcards.map((f) => ({
          trackId: 'custom',
          topic: data.title,
          front: f.front,
          back: f.back,
          feynmanPrompt: mod.feynmanPrompt,
        }))
      );
    }

    handleAddFlexibleGoals([
      {
        title: `Study: ${data.title}`,
        durationMinutes: firstBlockDuration,
        priority: 'high',
        category: 'work',
        preferredWindow: 'any',
        notes: data.summary || data.paretoCore20.join(' · '),
        checklist: data.paretoCore20.slice(0, 3).map((pt, i) => ({
          id: `doc-chk-${Date.now()}-${i}`,
          text: pt,
          done: false,
        })),
        completed: false,
      },
    ]);
    showToast(`Deconstructed "${data.title}" into Learning Hub, SM-2 deck, and Timetable.`);
  };

  const handlePollWebhookInbox = async (): Promise<number> => {
    const res = await fetch('/api/capture/webhook');
    if (!res.ok) return 0;
    const data = (await res.json()) as {
      items: Array<{ id: string; sourceApp: InboxSourceApp; text?: string; rawText?: string; url?: string; receivedAt: string }>;
    };
    if (!data.items || data.items.length === 0) return 0;
    setState((prev) => ({
      ...prev,
      inboxItems: [
        ...data.items.map((item) => ({
          id: item.id,
          sourceApp: item.sourceApp || 'WhatsApp',
          rawText: item.text || item.rawText || '',
          url: item.url,
          receivedAt: 'Webhook Capture',
          status: 'pending' as const,
        })),
        ...prev.inboxItems,
      ],
    }));
    showToast(`Pulled ${data.items.length} item(s) from WhatsApp/Telegram/Browser webhook.`);
    return data.items.length;
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const alarmTargetBlock = activeAlarm
    ? schedule.blocks.find((b) => b.id === activeAlarm.blockId) ?? null
    : null;

  return (
    <div
      dir={state.focusPrefs.rtlArabicUi ? 'rtl' : 'ltr'}
      className={`flex min-h-screen bg-[#0B0E14] text-[#E6ECF5] ${
        state.focusPrefs.oledPureBlack ? 'theme-oled' : ''
      } ${state.focusPrefs.dyslexiaFont ? 'font-dyslexia' : ''}`}
    >
      {/* DESKTOP SIDEBAR (252px) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#1E2636] bg-[#0F131D] lg:flex">
        <div className="flex h-16 items-center border-b border-[#1E2636] px-6">
          <button
            type="button"
            onClick={() => setActiveTab('command')}
            className="font-display text-lg font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            FocusFlow AI
          </button>
        </div>

        <nav aria-label="Primary Workspace Navigation" className="flex-1 space-y-1 px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const pendingInbox = item.id === 'inbox' ? state.inboxItems.filter((i) => i.status === 'pending').length : 0;
            const dueCount = item.id === 'recall' ? dueFlashcards.length : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#192234] text-[#F8FAFC]'
                    : 'text-[#8C9BB5] hover:bg-[#141B29] hover:text-[#E6ECF5]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? 'text-[#E5A93C]' : 'text-[#64748B]'}`} />
                  {item.label}
                </span>
                {(pendingInbox > 0 || dueCount > 0) && (
                  <span className="font-mono-tabular text-xs text-[#E5A93C]">
                    {pendingInbox || dueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Sidebar Summary Footer + In-App PWA Install */}
        <div className="border-t border-[#1E2636] px-5 py-4 text-xs text-[#7D8CA8] space-y-2.5">
          <div>
            <p className="font-medium text-[#CBD5E1]">
              {state.prayerSettings.cityName}
              {state.prayerSettings.countryName ? `, ${state.prayerSettings.countryName}` : ''}
            </p>
            <p className="font-mono-tabular mt-1 text-[#E5A93C]">
              {regionalClock.formatted12h} {regionalClock.tzAbbr}
            </p>
            <p className="font-mono-tabular mt-0.5">
              {commandSnapshot.nextPrayer
                ? `Next: ${commandSnapshot.nextPrayer.entry.name} · ${formatMinutesTo12h(commandSnapshot.nextPrayer.entry.timeMinutes)}`
                : 'Synced'}
            </p>
          </div>
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* MOBILE NAV DRAWER */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-50 flex w-64 flex-col border-r border-[#1E2636] bg-[#0F131D]">
            <div className="flex h-16 items-center justify-between border-b border-[#1E2636] px-5">
              <span className="font-display text-base font-bold text-[#F8FAFC]">FocusFlow AI</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-[#8C9BB5] hover:text-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Mobile Navigation" className="flex-1 space-y-1 px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#192234] text-[#F8FAFC]' : 'text-[#8C9BB5]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#E5A93C]' : 'text-[#64748B]'}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#1E2636] p-3">
              <PWAInstallButton compact />
            </div>
          </aside>
        </div>
      )}

      {/* MAIN CONTENT SHELL */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* TOP BAR CONTRACT: Breadcrumb on left + 1 Primary Action on right */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#1E2636] bg-[#0B0E14]/95 px-4 backdrop-blur sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-2 text-[#9AA8C1] hover:bg-[#171D2B] hover:text-[#F8FAFC] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-medium text-[#9AA8C1]">
              {activeNavMeta.breadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="font-mono-tabular hidden text-xs text-[#9AA8C1] sm:inline">
              {regionalClock.formattedTimeWithSeconds} {regionalClock.tzAbbr} · {state.prayerSettings.cityName}
            </span>
            <button
              type="button"
              onClick={() => {
                setFocusStartIgnition(false);
                setFocusLockBlock(
                  commandSnapshot.activeBlock ??
                    schedule.blocks.find((b) => b.type === 'flexible' && !b.completed) ??
                    null
                );
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#E5A93C]/60 hover:bg-[#1E273B] whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5 text-[#E5A93C]" />
              Enter Focus Lock
            </button>
          </div>
        </header>

        {/* Global Action Toast */}
        {toast && (
          <div
            role="status"
            className="mx-4 mt-4 rounded-lg border border-[#E5A93C]/40 bg-[#E5A93C]/10 px-4 py-2.5 text-xs font-medium text-[#F5CB74] sm:mx-8"
          >
            {toast}
          </div>
        )}

        {/* Active View Viewport */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {activeTab === 'command' && (
            <CommandCenterView
              regionalClock={regionalClock}
              snapshot={commandSnapshot}
              prayerTimes={prayerTimes}
              prayerSettings={state.prayerSettings}
              blocks={schedule.blocks}
              alarms={schedule.alarms}
              radarBriefs={state.radarBriefs}
              dueFlashcards={dueFlashcards}
              parkingLot={state.parkingLot}
              focusPrefs={state.focusPrefs}
              activeSoundscape={activeSoundscape}
              onSelectRegion={(next) => {
                setState((prev) => ({ ...prev, prayerSettings: next }));
                showToast(`Switched regional clock & Salah anchors to ${next.cityName}${next.countryName ? `, ${next.countryName}` : ''}.`);
              }}
              onChangeSoundscape={handleChangeSoundscape}
              onChangeEnergyLevel={(level: FocusEnergyLevel) => {
                const nextPreset: UltradianPreset =
                  level === 'high' ? '90/15' : level === 'low' ? '25/5' : '50/10';
                setState((prev) => ({
                  ...prev,
                  focusPrefs: {
                    ...prev.focusPrefs,
                    energyLevel: level,
                    ultradianPreset: nextPreset,
                  },
                }));
              }}
              onStartFocus={(blk, ignition) => {
                setFocusStartIgnition(Boolean(ignition));
                setFocusLockBlock(blk);
              }}
              onNeedMoreTime={(blk) => handleNeed15mGoal(blk.sourceId)}
              onCompleteBlock={(blk) => handleToggleGoalCompleted(blk.sourceId)}
              onToggleChecklistItem={handleToggleChecklistItem}
              onSimulateAlarm={triggerAlarmPreview}
              onNavigate={(tab) => setActiveTab(tab)}
              onMarkBriefRead={(id) =>
                setState((prev) => ({
                  ...prev,
                  radarBriefs: prev.radarBriefs.map((b) => (b.id === id ? { ...b, read: !b.read } : b)),
                }))
              }
              onRefreshRadar={handleRefreshRadar}
              onMarkThoughtProcessed={(id) =>
                setState((prev) => ({
                  ...prev,
                  parkingLot: prev.parkingLot.map((p) => (p.id === id ? { ...p, processed: true } : p)),
                }))
              }
              onAddParkingThought={(text) => handleAddParkingThought(text)}
              onRescueMyDay={handleRescueMyDay}
              onVoiceReschedule={handleVoiceReschedule}
            />
          )}

          {activeTab === 'timetable' && (
            <TimetableView
              regionalClock={regionalClock}
              prayerSettings={state.prayerSettings}
              prayerTimes={prayerTimes}
              fixedCommitments={state.fixedCommitments}
              flexibleGoals={state.flexibleGoals}
              blocks={schedule.blocks}
              unscheduledGoals={schedule.unscheduledGoals}
              alarms={schedule.alarms}
              freeGaps={schedule.freeGaps}
              onUpdatePrayerSettings={(next) =>
                setState((prev) => ({ ...prev, prayerSettings: next }))
              }
              onAddFixedCommitment={handleAddFixedCommitment}
              onDeleteFixedCommitment={(id) =>
                setState((prev) => ({
                  ...prev,
                  fixedCommitments: prev.fixedCommitments.filter((f) => f.id !== id),
                }))
              }
              onAddFlexibleGoal={(goal) => {
                handleAddFlexibleGoals([goal]);
                showToast(`Auto-slotted "${goal.title}" into an open gap around Salah.`);
              }}
              onDeleteFlexibleGoal={(id) =>
                setState((prev) => ({
                  ...prev,
                  flexibleGoals: prev.flexibleGoals.filter((g) => g.id !== id),
                }))
              }
              onToggleGoalCompleted={handleToggleGoalCompleted}
              onNeed15mGoal={handleNeed15mGoal}
              onStartFocusBlock={(blk) => setFocusLockBlock(blk)}
              onTriggerAlarm={triggerAlarmPreview}
              onParseNaturalSchedule={handleParseNaturalSchedule}
              adhkarChecked={activeAdhkarChecked}
              fajrChallengeEnabled={Boolean(state.focusPrefs.fajrChallengeEnabled)}
              onToggleAdhkar={(id) =>
                setState((prev) => ({
                  ...prev,
                  adhkarChecked: {
                    ...(prev.adhkarChecked ?? {}),
                    [id]: !(prev.adhkarChecked ?? {})[id],
                  },
                }))
              }
              onToggleFajrChallenge={(enabled) =>
                setState((prev) => ({
                  ...prev,
                  focusPrefs: { ...prev.focusPrefs, fajrChallengeEnabled: enabled },
                }))
              }
            />
          )}

          {activeTab === 'inbox' && (
            <InboxView
              inboxItems={state.inboxItems}
              summaryNotes={state.summaryNotes}
              blockedApps={activeBlockedApps}
              wearOsHaptics={Boolean(state.focusPrefs.wearOsHaptics)}
              activeBlockTitle={
                commandSnapshot.activeBlock?.title ||
                schedule.blocks.find((b) => b.type === 'flexible' && !b.completed)?.title ||
                'Open Deep-Work Window'
              }
              nextPrayerSummary={
                commandSnapshot.nextPrayer
                  ? `Next Salah: ${commandSnapshot.nextPrayer.entry.name} · ${formatMinutesTo12h(commandSnapshot.nextPrayer.entry.timeMinutes)}`
                  : 'All 5 Salah Anchors Synced'
              }
              onAddInboxItem={handleAddInboxItem}
              onDeleteInboxItem={(id) =>
                setState((prev) => ({
                  ...prev,
                  inboxItems: prev.inboxItems.filter((i) => i.id !== id),
                }))
              }
              onAnalyzeWithGemini={handleAnalyzeInboxItem}
              onManualRouteToTask={(item) => {
                handleAddFlexibleGoals([
                  {
                    title: item.rawText.slice(0, 65),
                    durationMinutes: 30,
                    priority: 'high',
                    category: 'work',
                    preferredWindow: 'any',
                    notes: `From ${item.sourceApp}: ${item.rawText}`,
                    checklist: [],
                    completed: false,
                  },
                ]);
                setState((prev) => ({
                  ...prev,
                  inboxItems: prev.inboxItems.map((i) =>
                    i.id === item.id ? { ...i, status: 'routed-task' } : i
                  ),
                }));
                showToast('Slotted inbox capture straight into Timetable with automatic alarm.');
              }}
              onManualRouteToNote={(item) => {
                setState((prev) => ({
                  ...prev,
                  inboxItems: prev.inboxItems.map((i) =>
                    i.id === item.id ? { ...i, status: 'routed-note' } : i
                  ),
                  summaryNotes: [
                    {
                      id: `note-${Date.now()}`,
                      title: `${item.sourceApp} Capture`,
                      sourceApp: item.sourceApp,
                      summary: item.rawText,
                      paretoPoints: [],
                      createdAt: `Today · ${formatMinutesTo12h(regionalClock.minutesOfDay)} ${regionalClock.tzAbbr}`,
                    },
                    ...prev.summaryNotes,
                  ],
                }));
                showToast('Saved capture into 80/20 Summary Notes archive.');
              }}
              onSimulateNativeNotification={() => {
                window.FocusFlowNativeBridge?.receiveNotificationEvent({
                  packageName: 'com.whatsapp',
                  appLabel: 'WhatsApp',
                  title: 'Clinical Study Partner',
                  body: 'Send me the 3-step pharmacokinetic half-life checklist before Asr.',
                  postedAtIso: new Date().toISOString(),
                });
              }}
              onToggleBlockedApp={(appName) => {
                setState((prev) => {
                  const curr = prev.focusPrefs.blockedApps ?? ['TikTok', 'Instagram', 'YouTube Shorts'];
                  const next = curr.includes(appName)
                    ? curr.filter((a) => a !== appName)
                    : [...curr, appName];
                  return {
                    ...prev,
                    focusPrefs: { ...prev.focusPrefs, blockedApps: next },
                  };
                });
              }}
              onToggleWearOs={(enabled) =>
                setState((prev) => ({
                  ...prev,
                  focusPrefs: { ...prev.focusPrefs, wearOsHaptics: enabled },
                }))
              }
              onDeconstructDocument={handleDeconstructDocument}
              onPollWebhookInbox={handlePollWebhookInbox}
            />
          )}

          {activeTab === 'learning' && (
            <LearningHubView
              customModules={state.customModules}
              quranRepetitionCounts={state.quranRepetitionCounts}
              hardwareChecklistDone={state.hardwareChecklistDone}
              languageEntries={activeLanguageEntries}
              onIncrementQuranRep={(key) =>
                setState((prev) => ({
                  ...prev,
                  quranRepetitionCounts: {
                    ...prev.quranRepetitionCounts,
                    [key]: (prev.quranRepetitionCounts[key] ?? 0) + 1,
                  },
                }))
              }
              onResetQuranRep={(key) =>
                setState((prev) => ({
                  ...prev,
                  quranRepetitionCounts: { ...prev.quranRepetitionCounts, [key]: 0 },
                }))
              }
              onToggleHardwareChecklist={(id) =>
                setState((prev) => ({
                  ...prev,
                  hardwareChecklistDone: {
                    ...prev.hardwareChecklistDone,
                    [id]: !prev.hardwareChecklistDone[id],
                  },
                }))
              }
              onPushBlocksToTimetable={handleAddFlexibleGoals}
              onAddFlashcardsToQueue={handleAddFlashcards}
              onGenerateCustomCurriculum={handleGenerateCustomCurriculum}
              onRunSandbox={(mode, inputA, inputB) =>
                postJson('/api/ai/sandbox', { mode, inputA, inputB })
              }
              onSimplifyConcept={(concept, level) =>
                postJson('/api/ai/simplify-concept', { concept, level })
              }
              onAddLanguageEntry={(entry) =>
                setState((prev) => ({
                  ...prev,
                  languageEntries: [
                    { ...entry, id: `lng-${Date.now()}` },
                    ...(prev.languageEntries ?? STARTER_LANGUAGE_ENTRIES),
                  ],
                }))
              }
              onCrossAnalogy={(hardConcept, masteredDomain) =>
                postJson('/api/ai/cross-analogy', { hardConcept, masteredDomain })
              }
              onNegotiationTurn={(scenario, history, userMessage) =>
                postJson('/api/ai/negotiation-turn', { scenario, history, userMessage })
              }
              onFetchResearchRadar={(niche) =>
                postJson('/api/ai/research-radar', { niche })
              }
            />
          )}

          {activeTab === 'recall' && (
            <RecallLabView
              flashcards={state.flashcards}
              mistakes={activeMistakeLog}
              clozeCards={activeClozeCards}
              onReviewCard={handleReviewCard}
              onAddFlashcard={(card) => {
                handleAddFlashcards([card]);
                showToast('Added recall card to today’s SM-2 review queue.');
              }}
              onImportFlashcards={(cards) => {
                handleAddFlashcards(cards);
                showToast(`Imported ${cards.length} flashcards into SM-2 spaced repetition queue.`);
              }}
              onAddMistake={(entry) => {
                setState((prev) => ({
                  ...prev,
                  mistakeLog: [
                    {
                      ...entry,
                      id: `mst-${Date.now()}`,
                      loggedAt: `Today · ${formatMinutesTo12h(regionalClock.minutesOfDay)}`,
                      resolved: false,
                    },
                    ...(prev.mistakeLog ?? STARTER_MISTAKE_LOG),
                  ],
                }));
                showToast('Logged mistake into high-yield Mistake Notebook.');
              }}
              onToggleMistakeResolved={(id) =>
                setState((prev) => ({
                  ...prev,
                  mistakeLog: (prev.mistakeLog ?? STARTER_MISTAKE_LOG).map((m) =>
                    m.id === id ? { ...m, resolved: !m.resolved } : m
                  ),
                }))
              }
              onAddClozeCard={(card) => {
                setState((prev) => ({
                  ...prev,
                  clozeCards: [
                    { ...card, id: `clz-${Date.now()}` },
                    ...(prev.clozeCards ?? STARTER_CLOZE_CARDS),
                  ],
                }));
                showToast('Added Formula Cloze Occlusion card.');
              }}
              onSlotExamBlocks={(goals) => {
                handleAddFlexibleGoals(goals);
                showToast(`Auto-slotted ${goals.length} Exam Reverse-Plan block(s) into Timetable.`);
              }}
              onEvaluateFeynman={(topic, explanation) =>
                postJson('/api/ai/evaluate-feynman', { topic, explanation })
              }
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsCoWorkView
              state={{
                ...state,
                salahHabits: activeSalahHabits,
              }}
              regionalLabel={`${state.prayerSettings.cityName}${
                state.prayerSettings.countryName ? `, ${state.prayerSettings.countryName}` : ''
              } (${regionalClock.tzAbbr})`}
              onUpdateSleepHours={(hours) =>
                setState((prev) => ({
                  ...prev,
                  focusPrefs: { ...prev.focusPrefs, sleepHoursLastNight: hours },
                }))
              }
              onApplyRecommendedPreset={(preset) => {
                setState((prev) => ({
                  ...prev,
                  focusPrefs: { ...prev.focusPrefs, ultradianPreset: preset },
                }));
                showToast(`Switched Ultradian focus cadence to ${preset}.`);
              }}
              onToggleHabit={(habitId) =>
                setState((prev) => ({
                  ...prev,
                  salahHabits: (prev.salahHabits ?? DEFAULT_SALAH_HABITS).map((h) =>
                    h.id === habitId
                      ? {
                          ...h,
                          doneToday: !h.doneToday,
                          streakDays: !h.doneToday ? h.streakDays + 1 : Math.max(0, h.streakDays - 1),
                        }
                      : h
                  ),
                }))
              }
              onAddHabit={(title: string, anchorPrayer: PrayerName) => {
                setState((prev) => ({
                  ...prev,
                  salahHabits: [
                    ...(prev.salahHabits ?? DEFAULT_SALAH_HABITS),
                    {
                      id: `hab-${Date.now()}`,
                      title,
                      anchorPrayer,
                      streakDays: 1,
                      doneToday: false,
                    },
                  ],
                }));
                showToast(`Anchored "${title}" to ${anchorPrayer}.`);
              }}
              onUseStreakShield={() => {
                setState((prev) => {
                  const shields = prev.focusPrefs.streakRecoveryShields ?? 2;
                  if (shields <= 0) return prev;
                  return {
                    ...prev,
                    focusPrefs: {
                      ...prev.focusPrefs,
                      streakRecoveryShields: shields - 1,
                    },
                  };
                });
                showToast('Activated Streak Recovery Shield — your study & habit streak is protected.');
              }}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              scheduledBlocks={schedule.blocks}
              todayIso={regionalClock.isoDate || toIsoDate(now)}
              onUpdatePrayerSettings={(next) =>
                setState((prev) => ({ ...prev, prayerSettings: next }))
              }
              onUpdateFocusPrefs={(next) =>
                setState((prev) => ({ ...prev, focusPrefs: next }))
              }
              onImportState={(imported) => setState(imported)}
              onImportCalendarEvents={(events) => {
                setState((prev) => ({
                  ...prev,
                  fixedCommitments: [
                    ...prev.fixedCommitments,
                    ...events.map((ev, idx) => ({ ...ev, id: `ics-${Date.now()}-${idx}` })),
                  ],
                }));
                showToast(`Imported ${events.length} .ics calendar event(s) into Timetable.`);
              }}
              onResetDemoData={() => setState(createInitialSeedState())}
            />
          )}
        </main>
      </div>

      {/* SMART ALARM MODAL */}
      {activeAlarm && (
        <SmartAlarmModal
          alarm={activeAlarm}
          block={alarmTargetBlock}
          onStartFocus={() => {
            setFocusLockBlock(alarmTargetBlock);
            setActiveAlarm(null);
          }}
          onSnooze5m={() => {
            showToast(`Snoozed "${activeAlarm.title}" for 5 minutes.`);
            setActiveAlarm(null);
          }}
          onNeed15m={() => {
            if (alarmTargetBlock && alarmTargetBlock.type === 'flexible') {
              handleNeed15mGoal(alarmTargetBlock.sourceId);
            } else {
              const firstFlex = schedule.blocks.find((b) => b.type === 'flexible' && !b.completed);
              if (firstFlex) handleNeed15mGoal(firstFlex.sourceId);
            }
            setActiveAlarm(null);
          }}
          onMarkComplete={() => {
            if (alarmTargetBlock && alarmTargetBlock.type === 'flexible') {
              handleToggleGoalCompleted(alarmTargetBlock.sourceId);
              showToast(`Marked "${alarmTargetBlock.title}" complete.`);
            }
            setActiveAlarm(null);
          }}
          onDismiss={() => setActiveAlarm(null)}
        />
      )}

      {/* FULL-SCREEN DEEP FOCUS LOCK OVERLAY */}
      {focusLockBlock !== undefined && (
        <FocusLockOverlay
          block={focusLockBlock}
          startWithIgnition={focusStartIgnition}
          focusPrefs={state.focusPrefs}
          parkingLot={state.parkingLot}
          activeSoundscape={activeSoundscape}
          onChangeSoundscape={handleChangeSoundscape}
          onChangeUltradian={(preset: UltradianPreset) =>
            setState((prev) => ({
              ...prev,
              focusPrefs: { ...prev.focusPrefs, ultradianPreset: preset },
            }))
          }
          onAddParkingThought={(text, blockTitle) => handleAddParkingThought(text, blockTitle)}
          onToggleChecklistItem={handleToggleChecklistItem}
          onFinishSession={(minutesCompleted, launchRecall) => {
            setState((prev) => ({
              ...prev,
              focusPrefs: {
                ...prev.focusPrefs,
                totalFocusedMinutesToday: prev.focusPrefs.totalFocusedMinutesToday + minutesCompleted,
                lastFocusSessionIso: regionalClock.isoDate || toIsoDate(now),
              },
            }));
            if (focusLockBlock && focusLockBlock.type === 'flexible') {
              handleToggleGoalCompleted(focusLockBlock.sourceId);
            }
            setFocusLockBlock(undefined);
            if (launchRecall) {
              setActiveTab('recall');
            }
            showToast(`Logged ${minutesCompleted} minutes of unbroken deep focus.`);
          }}
          onExitEarly={(reason) => {
            handleAddParkingThought(`Early exit log: ${reason}`, focusLockBlock?.title ?? 'Deep Focus');
            setFocusLockBlock(undefined);
            showToast('Exited Focus Lock early — reason logged in Parking Lot for reflection.');
          }}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}

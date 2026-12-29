import React, { useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  Check,
  Cpu,
  FlaskConical,
  Landmark,
  Lightbulb,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Users,
  Volume2,
  Wrench,
} from 'lucide-react';
import type {
  CustomLearningModule,
  Flashcard,
  FlexibleGoal,
  LanguageMineEntry,
  LearningTrackId,
} from '../types';
import {
  HARDWARE_PINOUT_CHECKLIST,
  HARDWARE_TROUBLESHOOT_TREE,
  LEADERSHIP_SCENARIOS,
  PHARMACY_DRUG_MATRIX,
  PHARMACY_VIGNETTES,
  QURAN_AYAHS,
  TRIZ_MATRIX,
  WIFI_CSI_BOM,
  WIFI_CSI_GLOSSARY,
} from '../data/learningTracks';
import { playToneSequence } from '../utils/audio';
import {
  ConceptSimplifierCard,
  type SimplifiedConceptResult,
} from './ConceptSimplifierCard';
import { ProLabsPanel } from './ProLabsPanel';

interface LearningHubViewProps {
  customModules: CustomLearningModule[];
  quranRepetitionCounts: Record<string, number>;
  hardwareChecklistDone: Record<string, boolean>;
  onIncrementQuranRep: (ayahKey: string) => void;
  onResetQuranRep: (ayahKey: string) => void;
  onToggleHardwareChecklist: (id: string) => void;
  onPushBlocksToTimetable: (goals: Omit<FlexibleGoal, 'id'>[]) => void;
  onAddFlashcardsToQueue: (
    cards: Omit<Flashcard, 'id' | 'repetitions' | 'intervalDays' | 'easeFactor' | 'dueDateIso'>[]
  ) => void;
  onGenerateCustomCurriculum: (topic: string, blockMinutes: number) => Promise<CustomLearningModule>;
  onRunSandbox: (mode: 'combinator' | 'negotiation', inputA: string, inputB: string) => Promise<{
    title: string;
    synthesis: string;
    keySteps: string[];
    riskOrCountermove: string;
  }>;
  onSimplifyConcept: (
    concept: string,
    level: 'simple' | 'practitioner' | 'exam'
  ) => Promise<SimplifiedConceptResult>;
  languageEntries: LanguageMineEntry[];
  onAddLanguageEntry: (entry: Omit<LanguageMineEntry, 'id'>) => void;
  onCrossAnalogy: (hardConcept: string, masteredDomain: string) => Promise<{
    headline: string;
    bridgeAnalogy: string;
    componentMapping: Array<{ newConceptPart: string; familiarEquivalent: string }>;
    whereAnalogyBreaks: string;
  }>;
  onNegotiationTurn: (
    scenario: string,
    history: Array<{ role: string; text: string }>,
    userMessage: string
  ) => Promise<{
    counterpartyReply: string;
    leverageScore: number;
    tacticalFeedback: string;
    suggestedNextQuestion: string;
  }>;
  onFetchResearchRadar: (niche: string) => Promise<{
    papers: Array<{
      sourceIndex: string;
      title: string;
      keyFinding: string;
      practicalImpact: string;
      recallQuestion: string;
      recallAnswer: string;
    }>;
  }>;
}

const TRACK_TABS: Array<{ id: LearningTrackId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'quran', label: 'Qur’an & Islamic', icon: BookOpen },
  { id: 'pharmacy', label: 'Pharmacy & Clinical', icon: FlaskConical },
  { id: 'hardware', label: 'Hardware & WiFi CSI', icon: Cpu },
  { id: 'innovation', label: 'Innovation & TRIZ', icon: Lightbulb },
  { id: 'finance', label: 'Finance & Strategy', icon: TrendingUp },
  { id: 'leadership', label: 'Leadership', icon: Users },
  { id: 'custom', label: 'Learn Anything AI', icon: Sparkles },
];

const MOA_PATHWAYS = [
  {
    id: 'beta1',
    name: 'β1-Adrenergic Blockade (Bisoprolol)',
    steps: [
      'Drug binds cardiac β1 GPCR competitively',
      'Gsα subunit activation suppressed -> Adenylyl cyclase ↓',
      'Intracellular cAMP & PKA phosphorylation ↓',
      'L-type Ca²⁺ influx ↓ -> SA node slope & AV conduction slow',
      'Juxtaglomerular renin release ↓ -> Lower afterload & O₂ demand',
    ],
  },
  {
    id: 'sglt2',
    name: 'SGLT2 Cardiorenal Feedback (Empagliflozin)',
    steps: [
      'Blocks SGLT2 cotransporter in proximal convoluted tubule (S1/S2)',
      'Increases urinary glucose & Na⁺ delivery to macula densa',
      'Restores tubuloglomerular feedback -> Adenosine constricts afferent arteriole',
      'Intraglomerular hyperfiltration pressure normalizes',
      'Slows CKD eGFR slope & reduces HF hospitalization',
    ],
  },
  {
    id: 'fxa',
    name: 'Direct Factor Xa Inhibition (Apixaban)',
    steps: [
      'Reversibly binds active site of free & prothrombinase-bound Factor Xa',
      'Halts conversion of Prothrombin (II) -> Thrombin (IIa)',
      'Prevents fibrinogen-to-fibrin cross-linked thrombus propagation',
      'Predictable PK without routine INR monitoring',
    ],
  },
];

export const LearningHubView: React.FC<LearningHubViewProps> = ({
  customModules,
  quranRepetitionCounts,
  hardwareChecklistDone,
  onIncrementQuranRep,
  onResetQuranRep,
  onToggleHardwareChecklist,
  onPushBlocksToTimetable,
  onAddFlashcardsToQueue,
  onGenerateCustomCurriculum,
  onRunSandbox,
  onSimplifyConcept,
  languageEntries,
  onAddLanguageEntry,
  onCrossAnalogy,
  onNegotiationTurn,
  onFetchResearchRadar,
}) => {
  const [activeTrack, setActiveTrack] = useState<LearningTrackId>('quran');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Track 1: Qur'an state
  const [selectedAyahIdx, setSelectedAyahIdx] = useState(0);
  const [selectedTajweedIdx, setSelectedTajweedIdx] = useState(0);

  // Track 2: Pharmacy state
  const [moaId, setMoaId] = useState('beta1');
  const [pkVd, setPkVd] = useState(42); // Liters
  const [pkCl, setPkCl] = useState(3.5); // L/hr
  const [pkCss, setPkCss] = useState(12); // mg/L
  const [vignetteAnswers, setVignetteAnswers] = useState<Record<string, string>>({});

  // Track 3: Hardware state
  const [troubleKey, setTroubleKey] = useState<string>('no-csi');
  const [hwTab, setHwTab] = useState<'csi-blueprint' | 'glossary' | 'checklist'>('csi-blueprint');

  // Track 4: Innovation state
  const [trizIdx, setTrizIdx] = useState(0);
  const [comboA, setComboA] = useState('Sub-$20 ESP32 WiFi CSI Radio Sensing');
  const [comboB, setComboB] = useState('Elderly Fall Detection for Home Clinical Pharmacy Care');
  const [comboResult, setComboResult] = useState<{
    title: string;
    synthesis: string;
    keySteps: string[];
    riskOrCountermove: string;
  } | null>(null);
  const [comboLoading, setComboLoading] = useState(false);
  const [comboError, setComboError] = useState<string | null>(null);

  // Track 5: Finance interactive calculator
  const [arpu, setArpu] = useState(79);
  const [grossMarginPct, setGrossMarginPct] = useState(82);
  const [monthlyChurnPct, setMonthlyChurnPct] = useState(2.5);
  const [cac, setCac] = useState(420);
  const [ownerEarnings, setOwnerEarnings] = useState(250000);
  const [discountRatePct, setDiscountRatePct] = useState(10);

  // Track 6: Leadership negotiation state
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [negDraft, setNegDraft] = useState('');
  const [negFeedback, setNegFeedback] = useState<{
    title: string;
    synthesis: string;
    keySteps: string[];
    riskOrCountermove: string;
  } | null>(null);
  const [negLoading, setNegLoading] = useState(false);
  const [negError, setNegError] = useState<string | null>(null);

  // Track 7: Custom Learn Anything Generator
  const [customTopic, setCustomTopic] = useState('');
  const [customBlockMin, setCustomBlockMin] = useState(35);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const ayah = QURAN_AYAHS[selectedAyahIdx];
  const ayahReps = quranRepetitionCounts[ayah.key] ?? 0;

  // Pharmacy PK calculations
  const halfLifeHours = pkCl > 0 ? (0.693 * pkVd) / pkCl : 0;
  const loadingDoseMg = pkVd * pkCss;
  const maintDosePerHourMg = pkCl * pkCss;

  // Finance calculations
  const grossMonthlyProfit = arpu * (grossMarginPct / 100);
  const ltv = monthlyChurnPct > 0 ? grossMonthlyProfit / (monthlyChurnPct / 100) : 0;
  const ltvCacRatio = cac > 0 ? ltv / cac : 0;
  const paybackMonths = grossMonthlyProfit > 0 ? cac / grossMonthlyProfit : 0;
  const conservativeIntrinsic = discountRatePct > 0 ? ownerEarnings / (discountRatePct / 100) : 0;
  const marginOfSafetyPrice = conservativeIntrinsic * 0.7;

  // WiFi CSI BOM total
  const bomTotalUsd = WIFI_CSI_BOM.reduce((sum, row) => sum + row.qty * row.unitCostUsd, 0);

  const notify = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => setStatusBanner(null), 5000);
  };

  const handleSchedulePostFajrHifz = () => {
    onPushBlocksToTimetable([
      {
        title: `Post-Fajr Hifz: ${ayah.surah} (${ayah.key})`,
        durationMinutes: 30,
        priority: 'critical',
        category: 'quran',
        preferredWindow: 'post-fajr',
        notes: 'Anchored immediately after Fajr post-prayer buffer. 10x Ayah audio-loop + root words.',
        checklist: [
          { id: `hifz-1-${Date.now()}`, text: `Recite ${ayah.key} 10x with Tajweed focus`, done: false },
          { id: `hifz-2-${Date.now()}`, text: 'Review Ibn Kathir Classical Tafsir notes', done: false },
        ],
        completed: false,
        linkedTrackId: 'quran',
      },
    ]);
    notify(`Scheduled "${ayah.surah} (${ayah.key})" into your Post-Fajr slot with automatic alarms.`);
  };

  const handleGenerateCurriculum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTopic.trim()) {
      setGenError('Enter any book title, discipline, or skill (e.g., "Designing Data-Intensive Applications").');
      return;
    }
    setGenLoading(true);
    setGenError(null);
    try {
      const mod = await onGenerateCustomCurriculum(customTopic.trim(), customBlockMin);
      setCustomTopic('');
      notify(`Generated Classical + Modern curriculum for "${mod.title}" (${mod.studyBlocks.length} study blocks).`);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate curriculum.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleCombinator = async (e: React.FormEvent) => {
    e.preventDefault();
    setComboLoading(true);
    setComboError(null);
    try {
      const res = await onRunSandbox('combinator', comboA, comboB);
      setComboResult(res);
    } catch (err) {
      setComboError(err instanceof Error ? err.message : 'Unable to run Idea Combinator.');
    } finally {
      setComboLoading(false);
    }
  };

  const handleNegotiationCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (negDraft.trim().length < 15) {
      setNegError('Draft at least 2 sentences for tactical coaching.');
      return;
    }
    setNegLoading(true);
    setNegError(null);
    try {
      const scenario = LEADERSHIP_SCENARIOS[scenarioIdx];
      const res = await onRunSandbox('negotiation', `${scenario.title}: ${scenario.context}`, negDraft.trim());
      setNegFeedback(res);
    } catch (err) {
      setNegError(err instanceof Error ? err.message : 'Unable to evaluate negotiation response.');
    } finally {
      setNegLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="border-b border-[#1E2636] pb-5">
        <h1 className="text-2xl font-semibold text-[#F8FAFC]">
          Innovative Learning Hub — Dual-Track Mastery
        </h1>
        <p className="mt-1 text-sm text-[#8C9BB5]">
          Every discipline pairs Classical / Standard Foundations side-by-side with Modern Developments & Frontiers, 80/20 Pareto deconstruction, and one-click timetable slotting.
        </p>

        {/* 7-Track Segmented Selector */}
        <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-[#232B3D] bg-[#121722] p-1.5">
          {TRACK_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTrack === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTrack(t.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E5A93C] text-[#0B0E14] font-semibold'
                    : 'text-[#9AA8C1] hover:bg-[#1A2233] hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusBanner && (
        <div className="rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-3 text-xs font-medium text-[#86EFAC]">
          {statusBanner}
        </div>
      )}

      {/* Learn With Ease — 60-Second Concept Simplifier & Audio Study */}
      <ConceptSimplifierCard
        activeTrack={activeTrack}
        onSimplifyConcept={onSimplifyConcept}
        onSaveFlashcard={(card) => {
          onAddFlashcardsToQueue([card]);
          notify(`Saved "${card.topic}" flashcard straight into today’s SM-2 queue.`);
        }}
      />

      {/* TRACK 1: QUR'AN & ISLAMIC SCIENCES */}
      {activeTrack === 'quran' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2636] pb-4">
              <div>
                <p className="text-xs text-[#8C9BB5]">
                  Track 01 · Hifz & Revision Scheduler Anchored to Fajr & Post-Salah Windows
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                  {ayah.surah} · Ayah-by-Ayah Chunking & Tajweed Engine
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] p-1">
                  {QURAN_AYAHS.map((item, idx) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setSelectedAyahIdx(idx);
                        setSelectedTajweedIdx(0);
                      }}
                      className={`rounded-md px-2.5 py-1 text-xs font-mono-tabular transition-colors ${
                        selectedAyahIdx === idx
                          ? 'bg-[#232B3D] text-[#F8FAFC]'
                          : 'text-[#8C9BB5] hover:text-[#E6ECF5]'
                      }`}
                    >
                      {item.key}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleSchedulePostFajrHifz}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3.5 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854] whitespace-nowrap"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Anchor to Post-Fajr Slot
                </button>
              </div>
            </div>

            {/* Ayah Arabic Display & Audio-Loop Repetition Counter */}
            <div className="mt-6 rounded-xl border border-[#1E2636] bg-[#0B0E14] p-6">
              <p className="font-arabic text-right text-3xl leading-[2.1] text-[#F8FAFC] sm:text-4xl">
                {ayah.arabic}
              </p>
              <p className="mt-4 text-sm italic text-[#E5A93C]">{ayah.transliteration}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#CBD5E1]">{ayah.translation}</p>

              {/* Audio-Loop Repetition Tracker */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#1A2130] pt-4">
                <div>
                  <p className="text-xs text-[#8C9BB5]">Hifz Audio-Loop Repetition Counter</p>
                  <p className="font-mono-tabular mt-0.5 text-lg font-semibold text-[#F8FAFC]">
                    {ayahReps} / {ayah.targetReps} repetitions
                    {ayahReps >= ayah.targetReps ? ' · Target Mastered' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playToneSequence('tick');
                      onIncrementQuranRep(ayah.key);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Log +1 Recitation Loop
                  </button>
                  <button
                    type="button"
                    onClick={() => playToneSequence('chime')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D]"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Pace Chime
                  </button>
                  <button
                    type="button"
                    onClick={() => onResetQuranRep(ayah.key)}
                    aria-label="Reset repetition count"
                    className="rounded-lg border border-[#232B3D] p-2 text-[#8C9BB5] hover:text-[#F8FAFC]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tajweed Highlights + Root-Word Vocabulary */}
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Tajweed Rule Breakdown</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ayah.tajweedRules.map((tr, idx) => (
                    <button
                      key={tr.phrase}
                      type="button"
                      onClick={() => setSelectedTajweedIdx(idx)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selectedTajweedIdx === idx
                          ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#F5CB74]'
                          : 'border-[#232B3D] bg-[#0B0E14] text-[#CBD5E1] hover:border-[#33405B]'
                      }`}
                    >
                      <span className="font-arabic text-base">{tr.phrase}</span> · {tr.rule}
                    </button>
                  ))}
                </div>
                {ayah.tajweedRules[selectedTajweedIdx] && (
                  <p className="mt-3 text-sm leading-relaxed text-[#B6C2D9]">
                    <span className="font-semibold text-[#F8FAFC]">
                      {ayah.tajweedRules[selectedTajweedIdx].rule}:{' '}
                    </span>
                    {ayah.tajweedRules[selectedTajweedIdx].explanation}
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Trilateral Root Vocabulary</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1E2636] text-[#8C9BB5]">
                        <th className="py-2 pr-3 font-medium">Word</th>
                        <th className="py-2 pr-3 font-medium">Root</th>
                        <th className="py-2 font-medium">Core Meaning</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A2130]">
                      {ayah.rootWords.map((rw) => (
                        <tr key={rw.word}>
                          <td className="font-arabic py-2 pr-3 text-base text-[#F8FAFC]">{rw.word}</td>
                          <td className="font-arabic py-2 pr-3 text-sm text-[#E5A93C]">{rw.root}</td>
                          <td className="py-2 text-[#CBD5E1]">{rw.meaning}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Dual-Track Synthesis: Classical Tafsir vs Contemporary Reflection */}
            <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#1E2636] pt-6 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-[#E5A93C]">
                  (A) Classical Foundation — Tafsir Ibn Kathir
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{ayah.classicalTafsir}</p>
              </div>
              <div className="md:border-l md:border-[#1E2636] md:pl-6">
                <p className="text-xs font-semibold text-[#38BDF8]">
                  (B) Contemporary Thematic Reflection
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{ayah.modernReflection}</p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TRACK 2: PHARMACY & CLINICAL SCIENCES */}
      {activeTrack === 'pharmacy' && (
        <div className="space-y-6">
          {/* Interactive Mechanism-of-Action Pathway Visualizer */}
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2636] pb-4">
              <div>
                <p className="text-xs text-[#8C9BB5]">Track 02 · Goodman & Gilman / Katzung / BNF Reference</p>
                <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                  Mechanism-of-Action (MoA) Signaling Visualizer
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOA_PATHWAYS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setMoaId(p.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      moaId === p.id
                        ? 'bg-[#232B3D] text-[#F8FAFC]'
                        : 'border border-[#1E2636] text-[#8C9BB5] hover:text-[#E6ECF5]'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const activeMoa = MOA_PATHWAYS.find((p) => p.id === moaId) ?? MOA_PATHWAYS[0];
              return (
                <ol className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-5">
                  {activeMoa.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5"
                    >
                      <p className="font-mono-tabular text-xs font-semibold text-[#38BDF8]">
                        Step 0{idx + 1}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#E6ECF5]">{step}</p>
                    </li>
                  ))}
                </ol>
              );
            })()}
          </section>

          {/* Drug-Class Comparison Matrix */}
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Drug-Class Comparison Matrix (Classical vs. Modern Pharmacotherapy)
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E2636] text-[#8C9BB5]">
                    <th className="py-2.5 pr-4 font-medium">Class & Prototype</th>
                    <th className="py-2.5 pr-4 font-medium">Mechanism of Action</th>
                    <th className="py-2.5 pr-4 font-medium">PK & Clearance</th>
                    <th className="py-2.5 pr-4 font-medium">Key Adverse Effects</th>
                    <th className="py-2.5 font-medium">Modern Frontier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2130]">
                  {PHARMACY_DRUG_MATRIX.map((row) => (
                    <tr key={row.drugClass} className="align-top">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-[#F8FAFC]">{row.drugClass}</p>
                        <p className="mt-0.5 text-[#E5A93C]">{row.prototype}</p>
                        <p className="mt-1 text-[11px] text-[#64748B]">{row.classicalRef}</p>
                      </td>
                      <td className="py-3.5 pr-4 leading-relaxed text-[#CBD5E1]">{row.mechanism}</td>
                      <td className="py-3.5 pr-4 leading-relaxed text-[#B6C2D9]">{row.pkProfile}</td>
                      <td className="py-3.5 pr-4 leading-relaxed text-[#FCA5A5]">{row.keyAdverseEffects}</td>
                      <td className="py-3.5 leading-relaxed text-[#BAE6FD]">{row.modernFrontier}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Pharmacokinetics Drill + Clinical Vignettes */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-5">
              <h2 className="text-base font-semibold text-[#F8FAFC]">Pharmacokinetics Live Calculator</h2>
              <p className="mt-1 text-xs text-[#8C9BB5]">
                First-order linear PK: t½ = (0.693 × Vd) / CL · Steady state reached in ~4–5 half-lives.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor="pk-vd" className="block text-xs text-[#CBD5E1]">
                    Volume of Distribution Vd (L)
                  </label>
                  <input
                    id="pk-vd"
                    type="number"
                    min={1}
                    max={1000}
                    step={1}
                    value={pkVd}
                    onChange={(e) => setPkVd(Math.max(1, Number(e.target.value) || 1))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="pk-cl" className="block text-xs text-[#CBD5E1]">
                    Systemic Clearance CL (L/hr)
                  </label>
                  <input
                    id="pk-cl"
                    type="number"
                    min={0.1}
                    max={200}
                    step={0.1}
                    value={pkCl}
                    onChange={(e) => setPkCl(Math.max(0.1, Number(e.target.value) || 0.1))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="pk-css" className="block text-xs text-[#CBD5E1]">
                    Target Plasma Concentration Css (mg/L)
                  </label>
                  <input
                    id="pk-css"
                    type="number"
                    min={0.5}
                    max={200}
                    step={0.5}
                    value={pkCss}
                    onChange={(e) => setPkCss(Math.max(0.5, Number(e.target.value) || 0.5))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#1E2636] pt-4">
                <div>
                  <p className="text-[11px] text-[#8C9BB5]">Half-Life (t½)</p>
                  <p className="font-mono-tabular mt-1 text-lg font-semibold text-[#E5A93C]">
                    {halfLifeHours.toFixed(1)}h
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#8C9BB5]">Loading Dose</p>
                  <p className="font-mono-tabular mt-1 text-lg font-semibold text-[#38BDF8]">
                    {loadingDoseMg.toFixed(0)} mg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#8C9BB5]">Maint. Rate</p>
                  <p className="font-mono-tabular mt-1 text-lg font-semibold text-[#22C55E]">
                    {maintDosePerHourMg.toFixed(1)} mg/h
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-7">
              <h2 className="text-base font-semibold text-[#F8FAFC]">Clinical Case Vignettes</h2>
              <div className="mt-4 space-y-5">
                {PHARMACY_VIGNETTES.map((vig) => {
                  const chosen = vignetteAnswers[vig.id];
                  return (
                    <div key={vig.id} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                      <h3 className="text-sm font-semibold text-[#F8FAFC]">{vig.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#B6C2D9]">{vig.caseSummary}</p>
                      <p className="mt-2 text-xs font-medium text-[#E5A93C]">{vig.question}</p>
                      <div className="mt-3 space-y-2">
                        {vig.options.map((opt) => {
                          const isSelected = chosen === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setVignetteAnswers((prev) => ({ ...prev, [vig.id]: opt.id }))}
                              className={`block w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                                isSelected
                                  ? opt.isCorrect
                                    ? 'border-[#22C55E]/60 bg-[#22C55E]/15 text-[#86EFAC]'
                                    : 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#FCA5A5]'
                                  : 'border-[#232B3D] bg-[#121722] text-[#DCE4F2] hover:border-[#33405B]'
                              }`}
                            >
                              <span className="font-semibold">{opt.label}</span>
                              {isSelected && <p className="mt-1 text-[11px] opacity-90">{opt.rationale}</p>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TRACK 3: COMPUTER HARDWARE & EMBEDDED SYSTEMS (WITH COMPLETE WIFI CSI MOTION TRACKING GUIDE) */}
      {activeTrack === 'hardware' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E2636] pb-4">
              <div>
                <p className="text-xs text-[#8C9BB5]">
                  Track 03 · Digital Logic, Microcontrollers, RF/Wireless, PCB Datasheets & Edge-AI / RISC-V
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                  WiFi CSI Motion Tracking — Complete Hardware, Software & Cost Blueprint
                </h2>
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] p-1">
                {[
                  { id: 'csi-blueprint', label: 'Hardware BOM & Software' },
                  { id: 'glossary', label: 'Simple Terms Glossary' },
                  { id: 'checklist', label: 'Pinout & Troubleshoot' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setHwTab(t.id as typeof hwTab)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                      hwTab === t.id ? 'bg-[#232B3D] text-[#F8FAFC]' : 'text-[#8C9BB5] hover:text-[#E6ECF5]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {hwTab === 'csi-blueprint' && (
              <div className="mt-6 space-y-6">
                {/* Dual-Track Synthesis */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-[#E5A93C]">
                      (A) Classical First Principles — RF Wave Propagation & OFDM
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                      Standard 2.4 GHz WiFi wavelengths (~12.5 cm) reflect off human tissue (which is ~65% water). Because 802.11n/ax splits a 20 MHz channel into 52+ orthogonal subcarriers, even a 1 cm chest expansion shifts each subcarrier’s multipath interference amplitude and phase uniquely.
                    </p>
                  </div>
                  <div className="md:border-l md:border-[#1E2636] md:pl-6">
                    <p className="text-xs font-semibold text-[#38BDF8]">
                      (B) Modern Frontier — ESP32-S3 / RISC-V Edge-AI CSI Sensing
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                      Instead of expensive $800 Intel 5300 research NICs, two $10 ESP32-S3 or RISC-V ESP32-C6 boards expose raw CSI arrays via Espressif’s <code className="text-[#F8FAFC]">esp-csi</code> SDK—enabling privacy-preserving, camera-free fall detection and presence sensing on-device.
                    </p>
                  </div>
                </div>

                {/* Hardware BOM with Costs */}
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">
                      Hardware Bill of Materials (BOM) & Estimated Cost
                    </h3>
                    <span className="font-mono-tabular text-sm font-semibold text-[#22C55E]">
                      Total Starter Build: ~${bomTotalUsd} USD (or ~$38 using your existing laptop)
                    </span>
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#1E2636] text-[#8C9BB5]">
                          <th className="py-2 pr-4 font-medium">Component</th>
                          <th className="py-2 pr-4 font-medium">Key Spec</th>
                          <th className="py-2 pr-4 font-medium">Role in System</th>
                          <th className="py-2 pr-3 font-medium text-right">Qty</th>
                          <th className="py-2 font-medium text-right">Est. Cost</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1A2130]">
                        {WIFI_CSI_BOM.map((row) => (
                          <tr key={row.component}>
                            <td className="py-2.5 pr-4 font-semibold text-[#F8FAFC]">{row.component}</td>
                            <td className="py-2.5 pr-4 text-[#9AA8C1]">{row.spec}</td>
                            <td className="py-2.5 pr-4 text-[#CBD5E1]">{row.role}</td>
                            <td className="font-mono-tabular py-2.5 pr-3 text-right text-[#E6ECF5]">{row.qty}</td>
                            <td className="font-mono-tabular py-2.5 text-right text-[#E5A93C] whitespace-nowrap">
                              ${row.qty * row.unitCostUsd}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 5-Stage Software Pipeline */}
                <div className="border-t border-[#1E2636] pt-5">
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    End-to-End Software Stack (Firmware → DSP → Motion Classification)
                  </h3>
                  <ol className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-5">
                    {[
                      { stage: '01. Firmware Capture', desc: 'Flash ESP-IDF + esp-csi. Node A broadcasts 100 Hz ESP-NOW frames on fixed Ch 6; Node B streams raw I/Q subcarrier pairs over UART (921600 baud).' },
                      { stage: '02. Amplitude & AGC Norm', desc: 'Convert each complex (I, Q) subcarrier to magnitude √(I²+Q²). Divide packet vector by its L2 norm to cancel Automatic Gain Control jumps.' },
                      { stage: '03. Hampel + Bandpass', desc: 'Remove spike glitches with Hampel median filter, then apply 4th-order Butterworth bandpass (0.2–15 Hz) to isolate human breathing & walking.' },
                      { stage: '04. Feature Extraction', desc: 'Compute 1-second sliding variance & PCA top component across the 52 subcarriers; empty room sits flat, walking spikes variance 8–20×.' },
                      { stage: '05. Classifier & Alert', desc: 'Threshold variance for instant motion alarm, or train a lightweight Random Forest / 1D-CNN (TFLite Micro) to distinguish empty, walking, and falls.' },
                    ].map((s) => (
                      <li key={s.stage} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5">
                        <p className="font-mono-tabular text-xs font-semibold text-[#38BDF8]">{s.stage}</p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{s.desc}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}

            {hwTab === 'glossary' && (
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                {WIFI_CSI_GLOSSARY.map((item) => (
                  <div key={item.term} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                    <h3 className="text-sm font-semibold text-[#E5A93C]">{item.term}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#E6ECF5]">{item.plainEnglish}</p>
                    <p className="font-mono-tabular mt-2 border-t border-[#1A2130] pt-2 text-[11px] text-[#8C9BB5]">
                      Engineering note: {item.technicalNote}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {hwTab === 'checklist' && (
              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Hands-On Circuit, RF & Pinout Verification Checklist
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {HARDWARE_PINOUT_CHECKLIST.map((item) => {
                      const checked = Boolean(hardwareChecklistDone[item.id]);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => onToggleHardwareChecklist(item.id)}
                            className="flex w-full items-start gap-3 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3 text-left text-xs transition-colors hover:border-[#33405B]"
                          >
                            <span
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? 'border-[#22C55E] bg-[#22C55E] text-[#0B0E14]'
                                  : 'border-[#33405B]'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                            <span className={checked ? 'text-[#64748B] line-through' : 'text-[#DCE4F2]'}>
                              {item.label}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="lg:col-span-6">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-[#E5A93C]" />
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">
                      Interactive Hardware Troubleshooting Decision Tree
                    </h3>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(HARDWARE_TROUBLESHOOT_TREE).map(([key, node]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTroubleKey(key)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          troubleKey === key
                            ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#F5CB74]'
                            : 'border-[#232B3D] bg-[#0B0E14] text-[#9AA8C1]'
                        }`}
                      >
                        {node.symptom}
                      </button>
                    ))}
                  </div>
                  {HARDWARE_TROUBLESHOOT_TREE[troubleKey] && (
                    <div className="mt-4 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#FCA5A5]">Likely Root Causes</p>
                        <ul className="mt-1 space-y-1 text-[#CBD5E1]">
                          {HARDWARE_TROUBLESHOOT_TREE[troubleKey].rootCauses.map((rc) => (
                            <li key={rc}>· {rc}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-[#38BDF8]">Diagnostic Measurement</p>
                        <p className="mt-1 text-[#CBD5E1]">{HARDWARE_TROUBLESHOOT_TREE[troubleKey].diagnosticStep}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#86EFAC]">Verified Engineering Fix</p>
                        <p className="mt-1 text-[#CBD5E1]">{HARDWARE_TROUBLESHOOT_TREE[troubleKey].fix}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TRACK 4: INNOVATION & FIRST-PRINCIPLES ENGINEERING */}
      {activeTrack === 'innovation' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-6">
            <p className="text-xs text-[#8C9BB5]">Track 04 · TRIZ Inventive Contradiction Matrix</p>
            <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
              Resolve Engineering Tradeoffs From First Principles
            </h2>

            <div className="mt-4 space-y-2">
              {TRIZ_MATRIX.map((pair, idx) => (
                <button
                  key={pair.improving}
                  type="button"
                  onClick={() => setTrizIdx(idx)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs ${
                    trizIdx === idx
                      ? 'border-[#E5A93C] bg-[#E5A93C]/10 text-[#F5CB74]'
                      : 'border-[#1E2636] bg-[#0B0E14] text-[#CBD5E1] hover:border-[#33405B]'
                  }`}
                >
                  <span>
                    Improve <strong>{pair.improving}</strong> without worsening <strong>{pair.worsening}</strong>
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-3">
              {TRIZ_MATRIX[trizIdx].principles.map((p) => (
                <div key={p.number} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                  <p className="text-xs font-semibold text-[#E5A93C]">
                    TRIZ Principle #{p.number} · {p.name}
                  </p>
                  <p className="mt-1 text-sm text-[#E6ECF5]">{p.explanation}</p>
                  <p className="mt-2 text-xs text-[#38BDF8]">Modern Deep-Tech Example: {p.modernExample}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-6">
            <p className="text-xs text-[#8C9BB5]">Cross-Disciplinary Synthesis Sandbox</p>
            <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">Idea Combinator</h2>
            <p className="mt-1 text-xs text-[#8C9BB5]">
              Fuse two unrelated disciplines or constraints to synthesize a first-principles breakthrough using Gemini.
            </p>

            <form onSubmit={handleCombinator} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="combo-a" className="block text-xs font-medium text-[#CBD5E1]">
                  Domain / Technology A
                </label>
                <input
                  id="combo-a"
                  type="text"
                  value={comboA}
                  onChange={(e) => setComboA(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label htmlFor="combo-b" className="block text-xs font-medium text-[#CBD5E1]">
                  Domain / Constraint B
                </label>
                <input
                  id="combo-b"
                  type="text"
                  value={comboB}
                  onChange={(e) => setComboB(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              {comboError && <p className="text-xs text-[#FCA5A5]">{comboError}</p>}
              <button
                type="submit"
                disabled={comboLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {comboLoading ? 'Synthesizing Concept...' : 'Synthesize Concept with Gemini'}
              </button>
            </form>

            {comboResult && (
              <div className="mt-5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2.5 text-xs">
                <h3 className="text-sm font-semibold text-[#F8FAFC]">{comboResult.title}</h3>
                <p className="leading-relaxed text-[#CBD5E1]">{comboResult.synthesis}</p>
                <ul className="space-y-1 text-[#9AA8C1]">
                  {comboResult.keySteps.map((s, i) => (
                    <li key={i}>· {s}</li>
                  ))}
                </ul>
                <p className="border-t border-[#1A2130] pt-2 text-[#FCD34D]">
                  Primary Risk: {comboResult.riskOrCountermove}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TRACK 5: FINANCE & BUSINESS STRATEGY */}
      {activeTrack === 'finance' && (
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 border-b border-[#1E2636] pb-6 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-[#E5A93C]">
                (A) Classical Foundation — The Intelligent Investor & Three-Statement Accounting
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                Benjamin Graham’s core law: separate market sentiment from intrinsic earning power. Owner earnings = Net Income + Depreciation − Maintenance CapEx. Always demand a 30%+ Margin of Safety against conservative cash flows.
              </p>
            </div>
            <div className="md:border-l md:border-[#1E2636] md:pl-6">
              <p className="text-xs font-semibold text-[#38BDF8]">
                (B) Modern Strategy — Unit Economics & Pricing Psychology
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                Modern recurring businesses win on LTV:CAC ≥ 3:1, CAC Payback ≤ 12 months, and Net Revenue Retention &gt; 105%. Anchor value pricing to customer ROI rather than cost-plus markups.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <h2 className="text-base font-semibold text-[#F8FAFC]">
                Interactive Unit Economics & Margin of Safety Model
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fin-arpu" className="block text-xs text-[#CBD5E1]">
                    Monthly ARPU ($)
                  </label>
                  <input
                    id="fin-arpu"
                    type="number"
                    value={arpu}
                    onChange={(e) => setArpu(Math.max(1, Number(e.target.value) || 0))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="fin-gm" className="block text-xs text-[#CBD5E1]">
                    Gross Margin (%)
                  </label>
                  <input
                    id="fin-gm"
                    type="number"
                    value={grossMarginPct}
                    onChange={(e) => setGrossMarginPct(Math.max(1, Math.min(100, Number(e.target.value) || 0)))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="fin-churn" className="block text-xs text-[#CBD5E1]">
                    Monthly Churn (%)
                  </label>
                  <input
                    id="fin-churn"
                    type="number"
                    step={0.1}
                    value={monthlyChurnPct}
                    onChange={(e) => setMonthlyChurnPct(Math.max(0.1, Number(e.target.value) || 0.1))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="fin-cac" className="block text-xs text-[#CBD5E1]">
                    Customer CAC ($)
                  </label>
                  <input
                    id="fin-cac"
                    type="number"
                    value={cac}
                    onChange={(e) => setCac(Math.max(1, Number(e.target.value) || 1))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="fin-oe" className="block text-xs text-[#CBD5E1]">
                    Annual Owner Earnings ($)
                  </label>
                  <input
                    id="fin-oe"
                    type="number"
                    step={10000}
                    value={ownerEarnings}
                    onChange={(e) => setOwnerEarnings(Math.max(1000, Number(e.target.value) || 1000))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label htmlFor="fin-disc" className="block text-xs text-[#CBD5E1]">
                    Required Yield (%)
                  </label>
                  <input
                    id="fin-disc"
                    type="number"
                    value={discountRatePct}
                    onChange={(e) => setDiscountRatePct(Math.max(1, Number(e.target.value) || 1))}
                    className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-7">
              <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                <p className="text-xs text-[#8C9BB5]">Customer LTV</p>
                <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#F8FAFC]">
                  ${Math.round(ltv).toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[#7D8CA8]">Gross profit / churn</p>
              </div>
              <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                <p className="text-xs text-[#8C9BB5]">LTV : CAC Ratio</p>
                <p
                  className={`font-mono-tabular mt-1.5 text-2xl font-semibold ${
                    ltvCacRatio >= 3 ? 'text-[#22C55E]' : 'text-[#FCD34D]'
                  }`}
                >
                  {ltvCacRatio.toFixed(1)}x
                </p>
                <p className="mt-1 text-[11px] text-[#7D8CA8]">
                  {ltvCacRatio >= 3 ? 'Healthy (≥ 3.0x)' : 'Below 3.0x target'}
                </p>
              </div>
              <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                <p className="text-xs text-[#8C9BB5]">CAC Payback</p>
                <p
                  className={`font-mono-tabular mt-1.5 text-2xl font-semibold ${
                    paybackMonths <= 12 ? 'text-[#38BDF8]' : 'text-[#FCA5A5]'
                  }`}
                >
                  {paybackMonths.toFixed(1)} mo
                </p>
                <p className="mt-1 text-[11px] text-[#7D8CA8]">Target ≤ 12 months</p>
              </div>
              <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                <p className="text-xs text-[#8C9BB5]">Gross Monthly / User</p>
                <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#F8FAFC]">
                  ${grossMonthlyProfit.toFixed(2)}
                </p>
                <p className="mt-1 text-[11px] text-[#7D8CA8]">Contribution margin</p>
              </div>
              <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                <p className="text-xs text-[#8C9BB5]">Intrinsic Value (0% g)</p>
                <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#E5A93C]">
                  ${Math.round(conservativeIntrinsic).toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[#7D8CA8]">Owner earnings / yield</p>
              </div>
              <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4">
                <p className="text-xs text-[#8C9BB5]">30% Margin of Safety</p>
                <p className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#22C55E]">
                  ${Math.round(marginOfSafetyPrice).toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-[#7D8CA8]">Graham max entry price</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TRACK 6: LEADERSHIP, COMMUNICATION & EXECUTION */}
      {activeTrack === 'leadership' && (
        <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2636] pb-4">
            <div>
              <p className="text-xs text-[#8C9BB5]">
                Track 06 · Classical Strategy, Human Nature, OODA Loop & BATNA Roleplay
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                Executive Negotiation & Decision Roleplay
              </h2>
            </div>
            <div className="flex gap-2">
              {LEADERSHIP_SCENARIOS.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setScenarioIdx(idx);
                    setNegFeedback(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    scenarioIdx === idx
                      ? 'bg-[#232B3D] text-[#F8FAFC]'
                      : 'border border-[#1E2636] text-[#8C9BB5] hover:text-[#E6ECF5]'
                  }`}
                >
                  Scenario 0{idx + 1}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const sc = LEADERSHIP_SCENARIOS[scenarioIdx];
            return (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-5">
                  <h3 className="text-base font-semibold text-[#F8FAFC]">{sc.title}</h3>
                  <p className="text-sm leading-relaxed text-[#CBD5E1]">{sc.context}</p>
                  <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2.5 text-xs">
                    <p className="text-[#E5A93C]">
                      <strong>Classical Principle:</strong> {sc.classicalPrinciple}
                    </p>
                    <p className="text-[#38BDF8]">
                      <strong>Modern Framework:</strong> {sc.modernFramework}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <form onSubmit={handleNegotiationCoach} className="space-y-3">
                    <label htmlFor="neg-draft" className="block text-xs font-medium text-[#CBD5E1]">
                      {sc.prompt}
                    </label>
                    <textarea
                      id="neg-draft"
                      rows={4}
                      value={negDraft}
                      onChange={(e) => {
                        setNegDraft(e.target.value);
                        setNegError(null);
                      }}
                      placeholder="Write your exact verbal/written response..."
                      className="w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                    />
                    {negError && <p className="text-xs text-[#FCA5A5]">{negError}</p>}
                    <button
                      type="submit"
                      disabled={negLoading}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854] disabled:opacity-50"
                    >
                      <Landmark className="h-3.5 w-3.5" />
                      {negLoading ? 'Coaching Response...' : 'Critique Leverage with Gemini'}
                    </button>
                  </form>

                  {negFeedback && (
                    <div className="mt-5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2.5 text-xs">
                      <h4 className="text-sm font-semibold text-[#F8FAFC]">{negFeedback.title}</h4>
                      <p className="leading-relaxed text-[#CBD5E1]">{negFeedback.synthesis}</p>
                      <ul className="space-y-1 text-[#9AA8C1]">
                        {negFeedback.keySteps.map((s, i) => (
                          <li key={i}>· {s}</li>
                        ))}
                      </ul>
                      <p className="border-t border-[#1A2130] pt-2 text-[#86EFAC]">
                        Upgraded Countermove: {negFeedback.riskOrCountermove}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* TRACK 7: CUSTOM "LEARN ANYTHING" GENERATOR */}
      {activeTrack === 'custom' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6">
            <p className="text-xs text-[#8C9BB5]">
              Track 07 · 80/20 Pareto Deconstructor + Classical/Modern Dual-Track Builder
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
              Custom "Learn Anything" Curriculum Generator
            </h2>
            <p className="mt-1 text-sm text-[#8C9BB5]">
              Input any book title or skill. Gemini builds a Classical + Modern curriculum, auto-slices it into 25–45 minute blocks, and pushes them straight into your timetable with smart alarms.
            </p>

            <form onSubmit={handleGenerateCurriculum} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label htmlFor="custom-topic" className="sr-only">
                  Book title or skill to learn
                </label>
                <input
                  id="custom-topic"
                  type="text"
                  value={customTopic}
                  onChange={(e) => {
                    setCustomTopic(e.target.value);
                    setGenError(null);
                  }}
                  placeholder='e.g., "Designing Data-Intensive Applications" or "PCB RF Antenna Matching"'
                  className="w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="custom-block-min" className="sr-only">
                  Study block duration
                </label>
                <select
                  id="custom-block-min"
                  value={customBlockMin}
                  onChange={(e) => setCustomBlockMin(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2.5 text-sm text-[#F8FAFC]"
                >
                  <option value={25}>25m blocks</option>
                  <option value={35}>35m blocks</option>
                  <option value={45}>45m blocks</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={genLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0B0E14] hover:bg-[#EEB854] disabled:opacity-50 whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  {genLoading ? 'Generating...' : 'Build Curriculum'}
                </button>
              </div>
            </form>
            {genError && <p className="mt-2 text-xs text-[#FCA5A5]">{genError}</p>}
          </section>

          {customModules.length > 0 ? (
            <div className="space-y-5">
              {customModules.map((mod) => (
                <article key={mod.id} className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E2636] pb-4">
                    <div>
                      <p className="text-xs text-[#8C9BB5]">Generated Curriculum · {mod.createdAt}</p>
                      <h3 className="mt-1 text-lg font-semibold text-[#F8FAFC]">{mod.title}</h3>
                      <p className="mt-0.5 text-xs text-[#9AA8C1]">{mod.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onPushBlocksToTimetable(
                          mod.studyBlocks.map((sb) => ({
                            title: sb.title,
                            durationMinutes: sb.durationMinutes,
                            priority: 'high',
                            category: 'innovation',
                            preferredWindow: 'any',
                            notes: sb.focusObjective,
                            checklist: sb.checklist.map((c, idx) => ({
                              id: `${mod.id}-${idx}-${Date.now()}`,
                              text: c,
                              done: false,
                            })),
                            completed: false,
                            linkedTrackId: 'custom',
                          }))
                        );
                        notify(`Pushed ${mod.studyBlocks.length} study blocks from "${mod.title}" into Timetable with alarms.`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3.5 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Push All Blocks to Timetable
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[#22C55E]">80/20 Pareto Core (Vital 20%)</p>
                    <ul className="mt-2 space-y-1 text-sm text-[#DCE4F2]">
                      {mod.paretoCore20.map((p, i) => (
                        <li key={i}>· {p}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 gap-6 border-t border-[#1E2636] pt-4 md:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-[#E5A93C]">(A) {mod.classicalTitle}</p>
                      <ul className="mt-2 space-y-1.5 text-xs text-[#CBD5E1]">
                        {mod.classicalPoints.map((c, i) => (
                          <li key={i}>· {c}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="md:border-l md:border-[#1E2636] md:pl-6">
                      <p className="text-xs font-semibold text-[#38BDF8]">(B) {mod.modernTitle}</p>
                      <ul className="mt-2 space-y-1.5 text-xs text-[#CBD5E1]">
                        {mod.modernPoints.map((m, i) => (
                          <li key={i}>· {m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="border-t border-[#1E2636] pt-4">
                    <p className="text-xs font-semibold text-[#F8FAFC]">
                      Auto-Sliced Study Blocks ({mod.studyBlocks.length})
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                      {mod.studyBlocks.map((sb, i) => (
                        <div key={i} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5">
                          <p className="font-mono-tabular text-[11px] text-[#E5A93C]">{sb.durationMinutes} min</p>
                          <p className="mt-1 text-xs font-semibold text-[#F8FAFC]">{sb.title}</p>
                          <p className="mt-1 text-[11px] text-[#9AA8C1]">{sb.focusObjective}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-[#232B3D] bg-[#121722] p-8 text-center">
              <p className="text-sm font-medium text-[#DCE4F2]">No custom curricula generated yet</p>
              <p className="mt-1 text-xs text-[#8C9BB5]">
                Enter any book or skill above to synthesize a Classical + Modern roadmap, auto-sliced study blocks, and SM-2 flashcards.
              </p>
              <button
                type="button"
                onClick={() => {
                  onAddFlashcardsToQueue([
                    {
                      trackId: 'custom',
                      topic: '80/20 Pareto Learning',
                      front: 'How does Dual-Track Synthesis accelerate mastery of any technical book?',
                      back: 'Anchor timeless first-principles mental models first, then layer modern tools/updates on top so knowledge compounds instead of going stale.',
                    },
                  ]);
                  notify('Added a starter Pareto Learning flashcard to your SM-2 Recall queue.');
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#1F293D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Starter Meta-Learning Card to SM-2
              </button>
            </div>
          )}
        </div>
      )}

      {/* Domain-Specific Frontier Simulators & Pro Labs (#29, #31-#38) */}
      <ProLabsPanel
        languageEntries={languageEntries}
        onAddLanguageEntry={onAddLanguageEntry}
        onAddFlashcards={(cards) => {
          onAddFlashcardsToQueue(cards);
          notify(`Saved ${cards.length} flashcard(s) to today’s SM-2 queue.`);
        }}
        onCrossAnalogy={onCrossAnalogy}
        onNegotiationTurn={onNegotiationTurn}
        onFetchResearchRadar={onFetchResearchRadar}
      />
    </div>
  );
};

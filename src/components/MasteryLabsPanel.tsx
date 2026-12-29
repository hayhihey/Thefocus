import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  Headphones,
  Network,
  Pause,
  Play,
  Plus,
  Square,
  Upload,
  Zap,
} from 'lucide-react';
import type {
  ClozeCardItem,
  Flashcard,
  FlexibleGoal,
  LearningTrackId,
  MistakeLogEntry,
} from '../types';
import {
  buildExamReversePlan,
  computeTrackMasteryScores,
  exportFlashcardsToAnkiTsv,
  parseAnkiTsvImport,
} from '../utils/learningAccelerators';
import { speakStudyText, stopStudySpeech } from '../utils/soundscapes';

interface MasteryLabsPanelProps {
  flashcards: Flashcard[];
  mistakes: MistakeLogEntry[];
  clozeCards: ClozeCardItem[];
  todayIso: string;
  onImportFlashcards: (
    cards: Array<{ trackId: LearningTrackId; topic: string; front: string; back: string }>
  ) => void;
  onAddMistake: (entry: Omit<MistakeLogEntry, 'id' | 'loggedAt' | 'resolved'>) => void;
  onToggleMistakeResolved: (id: string) => void;
  onAddClozeCard: (card: Omit<ClozeCardItem, 'id'>) => void;
  onSlotExamBlocks: (goals: Omit<FlexibleGoal, 'id'>[]) => void;
}

type LabTab = 'readiness' | 'commute' | 'exam' | 'mistakes' | 'rsvp' | 'graph' | 'anki';

const DEFAULT_RSVP_PASSAGE =
  'Accelerated mastery comes from compressing feedback loops: isolate the vital twenty percent of mechanisms that drive eighty percent of clinical or engineering decisions, close the textbook, and retrieve the core causal chain aloud before checking your notes.';

const GRAPH_NODES: Array<{
  id: string;
  label: string;
  track: string;
  x: number;
  y: number;
  summary: string;
  links: string[];
}> = [
  { id: 'pk', label: 'Half-Life & Vd', track: 'Pharmacy', x: 110, y: 70, summary: 't1/2 = (0.693 x Vd) / CL; exponential decay obeys 1st-order rate kinetics.', links: ['csi', 'dcf'] },
  { id: 'csi', label: 'WiFi CSI Phase', track: 'Hardware', x: 310, y: 58, summary: 'Subcarrier amplitude & phase shifts detect sub-cm respiratory motion.', links: ['pk', 'triz'] },
  { id: 'triz', label: 'TRIZ First Principles', track: 'Innovation', x: 510, y: 80, summary: 'Resolve engineering contradictions without compromise.', links: ['csi', 'batna'] },
  { id: 'dcf', label: 'Owner Earnings DCF', track: 'Finance', x: 150, y: 195, summary: 'Intrinsic value = present value of discounted future free cash flows.', links: ['pk', 'batna'] },
  { id: 'batna', label: 'BATNA Leverage', track: 'Leadership', x: 460, y: 195, summary: 'Walk-away alternative anchors every strategic negotiation.', links: ['triz', 'dcf', 'quran'] },
  { id: 'quran', label: 'Root-Word Tadabbur', track: 'Qur’an', x: 310, y: 150, summary: 'Triliteral Arabic roots connect Ayaat into unified conceptual trees.', links: ['batna', 'csi'] },
];

export const MasteryLabsPanel: React.FC<MasteryLabsPanelProps> = ({
  flashcards,
  mistakes,
  clozeCards,
  todayIso,
  onImportFlashcards,
  onAddMistake,
  onToggleMistakeResolved,
  onAddClozeCard,
  onSlotExamBlocks,
}) => {
  const [labTab, setLabTab] = useState<LabTab>('readiness');

  // #30 Track Readiness Scores
  const readinessScores = useMemo(
    () => computeTrackMasteryScores(flashcards, mistakes),
    [flashcards, mistakes]
  );

  // #25 Voice-Only Commute Mode
  const [commuteRunning, setCommuteRunning] = useState(false);
  const [commuteIdx, setCommuteIdx] = useState(0);
  const [commuteStage, setCommuteStage] = useState<'question' | 'answer'>('question');

  useEffect(() => {
    if (!commuteRunning || flashcards.length === 0) return;
    const card = flashcards[commuteIdx % flashcards.length];
    let timer: number | undefined;
    if (commuteStage === 'question') {
      speakStudyText(`Question: ${card.front}. Pause and recall your answer.`, () => {
        timer = window.setTimeout(() => setCommuteStage('answer'), 2600);
      });
    } else {
      speakStudyText(`Answer: ${card.back}. Moving to next card.`, () => {
        timer = window.setTimeout(() => {
          setCommuteIdx((i) => (i + 1) % flashcards.length);
          setCommuteStage('question');
        }, 1600);
      });
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [commuteRunning, commuteIdx, commuteStage, flashcards]);

  useEffect(() => () => stopStudySpeech(), []);

  // #23 Exam Reverse Planner
  const [examName, setExamName] = useState('Clinical Pharmacology Finals');
  const [examDate, setExamDate] = useState('2027-01-25');
  const [totalChapters, setTotalChapters] = useState(16);
  const [dailyCap, setDailyCap] = useState(90);
  const [slottedExam, setSlottedExam] = useState(false);

  const examPlan = useMemo(
    () =>
      buildExamReversePlan({
        examName,
        examDateIso: examDate,
        todayIso,
        totalChapters,
        dailyMinutesCap: dailyCap,
      }),
    [examName, examDate, todayIso, totalChapters, dailyCap]
  );

  // #26 Mistake Notebook + #27 Cloze Cards
  const [mTrack, setMTrack] = useState<LearningTrackId>('pharmacy');
  const [mQuestion, setMQuestion] = useState('');
  const [mReason, setMReason] = useState('');
  const [mCorrection, setMCorrection] = useState('');
  const [revealedCloze, setRevealedCloze] = useState<Record<string, boolean>>({});
  const [newClozeTitle, setNewClozeTitle] = useState('');
  const [newClozeFormula, setNewClozeFormula] = useState('');
  const [newClozeAnswer, setNewClozeAnswer] = useState('');

  // #28 RSVP Speed-Reading Trainer
  const [rsvpText, setRsvpText] = useState(DEFAULT_RSVP_PASSAGE);
  const [rsvpWpm, setRsvpWpm] = useState(380);
  const [rsvpPlaying, setRsvpPlaying] = useState(false);
  const [rsvpIndex, setRsvpIndex] = useState(0);
  const rsvpWords = useMemo(() => rsvpText.trim().split(/\s+/).filter(Boolean), [rsvpText]);

  useEffect(() => {
    if (!rsvpPlaying || rsvpWords.length === 0) return;
    const ms = Math.max(85, Math.round(60000 / rsvpWpm));
    const t = window.setInterval(() => {
      setRsvpIndex((idx) => {
        if (idx + 1 >= rsvpWords.length) {
          setRsvpPlaying(false);
          return 0;
        }
        return idx + 1;
      });
    }, ms);
    return () => window.clearInterval(t);
  }, [rsvpPlaying, rsvpWpm, rsvpWords.length]);

  // #22 Knowledge Graph selected node
  const [selectedNodeId, setSelectedNodeId] = useState<string>('pk');
  const selectedNode = GRAPH_NODES.find((n) => n.id === selectedNodeId) ?? GRAPH_NODES[0];

  // #24 Anki Import / Export
  const [ankiPaste, setAnkiPaste] = useState('');
  const [ankiNotice, setAnkiNotice] = useState<string | null>(null);

  return (
    <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Accelerated Mastery Labs — Readiness, Commute Audio, Exam Planner, RSVP & Graph
          </h2>
          <p className="mt-0.5 text-xs text-[#8C9BB5]">
            Complete retention suite for hands-free review, blind-spot tracking, formula occlusion, and Anki portability.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-[#1E2636] pb-3">
        {[
          { id: 'readiness', label: 'Mastery Scores', icon: Zap },
          { id: 'commute', label: 'Commute Audio', icon: Headphones },
          { id: 'exam', label: 'Exam Planner', icon: CalendarClock },
          { id: 'mistakes', label: 'Mistake Log & Cloze', icon: AlertTriangle },
          { id: 'rsvp', label: 'Speed Reader', icon: BookOpen },
          { id: 'graph', label: 'Knowledge Graph', icon: Network },
          { id: 'anki', label: 'Anki Sync', icon: Download },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = labTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setLabTab(tab.id as LabTab)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                active
                  ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#F5CB74]'
                  : 'border-[#232B3D] bg-[#0B0E14] text-[#9AA8C1] hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: #30 Mastery Readiness Score per Subject */}
      {labTab === 'readiness' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {readinessScores.map((r) => (
            <div key={r.trackId} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#E6ECF5]">{r.label}</span>
                <span className="font-mono-tabular font-semibold text-[#E5A93C]">{r.score}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E2636]">
                <div className="h-full bg-[#E5A93C]" style={{ width: `${r.score}%` }} />
              </div>
              <p className="text-[11px] text-[#7D8CA8]">
                {r.cardCount} SM-2 cards · {r.openMistakes} unresolved mistake(s)
              </p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: #25 Voice-Only Commute Study Mode */}
      {labTab === 'commute' && (
        <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#F8FAFC]">Hands-Free Voice-Only Commute Loop</p>
              <p className="text-xs text-[#8C9BB5]">
                Reads each flashcard prompt aloud, pauses 2.6s for your spoken recall, then speaks the answer.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (commuteRunning) {
                  setCommuteRunning(false);
                  stopStudySpeech();
                } else {
                  setCommuteStage('question');
                  setCommuteRunning(true);
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
            >
              {commuteRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {commuteRunning ? 'Stop Commute Audio' : 'Start Commute Study Loop'}
            </button>
          </div>
          {flashcards.length > 0 && (
            <div className="rounded-lg border border-[#232B3D] bg-[#121722] p-4">
              <p className="text-[11px] font-medium text-[#E5A93C]">
                Card {(commuteIdx % flashcards.length) + 1} / {flashcards.length} ·{' '}
                {commuteStage === 'question' ? 'Speaking Question' : 'Speaking Answer'}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#F8FAFC]">
                {flashcards[commuteIdx % flashcards.length].front}
              </p>
              <p className="mt-1.5 text-xs text-[#CBD5E1]">
                {flashcards[commuteIdx % flashcards.length].back}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: #23 Exam Countdown & Reverse-Engineering Planner */}
      {labTab === 'exam' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="exam-name" className="block text-[11px] text-[#CBD5E1]">Exam / Certification</label>
              <input
                id="exam-name"
                type="text"
                value={examName}
                onChange={(e) => { setExamName(e.target.value); setSlottedExam(false); }}
                className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>
            <div>
              <label htmlFor="exam-date" className="block text-[11px] text-[#CBD5E1]">Exam Date</label>
              <input
                id="exam-date"
                type="date"
                value={examDate}
                onChange={(e) => { setExamDate(e.target.value); setSlottedExam(false); }}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>
            <div>
              <label htmlFor="exam-chapters" className="block text-[11px] text-[#CBD5E1]">Total Chapters / Modules</label>
              <input
                id="exam-chapters"
                type="number"
                min={1}
                max={120}
                value={totalChapters}
                onChange={(e) => setTotalChapters(Math.max(1, Number(e.target.value) || 1))}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>
            <div>
              <label htmlFor="exam-cap" className="block text-[11px] text-[#CBD5E1]">Daily Study Cap (min)</label>
              <input
                id="exam-cap"
                type="number"
                min={30}
                max={300}
                value={dailyCap}
                onChange={(e) => setDailyCap(Math.max(30, Number(e.target.value) || 60))}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-1.5 text-xs text-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-[#F8FAFC]">
                Countdown: <span className="font-mono-tabular text-[#E5A93C]">{examPlan.daysRemaining} days</span> · Pace:{' '}
                <span className="font-mono-tabular text-[#38BDF8]">{examPlan.chaptersPerDay} ch/day</span>
              </p>
              {examPlan.milestones.map((m) => (
                <p key={m.phase} className="text-[#9AA8C1]">
                  <strong className="text-[#CBD5E1]">{m.phase} ({m.daysWindow}):</strong> {m.dailyGoal}
                </p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onSlotExamBlocks(
                  examPlan.firstDayBlocks.map((b) => ({
                    title: b.title,
                    durationMinutes: b.durationMinutes,
                    priority: 'critical',
                    category: 'pharmacy',
                    preferredWindow: 'morning',
                    notes: b.focusObjective,
                    checklist: [],
                    completed: false,
                  }))
                );
                setSlottedExam(true);
              }}
              className="rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
            >
              {slottedExam ? 'Slotted Into Today’s Timetable' : 'Auto-Slot Today’s Exam Blocks'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: #26 Mistake Notebook & #27 Visual Formula Cloze Occlusion */}
      {labTab === 'mistakes' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#E5A93C]">
              Mistake Notebook (Error Log)
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!mQuestion.trim() || !mCorrection.trim()) return;
                onAddMistake({
                  trackId: mTrack,
                  question: mQuestion.trim(),
                  missedReason: mReason.trim() || 'Missed recall detail',
                  correction: mCorrection.trim(),
                });
                setMQuestion('');
                setMReason('');
                setMCorrection('');
              }}
              className="space-y-2 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5"
            >
              <div className="flex gap-2">
                <select
                  aria-label="Mistake track"
                  value={mTrack}
                  onChange={(e) => setMTrack(e.target.value as LearningTrackId)}
                  className="rounded border border-[#232B3D] bg-[#121722] px-2 py-1.5 text-xs text-[#F8FAFC]"
                >
                  <option value="pharmacy">Pharmacy</option>
                  <option value="hardware">Hardware</option>
                  <option value="quran">Qur’an</option>
                  <option value="finance">Finance</option>
                  <option value="innovation">Innovation</option>
                  <option value="leadership">Leadership</option>
                </select>
                <input
                  type="text"
                  value={mQuestion}
                  onChange={(e) => setMQuestion(e.target.value)}
                  placeholder="Question or trap you missed..."
                  className="flex-1 rounded border border-[#232B3D] bg-[#121722] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                />
              </div>
              <input
                type="text"
                value={mReason}
                onChange={(e) => setMReason(e.target.value)}
                placeholder="Why did I miss it? (e.g. confused beta-1 vs beta-2)"
                className="w-full rounded border border-[#232B3D] bg-[#121722] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={mCorrection}
                  onChange={(e) => setMCorrection(e.target.value)}
                  placeholder="Exact correction rule to remember..."
                  className="flex-1 rounded border border-[#232B3D] bg-[#121722] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#0B0E14]"
                >
                  <Plus className="h-3.5 w-3.5" /> Log
                </button>
              </div>
            </form>

            <ul className="space-y-2">
              {mistakes.map((m) => (
                <li
                  key={m.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3 text-xs"
                >
                  <div>
                    <p className={`font-medium ${m.resolved ? 'line-through text-[#64748B]' : 'text-[#F8FAFC]'}`}>
                      {m.question}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#FCA5A5]">Trap: {m.missedReason}</p>
                    <p className="mt-0.5 text-[11px] text-[#86EFAC]">Rule: {m.correction}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleMistakeResolved(m.id)}
                    className="shrink-0 rounded border border-[#2A354D] px-2 py-1 text-[11px] text-[#CBD5E1]"
                  >
                    {m.resolved ? 'Mastered' : 'Resolve'}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* #27 Formula & Diagram Cloze Occlusion Cards */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#38BDF8]">
              Formula & Pathway Cloze Occlusion
            </h3>
            <div className="space-y-2.5">
              {clozeCards.map((c) => {
                const shown = Boolean(revealedCloze[c.id]);
                return (
                  <div key={c.id} className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[#8C9BB5]">
                      <span className="font-semibold text-[#E6ECF5]">{c.title}</span>
                      <span>{c.domain}</span>
                    </div>
                    <p className="font-mono-tabular text-xs leading-relaxed text-[#CBD5E1]">
                      {c.beforeBlank}{' '}
                      <button
                        type="button"
                        onClick={() => setRevealedCloze((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                          shown
                            ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                            : 'bg-[#E5A93C]/20 text-[#F5CB74]'
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        {shown ? c.hiddenAnswer : '[ Tap to Reveal ]'}
                      </button>{' '}
                      {c.afterBlank}
                    </p>
                    <p className="text-[11px] text-[#7D8CA8]">Hint: {c.hint}</p>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newClozeTitle.trim() || !newClozeAnswer.trim()) return;
                onAddClozeCard({
                  title: newClozeTitle.trim(),
                  domain: 'Custom Formula',
                  beforeBlank: newClozeFormula.trim() || 'Key term =',
                  hiddenAnswer: newClozeAnswer.trim(),
                  afterBlank: '',
                  hint: 'Self-created cloze occlusion',
                });
                setNewClozeTitle('');
                setNewClozeFormula('');
                setNewClozeAnswer('');
              }}
              className="flex flex-wrap gap-2 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3"
            >
              <input
                type="text"
                value={newClozeTitle}
                onChange={(e) => setNewClozeTitle(e.target.value)}
                placeholder="Formula title"
                className="w-28 rounded border border-[#232B3D] bg-[#121722] px-2 py-1 text-xs text-[#F8FAFC]"
              />
              <input
                type="text"
                value={newClozeFormula}
                onChange={(e) => setNewClozeFormula(e.target.value)}
                placeholder="Prefix (e.g. Loading Dose =)"
                className="flex-1 rounded border border-[#232B3D] bg-[#121722] px-2 py-1 text-xs text-[#F8FAFC]"
              />
              <input
                type="text"
                value={newClozeAnswer}
                onChange={(e) => setNewClozeAnswer(e.target.value)}
                placeholder="Hidden answer"
                className="w-32 rounded border border-[#232B3D] bg-[#121722] px-2 py-1 text-xs text-[#F8FAFC]"
              />
              <button
                type="submit"
                className="rounded border border-[#2A354D] bg-[#171D2B] px-2.5 py-1 text-xs text-[#E6ECF5]"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 5: #28 Speed-Reading RSVP Trainer */}
      {labTab === 'rsvp' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#232B3D] bg-[#0B0E14] py-10 text-center">
            <p className="text-[11px] uppercase tracking-wider text-[#7D8CA8]">
              RSVP Focus Focal Point · {rsvpWpm} WPM · Word {rsvpIndex + 1}/{Math.max(1, rsvpWords.length)}
            </p>
            <p className="mt-3 text-3xl font-bold tracking-tight text-[#E5A93C]">
              {rsvpWords[rsvpIndex] || 'Ready'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setRsvpPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14]"
            >
              {rsvpPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {rsvpPlaying ? 'Pause' : 'Start RSVP Reader'}
            </button>
            <label htmlFor="rsvp-wpm" className="text-xs text-[#CBD5E1]">Speed:</label>
            <input
              id="rsvp-wpm"
              type="range"
              min={220}
              max={700}
              step={20}
              value={rsvpWpm}
              onChange={(e) => setRsvpWpm(Number(e.target.value))}
              className="w-40 accent-[#E5A93C]"
            />
            <span className="font-mono-tabular text-xs text-[#E5A93C]">{rsvpWpm} WPM</span>
          </div>
          <textarea
            aria-label="Speed reading passage"
            rows={2}
            value={rsvpText}
            onChange={(e) => { setRsvpText(e.target.value); setRsvpIndex(0); }}
            className="w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-xs text-[#CBD5E1]"
          />
        </div>
      )}

      {/* TAB 6: #22 Interactive Knowledge Graph Visualizer */}
      {labTab === 'graph' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-3">
            <svg viewBox="0 0 620 250" className="w-full h-56" aria-label="Cross-discipline Knowledge Graph">
              {GRAPH_NODES.flatMap((n) =>
                n.links.map((targetId) => {
                  const t = GRAPH_NODES.find((x) => x.id === targetId);
                  if (!t || n.id > targetId) return null;
                  const active = selectedNodeId === n.id || selectedNodeId === targetId;
                  return (
                    <line
                      key={`${n.id}-${targetId}`}
                      x1={n.x}
                      y1={n.y}
                      x2={t.x}
                      y2={t.y}
                      stroke={active ? '#E5A93C' : '#232B3D'}
                      strokeWidth={active ? 2 : 1.2}
                    />
                  );
                })
              )}
              {GRAPH_NODES.map((n) => {
                const isSelected = n.id === selectedNodeId;
                return (
                  <g
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedNodeId(n.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') setSelectedNodeId(n.id); }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={isSelected ? 22 : 17}
                      fill={isSelected ? '#E5A93C' : '#121722'}
                      stroke={isSelected ? '#F5CB74' : '#38BDF8'}
                      strokeWidth={2}
                    />
                    <text
                      x={n.x}
                      y={n.y + 34}
                      textAnchor="middle"
                      fill="#E6ECF5"
                      fontSize="11"
                      fontWeight={isSelected ? '700' : '500'}
                    >
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="lg:col-span-4 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2">
            <p className="text-[11px] font-medium uppercase text-[#38BDF8]">{selectedNode.track}</p>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">{selectedNode.label}</h3>
            <p className="text-xs leading-relaxed text-[#CBD5E1]">{selectedNode.summary}</p>
            <p className="pt-2 text-[11px] text-[#7D8CA8]">
              Connected mental models:{' '}
              {selectedNode.links
                .map((id) => GRAPH_NODES.find((x) => x.id === id)?.label)
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* TAB 7: #24 Anki Deck Import / Export */}
      {labTab === 'anki' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const tsv = exportFlashcardsToAnkiTsv(flashcards);
                const blob = new Blob([tsv], { type: 'text/tab-separated-values' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'focusflow-anki-deck.txt';
                a.click();
                URL.revokeObjectURL(url);
                setAnkiNotice(`Exported ${flashcards.length} SM-2 cards in Anki-ready TSV format.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14]"
            >
              <Download className="h-3.5 w-3.5" /> Export Anki Deck (.txt)
            </button>
          </div>

          <div className="rounded-lg border border-[#1E2636] bg-[#0B0E14] p-4 space-y-2.5">
            <label htmlFor="anki-import-box" className="block text-xs font-medium text-[#CBD5E1]">
              Import Anki Cards (paste <span className="font-mono-tabular">Front [TAB or ::] Back</span>, one card per line)
            </label>
            <textarea
              id="anki-import-box"
              rows={3}
              value={ankiPaste}
              onChange={(e) => setAnkiPaste(e.target.value)}
              placeholder={'What is the therapeutic half-life rule? :: Steady state is reached in 4-5 half-lives\nWhat is BATNA? :: Best Alternative To a Negotiated Agreement'}
              className="w-full rounded border border-[#232B3D] bg-[#121722] p-2.5 text-xs text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = parseAnkiTsvImport(ankiPaste, 'custom');
                if (parsed.length === 0) {
                  setAnkiNotice('Enter at least one line formatted as "Question :: Answer" or tab-separated.');
                  return;
                }
                onImportFlashcards(parsed);
                setAnkiPaste('');
                setAnkiNotice(`Imported ${parsed.length} Anki card(s) into today’s SM-2 queue.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-1.5 text-xs font-medium text-[#E6ECF5]"
            >
              <Upload className="h-3.5 w-3.5 text-[#E5A93C]" /> Import Cards to SM-2
            </button>
            {ankiNotice && (
              <p className="flex items-center gap-1.5 text-xs text-[#86EFAC]">
                <CheckCircle2 className="h-3.5 w-3.5" /> {ankiNotice}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

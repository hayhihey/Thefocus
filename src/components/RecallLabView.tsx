import React, { useEffect, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Clock,
  Eye,
  Mic,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  ClozeCardItem,
  Flashcard,
  FlexibleGoal,
  LearningTrackId,
  MistakeLogEntry,
} from '../types';
import {
  getDueFlashcards,
  previewNextIntervals,
  toIsoDate,
  type Sm2Rating,
} from '../utils/sm2';
import { formatCountdown } from '../utils/prayerTimes';
import { speakStudyText } from '../utils/soundscapes';
import { MasteryLabsPanel } from './MasteryLabsPanel';

interface FeynmanFeedback {
  clarityScore: number;
  verdict: string;
  strengths: string[];
  gapsToClose: string[];
  sharperAnalogy: string;
  recommendedRating: Sm2Rating;
}

interface RecallLabViewProps {
  flashcards: Flashcard[];
  mistakes: MistakeLogEntry[];
  clozeCards: ClozeCardItem[];
  onReviewCard: (cardId: string, rating: Sm2Rating) => void;
  onAddFlashcard: (card: Omit<Flashcard, 'id' | 'repetitions' | 'intervalDays' | 'easeFactor' | 'dueDateIso'>) => void;
  onImportFlashcards: (cards: Omit<Flashcard, 'id' | 'repetitions' | 'intervalDays' | 'easeFactor' | 'dueDateIso'>[]) => void;
  onAddMistake: (entry: Omit<MistakeLogEntry, 'id' | 'loggedAt' | 'resolved'>) => void;
  onToggleMistakeResolved: (id: string) => void;
  onAddClozeCard: (card: Omit<ClozeCardItem, 'id'>) => void;
  onSlotExamBlocks: (goals: Omit<FlexibleGoal, 'id'>[]) => void;
  onEvaluateFeynman: (topic: string, explanation: string) => Promise<FeynmanFeedback>;
}

export const RecallLabView: React.FC<RecallLabViewProps> = ({
  flashcards,
  mistakes,
  clozeCards,
  onReviewCard,
  onAddFlashcard,
  onImportFlashcards,
  onAddMistake,
  onToggleMistakeResolved,
  onAddClozeCard,
  onSlotExamBlocks,
  onEvaluateFeynman,
}) => {
  const todayIso = toIsoDate();
  const dueCards = getDueFlashcards(flashcards, todayIso);

  const [mode, setMode] = useState<'flashcards' | 'feynman' | 'all'>('flashcards');
  const [revealed, setRevealed] = useState(false);

  // 3-minute micro-quiz timer
  const [quizSeconds, setQuizSeconds] = useState(180);
  const [quizRunning, setQuizRunning] = useState(false);

  // Feynman state
  const [feynmanTopic, setFeynmanTopic] = useState(dueCards[0]?.topic ?? 'WiFi CSI Motion Tracking');
  const [feynmanText, setFeynmanText] = useState('');
  const [feynmanLoading, setFeynmanLoading] = useState(false);
  const [feynmanResult, setFeynmanResult] = useState<FeynmanFeedback | null>(null);
  const [feynmanError, setFeynmanError] = useState<string | null>(null);

  // Add card form
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newTrack, setNewTrack] = useState<LearningTrackId>('hardware');

  useEffect(() => {
    if (!quizRunning) return;
    const id = window.setInterval(() => {
      setQuizSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [quizRunning]);

  const activeCard = dueCards[0] ?? null;
  const intervals = activeCard ? previewNextIntervals(activeCard) : null;

  const handleGrade = (rating: Sm2Rating) => {
    if (!activeCard) return;
    onReviewCard(activeCard.id, rating);
    setRevealed(false);
  };

  const handleFeynmanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (feynmanText.trim().length < 15) {
      setFeynmanError('Write at least 2 sentences teaching the concept in plain language.');
      return;
    }
    setFeynmanLoading(true);
    setFeynmanError(null);
    try {
      const res = await onEvaluateFeynman(feynmanTopic, feynmanText.trim());
      setFeynmanResult(res);
    } catch (err) {
      setFeynmanError(err instanceof Error ? err.message : 'Unable to evaluate explanation.');
    } finally {
      setFeynmanLoading(false);
    }
  };

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFront.trim() || !newBack.trim()) return;
    onAddFlashcard({
      trackId: newTrack,
      topic: newTopic.trim() || 'Custom Recall Note',
      front: newFront.trim(),
      back: newBack.trim(),
    });
    setNewFront('');
    setNewBack('');
    setNewTopic('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2636] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#F8FAFC]">
            Active Recall, SM-2 & Feynman Accelerator
          </h1>
          <p className="mt-1 text-sm text-[#8C9BB5]">
            {dueCards.length} due today · {flashcards.length} total cards · Automatic 1d / 3d / 7d / 21d review alarms
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (quizSeconds === 0) setQuizSeconds(180);
              setQuizRunning((r) => !r);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3.5 py-2 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D] whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span className="font-mono-tabular">{formatCountdown(quizSeconds)}</span>
            <span>{quizRunning ? 'Pause Sprint' : 'Start 3m Quiz Timer'}</span>
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-[#232B3D] bg-[#121722] p-1">
            {[
              { id: 'flashcards', label: `SM-2 Queue (${dueCards.length})` },
              { id: 'feynman', label: 'Feynman Teach-It-Back' },
              { id: 'all', label: `All Cards (${flashcards.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id as typeof mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === tab.id
                    ? 'bg-[#232B3D] text-[#F8FAFC]'
                    : 'text-[#8C9BB5] hover:text-[#E6ECF5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'flashcards' && (
        <section className="mx-auto max-w-3xl rounded-xl border border-[#232B3D] bg-[#121722] p-7">
          {activeCard ? (
            <div>
              <div className="flex items-center justify-between text-xs text-[#8C9BB5]">
                <span>
                  {activeCard.trackId} · {activeCard.topic}
                </span>
                <span className="font-mono-tabular">
                  Rep {activeCard.repetitions} · EF {activeCard.easeFactor.toFixed(2)} · Due {activeCard.dueDateIso}
                </span>
              </div>

              <h2 className="mt-4 text-xl font-semibold leading-snug text-[#F8FAFC]">
                {activeCard.front}
              </h2>

              {!revealed ? (
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal Answer
                  </button>
                  {activeCard.feynmanPrompt && (
                    <button
                      type="button"
                      onClick={() => {
                        setFeynmanTopic(activeCard.topic);
                        setMode('feynman');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-4 py-2.5 text-xs font-medium text-[#CBD5E1] hover:bg-[#1F293D]"
                    >
                      <Brain className="h-3.5 w-3.5 text-[#38BDF8]" />
                      Switch to Feynman Teach-It-Back
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  <div className="rounded-lg border border-[#232B3D] bg-[#0B0E14] p-5">
                    <p className="text-xs font-semibold text-[#22C55E]">Core Principle & Answer</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#E6ECF5]">{activeCard.back}</p>
                    {activeCard.feynmanPrompt && (
                      <p className="mt-3 border-t border-[#1A2130] pt-3 text-xs text-[#9AA8C1]">
                        <span className="font-semibold text-[#E5A93C]">Feynman Check: </span>
                        {activeCard.feynmanPrompt}
                      </p>
                    )}
                  </div>

                  {intervals && (
                    <div>
                      <p className="mb-2.5 text-xs text-[#8C9BB5]">
                        Rate recall accuracy to schedule your next automatic SM-2 review alarm:
                      </p>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <button
                          type="button"
                          onClick={() => handleGrade('again')}
                          className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2.5 text-center transition-colors hover:bg-[#EF4444]/20"
                        >
                          <p className="text-xs font-semibold text-[#FCA5A5]">Again</p>
                          <p className="font-mono-tabular mt-0.5 text-[11px] text-[#8C9BB5]">{intervals.again}d</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGrade('hard')}
                          className="rounded-lg border border-[#D97706]/40 bg-[#D97706]/10 px-3 py-2.5 text-center transition-colors hover:bg-[#D97706]/20"
                        >
                          <p className="text-xs font-semibold text-[#FCD34D]">Hard</p>
                          <p className="font-mono-tabular mt-0.5 text-[11px] text-[#8C9BB5]">{intervals.hard}d</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGrade('good')}
                          className="rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/10 px-3 py-2.5 text-center transition-colors hover:bg-[#22C55E]/20"
                        >
                          <p className="text-xs font-semibold text-[#86EFAC]">Good</p>
                          <p className="font-mono-tabular mt-0.5 text-[11px] text-[#8C9BB5]">{intervals.good}d</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGrade('easy')}
                          className="rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-2.5 text-center transition-colors hover:bg-[#38BDF8]/20"
                        >
                          <p className="text-xs font-semibold text-[#BAE6FD]">Easy</p>
                          <p className="font-mono-tabular mt-0.5 text-[11px] text-[#8C9BB5]">{intervals.easy}d</p>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#22C55E]" />
              <h2 className="mt-3 text-lg font-semibold text-[#F8FAFC]">
                All Due SM-2 Reviews Complete
              </h2>
              <p className="mt-1 text-sm text-[#8C9BB5]">
                Your next spaced repetition intervals (1d / 3d / 7d / 21d) are locked in. Try a Feynman Teach-It-Back drill or add new cards from any Learning Track.
              </p>
              <button
                type="button"
                onClick={() => setMode('feynman')}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
              >
                <Brain className="h-4 w-4" />
                Open Feynman Evaluator
              </button>
            </div>
          )}
        </section>
      )}

      {mode === 'feynman' && (
        <section className="mx-auto max-w-3xl rounded-xl border border-[#232B3D] bg-[#121722] p-7">
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Feynman "Teach-It-Back" Technique Evaluator
          </h2>
          <p className="mt-1 text-xs text-[#8C9BB5]">
            Explain any concept as if teaching a sharp beginner without hiding behind jargon. Gemini diagnoses blind spots and sharpens your mental model.
          </p>

          <form onSubmit={handleFeynmanSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="feynman-topic" className="block text-xs font-medium text-[#CBD5E1]">
                Concept / Topic
              </label>
              <input
                id="feynman-topic"
                type="text"
                value={feynmanTopic}
                onChange={(e) => setFeynmanTopic(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="feynman-explanation" className="block text-xs font-medium text-[#CBD5E1]">
                Your Plain-English Explanation
              </label>
              <textarea
                id="feynman-explanation"
                rows={4}
                value={feynmanText}
                onChange={(e) => {
                  setFeynmanText(e.target.value);
                  setFeynmanError(null);
                }}
                placeholder="Explain how it works from first principles in simple terms..."
                className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>

            {feynmanError && <p className="text-xs text-[#FCA5A5]">{feynmanError}</p>}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={feynmanLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#0B0E14] hover:bg-[#EEB854] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {feynmanLoading ? 'Evaluating with Gemini...' : 'Evaluate Understanding'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const SR =
                    (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
                      .SpeechRecognition ||
                    (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
                  if (!SR) {
                    setFeynmanText((prev) =>
                      prev || 'In simple terms, half-life depends on how wide the volume of distribution is divided by how fast the kidneys clear the drug.'
                    );
                    return;
                  }
                  const rec = new SR();
                  rec.lang = 'en-US';
                  rec.onresult = (ev: any) => {
                    const spoken = String(ev.results?.[0]?.[0]?.transcript || '');
                    setFeynmanText((prev) => (prev ? `${prev} ${spoken}` : spoken));
                  };
                  rec.start();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3.5 py-2.5 text-xs font-medium text-[#BAE6FD]"
              >
                <Mic className="h-3.5 w-3.5" />
                Speak Aloud (Voice Tutor)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeynmanTopic('WiFi CSI vs RSSI Motion Tracking');
                  setFeynmanText(
                    'Standard RSSI only tells you the total loudness of a WiFi signal, so small movements cancel out. CSI splits the WiFi wave into 52 separate frequency lanes called OFDM subcarriers and records the height and phase angle of each lane. When a person walks or breathes, the radio waves bouncing off them shift those lanes differently, letting a microcontroller detect motion even through a wall.'
                  );
                }}
                className="inline-flex items-center gap-1 text-xs text-[#9AA8C1] hover:text-[#F8FAFC]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Load Example Answer
              </button>
            </div>
          </form>

          {feynmanResult && (
            <div className="mt-6 rounded-lg border border-[#232B3D] bg-[#0B0E14] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#1A2130] pb-3">
                <div>
                  <p className="text-xs text-[#8C9BB5]">Feynman Diagnostic</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">{feynmanResult.verdict}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      speakStudyText(
                        `Clarity score ${feynmanResult.clarityScore} out of 100. ${feynmanResult.verdict}. Sharper analogy: ${feynmanResult.sharperAnalogy}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#2A354D] px-2.5 py-1 text-xs text-[#CBD5E1]"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#E5A93C]" />
                    Hear Feedback
                  </button>
                  <span className="font-mono-tabular text-2xl font-semibold text-[#22C55E]">
                    {feynmanResult.clarityScore}/100
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                <div>
                  <p className="font-semibold text-[#86EFAC]">What You Nailed</p>
                  <ul className="mt-1.5 space-y-1 text-[#CBD5E1]">
                    {feynmanResult.strengths.map((s, i) => (
                      <li key={i}>· {s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-[#FCD34D]">Gaps to Tighten</p>
                  <ul className="mt-1.5 space-y-1 text-[#CBD5E1]">
                    {feynmanResult.gapsToClose.map((g, i) => (
                      <li key={i}>· {g}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-t border-[#1A2130] pt-3 text-xs text-[#B6C2D9]">
                <span className="font-semibold text-[#38BDF8]">Sharper Analogy: </span>
                {feynmanResult.sharperAnalogy}
              </div>
            </div>
          )}
        </section>
      )}

      {mode === 'all' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-8">
            <h2 className="text-base font-semibold text-[#F8FAFC]">All Spaced Repetition Cards</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1E2636] text-xs text-[#8C9BB5]">
                    <th className="py-2 pr-4 font-medium">Topic / Track</th>
                    <th className="py-2 pr-4 font-medium">Prompt</th>
                    <th className="py-2 pr-4 font-medium text-right">Interval</th>
                    <th className="py-2 font-medium text-right">Next Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2130]">
                  {flashcards.map((card) => (
                    <tr key={card.id}>
                      <td className="py-3 pr-4 text-xs text-[#9AA8C1] whitespace-nowrap">
                        <span className="font-semibold text-[#E6ECF5]">{card.topic}</span>
                        <br />
                        {card.trackId}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#CBD5E1]">{card.front}</td>
                      <td className="font-mono-tabular py-3 pr-4 text-right text-xs text-[#E5A93C] whitespace-nowrap">
                        {card.intervalDays}d
                      </td>
                      <td className="font-mono-tabular py-3 text-right text-xs text-[#8C9BB5] whitespace-nowrap">
                        {card.dueDateIso}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-[#232B3D] bg-[#121722] p-6 lg:col-span-4">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Add Custom Recall Card</h2>
            <form onSubmit={handleCreateCard} className="mt-4 space-y-3">
              <div>
                <label htmlFor="card-track" className="block text-xs font-medium text-[#CBD5E1]">
                  Track
                </label>
                <select
                  id="card-track"
                  value={newTrack}
                  onChange={(e) => setNewTrack(e.target.value as LearningTrackId)}
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                >
                  <option value="quran">Qur’an & Islamic</option>
                  <option value="pharmacy">Pharmacy & Clinical</option>
                  <option value="hardware">Hardware & Embedded</option>
                  <option value="innovation">Innovation</option>
                  <option value="finance">Finance & Business</option>
                  <option value="leadership">Leadership</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div>
                <label htmlFor="card-topic" className="block text-xs font-medium text-[#CBD5E1]">
                  Topic
                </label>
                <input
                  id="card-topic"
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="e.g., Fresnel Zone Math"
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label htmlFor="card-front" className="block text-xs font-medium text-[#CBD5E1]">
                  Question (Front)
                </label>
                <textarea
                  id="card-front"
                  rows={2}
                  value={newFront}
                  onChange={(e) => setNewFront(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label htmlFor="card-back" className="block text-xs font-medium text-[#CBD5E1]">
                  Answer (Back)
                </label>
                <textarea
                  id="card-back"
                  rows={3}
                  value={newBack}
                  onChange={(e) => setNewBack(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3 py-2 text-sm text-[#F8FAFC]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Card (Due Today)
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Accelerated Mastery Labs (#22-#28, #30) */}
      <MasteryLabsPanel
        flashcards={flashcards}
        mistakes={mistakes}
        clozeCards={clozeCards}
        todayIso={todayIso}
        onImportFlashcards={onImportFlashcards}
        onAddMistake={onAddMistake}
        onToggleMistakeResolved={onToggleMistakeResolved}
        onAddClozeCard={onAddClozeCard}
        onSlotExamBlocks={onSlotExamBlocks}
      />
    </div>
  );
};

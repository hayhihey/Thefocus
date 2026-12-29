import React, { useState } from 'react';
import { BookmarkPlus, Sparkles, Square, Volume2 } from 'lucide-react';
import type { Flashcard, LearningTrackId } from '../types';
import { speakStudyText, stopStudySpeech } from '../utils/soundscapes';

export interface SimplifiedConceptResult {
  conceptTitle: string;
  oneLineCore: string;
  plainExplanation: string;
  vividAnalogy: string;
  memoryHook: string;
  cheatSheetBullets: string[];
  flashcardFront: string;
  flashcardBack: string;
}

interface ConceptSimplifierCardProps {
  activeTrack: LearningTrackId;
  onSimplifyConcept: (
    concept: string,
    level: 'simple' | 'practitioner' | 'exam'
  ) => Promise<SimplifiedConceptResult>;
  onSaveFlashcard: (
    card: Omit<Flashcard, 'id' | 'repetitions' | 'intervalDays' | 'easeFactor' | 'dueDateIso'>
  ) => void;
}

const STARTER_RESULT: SimplifiedConceptResult = {
  conceptTitle: 'Volume of Distribution (Vd) & Half-Life',
  oneLineCore: 'Half-life depends on how widely a drug spreads in the body (Vd) divided by how fast organs clear it (CL).',
  plainExplanation:
    'Imagine pouring dye into a swimming pool with a drain at the bottom. A huge pool (high Vd) takes much longer to empty than a small bucket, and a clogged drain (low kidney/liver clearance) also doubles the time the dye stays inside.',
  vividAnalogy: 'Vd = size of the bathtub; Clearance (CL) = width of the drain pipe; Half-life = time to drain halfway.',
  memoryHook: 'Memory Hook: "0.693 Vets Clean" → t½ = (0.693 × Vd) / CL.',
  cheatSheetBullets: [
    'High Vd drugs hide in fat/tissues and are hard to dialyze out.',
    'If renal clearance drops by 50%, half-life doubles and maintenance dose must be cut in half.',
    'Steady state takes 4 to 5 half-lives regardless of the dose size.',
  ],
  flashcardFront: 'In the bathtub analogy for pharmacokinetics, what do Vd and Clearance represent?',
  flashcardBack: 'Vd is the size of the bathtub (how widely the drug distributes); Clearance is the drain rate (how fast organs remove it).',
};

export const ConceptSimplifierCard: React.FC<ConceptSimplifierCardProps> = ({
  activeTrack,
  onSimplifyConcept,
  onSaveFlashcard,
}) => {
  const [conceptInput, setConceptInput] = useState('');
  const [level, setLevel] = useState<'simple' | 'practitioner' | 'exam'>('simple');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SimplifiedConceptResult>(STARTER_RESULT);
  const [speaking, setSpeaking] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conceptInput.trim()) {
      setError('Type any tricky term, mechanism, or concept you want simplified.');
      return;
    }
    setLoading(true);
    setError(null);
    setSavedToast(false);
    try {
      const data = await onSimplifyConcept(conceptInput.trim(), level);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to simplify concept right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleReadAloud = () => {
    if (speaking) {
      stopStudySpeech();
      setSpeaking(false);
      return;
    }
    const text = `${result.conceptTitle}. ${result.oneLineCore}. ${result.plainExplanation}. Analogy: ${result.vividAnalogy}. ${result.memoryHook}`;
    const ok = speakStudyText(text, () => setSpeaking(false));
    if (ok) setSpeaking(true);
  };

  return (
    <section
      aria-label="Learn With Ease Concept Simplifier"
      className="rounded-xl border border-[#232B3D] bg-[#121722] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2636] pb-4">
        <div>
          <p className="text-xs font-medium text-[#38BDF8]">
            Learn With Ease · Zero-Jargon Breakdown + Memory Hook + Hands-Free Audio
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-[#F8FAFC]">
            60-Second Concept Simplifier & Mnemonic Builder
          </h2>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] p-1">
          {[
            { id: 'simple', label: "Like I'm 12" },
            { id: 'practitioner', label: 'Practitioner' },
            { id: 'exam', label: 'Exam Mastery' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={level === opt.id}
              onClick={() => setLevel(opt.id as typeof level)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                level === opt.id ? 'bg-[#232B3D] text-[#F8FAFC]' : 'text-[#8C9BB5] hover:text-[#E6ECF5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor="easy-concept-input" className="sr-only">
          Concept to simplify in 60 seconds
        </label>
        <input
          id="easy-concept-input"
          type="text"
          value={conceptInput}
          onChange={(e) => {
            setConceptInput(e.target.value);
            setError(null);
          }}
          placeholder='Stuck on anything? e.g., "OFDM Fresnel Zone", "Idgham vs Ikhfa", "RAAS Feedback", "Free Cash Flow"'
          className="min-w-0 flex-1 rounded-lg border border-[#232B3D] bg-[#0B0E14] px-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {loading ? 'Simplifying...' : 'Simplify & Build Hook'}
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-[#FCA5A5]">{error}</p>}

      {/* Output Clarity Card */}
      <div className="mt-5 rounded-lg border border-[#1E2636] bg-[#0B0E14] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">{result.conceptTitle}</h3>
            <p className="mt-1 text-xs font-medium text-[#E5A93C]">{result.oneLineCore}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReadAloud}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A354D] bg-[#171D2B] px-3 py-1.5 text-xs font-medium text-[#E6ECF5] hover:bg-[#1F293D] whitespace-nowrap"
            >
              {speaking ? (
                <>
                  <Square className="h-3 w-3 text-[#FCA5A5]" /> Stop Audio
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" /> Read Aloud
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                onSaveFlashcard({
                  trackId: activeTrack,
                  topic: result.conceptTitle,
                  front: result.flashcardFront,
                  back: result.flashcardBack,
                });
                setSavedToast(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#22C55E]/35 bg-[#22C55E]/10 px-3 py-1.5 text-xs font-medium text-[#86EFAC] hover:bg-[#22C55E]/20 whitespace-nowrap"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              {savedToast ? 'Saved to SM-2' : 'Save to SM-2'}
            </button>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">{result.plainExplanation}</p>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#1A2130] pt-4 md:grid-cols-2 text-xs">
          <div>
            <p className="font-semibold text-[#38BDF8]">Everyday Analogy</p>
            <p className="mt-1 leading-relaxed text-[#CBD5E1]">{result.vividAnalogy}</p>
            <p className="mt-2.5 font-semibold text-[#E5A93C]">{result.memoryHook}</p>
          </div>
          <div className="md:border-l md:border-[#1A2130] md:pl-4">
            <p className="font-semibold text-[#86EFAC]">80/20 Cheat Sheet</p>
            <ul className="mt-1 space-y-1 text-[#CBD5E1]">
              {result.cheatSheetBullets.map((b, i) => (
                <li key={i}>· {b}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

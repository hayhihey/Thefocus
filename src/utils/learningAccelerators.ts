import type { Flashcard, LearningTrackId, MistakeLogEntry } from '../types';

/**
 * #23 Exam Countdown & Reverse-Engineering Planner:
 * Slices a syllabus backward from an exam date into focused 25–45m daily blocks.
 */
export function buildExamReversePlan(params: {
  examName: string;
  examDateIso: string;
  todayIso: string;
  totalChapters: number;
  dailyMinutesCap: number;
}): {
  daysRemaining: number;
  chaptersPerDay: number;
  recommendedBlockMinutes: number;
  milestones: Array<{ phase: string; daysWindow: string; dailyGoal: string }>;
  firstDayBlocks: Array<{ title: string; durationMinutes: number; focusObjective: string }>;
} {
  const start = new Date(`${params.todayIso}T00:00:00Z`).getTime();
  const target = new Date(`${params.examDateIso}T00:00:00Z`).getTime();
  const daysRemaining = Math.max(1, Math.round((target - start) / 86400000));
  const studyDays = Math.max(1, Math.floor(daysRemaining * 0.8)); // Reserve final 20% for mock exams & SM-2
  const chaptersPerDay = Math.max(0.5, Math.round((params.totalChapters / studyDays) * 10) / 10);
  const recommendedBlockMinutes = Math.min(45, Math.max(25, Math.round(params.dailyMinutesCap / 2)));

  return {
    daysRemaining,
    chaptersPerDay,
    recommendedBlockMinutes,
    milestones: [
      {
        phase: 'Phase 1 · 80/20 Coverage',
        daysWindow: `Days 1–${studyDays}`,
        dailyGoal: `Cover ~${chaptersPerDay} chapter(s)/day + 3-min active recall flashcards`,
      },
      {
        phase: 'Phase 2 · Error-Log & Timed Mocks',
        daysWindow: `Final ${Math.max(1, daysRemaining - studyDays)} day(s)`,
        dailyGoal: 'Drill Mistake Notebook blind spots + full timed exam simulation',
      },
    ],
    firstDayBlocks: [
      {
        title: `${params.examName}: Ch. 1 Core 20% Pass`,
        durationMinutes: recommendedBlockMinutes,
        focusObjective: `Extract high-yield mechanisms, formulas, and exam traps for ${params.examName}.`,
      },
      {
        title: `${params.examName}: Timed Recall & Feynman Drill`,
        durationMinutes: Math.max(20, Math.min(30, recommendedBlockMinutes - 10)),
        focusObjective: 'Close notes and teach back chapter 1 concepts aloud + log blind spots.',
      },
    ],
  };
}

/**
 * #24 Anki Deck Import / Export (Anki-native Tab-Separated format)
 */
export function exportFlashcardsToAnkiTsv(cards: Flashcard[]): string {
  const header = '#separator:tab\n#html:false\n#tags column:3\n';
  const rows = cards.map((c) => {
    const front = c.front.replace(/\t|\r?\n/g, ' ');
    const back = c.back.replace(/\t|\r?\n/g, ' ');
    const tag = `FocusFlow::${c.trackId}`;
    return `${front}\t${back}\t${tag}`;
  });
  return header + rows.join('\n');
}

export function parseAnkiTsvImport(
  rawText: string,
  defaultTrack: LearningTrackId = 'custom'
): Array<{ trackId: LearningTrackId; topic: string; front: string; back: string }> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const out: Array<{ trackId: LearningTrackId; topic: string; front: string; back: string }> = [];
  for (const line of lines) {
    const parts = line.includes('\t') ? line.split('\t') : line.split('::');
    if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
      out.push({
        trackId: defaultTrack,
        topic: 'Anki Imported Deck',
        front: parts[0].trim(),
        back: parts[1].trim(),
      });
    }
  }
  return out;
}

/**
 * #30 Mastery Readiness Score per Learning Track (0-100)
 */
export function computeTrackMasteryScores(
  flashcards: Flashcard[],
  mistakes: MistakeLogEntry[]
): Array<{ trackId: LearningTrackId; label: string; score: number; cardCount: number; openMistakes: number }> {
  const tracks: Array<{ id: LearningTrackId; label: string }> = [
    { id: 'quran', label: "Qur'an & Islamic" },
    { id: 'pharmacy', label: 'Pharmacy & Clinical' },
    { id: 'hardware', label: 'Hardware & WiFi CSI' },
    { id: 'innovation', label: 'Innovation & TRIZ' },
    { id: 'finance', label: 'Finance & Strategy' },
    { id: 'leadership', label: 'Leadership' },
  ];

  return tracks.map((t) => {
    const cards = flashcards.filter((c) => c.trackId === t.id);
    const openMistakes = mistakes.filter((m) => m.trackId === t.id && !m.resolved).length;
    if (cards.length === 0) {
      return { trackId: t.id, label: t.label, score: 45, cardCount: 0, openMistakes };
    }
    const avgStability =
      cards.reduce((acc, c) => acc + Math.min(1, (c.intervalDays + 1) / 14) * (c.easeFactor / 2.5), 0) /
      cards.length;
    const rawScore = Math.round(40 + avgStability * 60 - openMistakes * 7);
    return {
      trackId: t.id,
      label: t.label,
      score: Math.max(15, Math.min(100, rawScore)),
      cardCount: cards.length,
      openMistakes,
    };
  });
}

/**
 * #32 Clinical Drug-Interaction & Renal-Dosing Simulator (Cockcroft-Gault CrCl)
 */
export function evaluateClinicalRegimen(params: {
  ageYears: number;
  weightKg: number;
  serumCreatinineMgDl: number;
  sex: 'male' | 'female';
  selectedDrugs: string[];
}): {
  crClMlMin: number;
  renalStage: string;
  dosingAdjustments: string[];
  interactions: Array<{ severity: 'major' | 'moderate'; pair: string; mechanism: string }>;
} {
  const rawCrCl =
    (((140 - params.ageYears) * params.weightKg) / (72 * Math.max(0.4, params.serumCreatinineMgDl))) *
    (params.sex === 'female' ? 0.85 : 1.0);
  const crClMlMin = Math.round(rawCrCl * 10) / 10;

  const renalStage =
    crClMlMin >= 90
      ? 'Normal (>=90 mL/min)'
      : crClMlMin >= 60
      ? 'Mild CKD G2 (60–89)'
      : crClMlMin >= 30
      ? 'Moderate CKD G3 (30–59)'
      : 'Severe CKD G4–G5 (<30)';

  const set = new Set(params.selectedDrugs);
  const dosingAdjustments: string[] = [];

  if (set.has('Metformin')) {
    if (crClMlMin < 30) dosingAdjustments.push('Metformin: CONTRAINDICATED (CrCl < 30 mL/min — lactic acidosis risk).');
    else if (crClMlMin < 45) dosingAdjustments.push('Metformin: Reduce max dose to 1000 mg/day; avoid initiating new therapy.');
  }
  if (set.has('Dapagliflozin (SGLT2i)') && crClMlMin < 25) {
    dosingAdjustments.push('Dapagliflozin: Do not initiate if eGFR/CrCl < 25 mL/min (may continue for cardiorenal benefit if already established).');
  }
  if (set.has('Enalapril (ACEi)') && crClMlMin < 30) {
    dosingAdjustments.push('Enalapril: Start at 2.5 mg/day and monitor K+ and SCr within 7–14 days.');
  }
  if (set.has('Bisoprolol (Beta-Blocker)') && crClMlMin < 20) {
    dosingAdjustments.push('Bisoprolol: Cap daily dose at 10 mg/day due to balanced 50% hepatic / 50% renal clearance.');
  }
  if (set.has('Gentamicin') && crClMlMin < 60) {
    dosingAdjustments.push('Gentamicin: Extend dosing interval to q36–48h and monitor trough (<1 mcg/mL) for nephrotoxicity.');
  }
  if (dosingAdjustments.length === 0) {
    dosingAdjustments.push('No major renal dose cut triggered for selected drugs at current CrCl.');
  }

  const interactions: Array<{ severity: 'major' | 'moderate'; pair: string; mechanism: string }> = [];
  if (set.has('Enalapril (ACEi)') && set.has('Ibuprofen (NSAID)')) {
    interactions.push({
      severity: 'major',
      pair: 'ACEi + NSAID',
      mechanism: 'Blunts afferent arteriolar vasodilation + efferent dilation -> acute drop in GFR & hyperkalemia ("Double Whammy").',
    });
  }
  if (set.has('Warfarin') && set.has('Ibuprofen (NSAID)')) {
    interactions.push({
      severity: 'major',
      pair: 'Warfarin + NSAID',
      mechanism: 'GI mucosal erosion + antiplatelet effect + CYP2C9 displacement markedly elevate major bleeding risk.',
    });
  }
  if (set.has('Bisoprolol (Beta-Blocker)') && set.has('Verapamil')) {
    interactions.push({
      severity: 'major',
      pair: 'Beta-Blocker + Verapamil',
      mechanism: 'Additive AV-node conduction blockade -> severe bradycardia, heart block, or hypotension.',
    });
  }
  if (set.has('Enalapril (ACEi)') && set.has('Dapagliflozin (SGLT2i)')) {
    interactions.push({
      severity: 'moderate',
      pair: 'ACEi + SGLT2i (Synergistic)',
      mechanism: 'Cardiorenal protective pairing; expect initial benign 3–5 mL/min hemodynamic GFR dip & counsel on volume hydration.',
    });
  }

  return { crClMlMin, renalStage, dosingAdjustments, interactions };
}

/**
 * #34 Interactive Financial Statement & 5-Year DCF Valuation Engine
 */
export function calculateDcfValuation(params: {
  currentFcfMillions: number;
  growthRatePct: number;
  discountRateWaccPct: number;
  terminalGrowthPct: number;
  sharesOutstandingMillions: number;
  netDebtMillions: number;
}): {
  projectedFcfs: number[];
  pvOfFcfs: number;
  pvOfTerminal: number;
  enterpriseValue: number;
  equityValue: number;
  intrinsicValuePerShare: number;
} {
  const g = params.growthRatePct / 100;
  const r = Math.max(0.03, params.discountRateWaccPct / 100);
  const tg = Math.min(r - 0.01, params.terminalGrowthPct / 100);

  const projectedFcfs: number[] = [];
  let pvOfFcfs = 0;
  let fcf = params.currentFcfMillions;

  for (let yr = 1; yr <= 5; yr++) {
    fcf = fcf * (1 + g);
    projectedFcfs.push(Math.round(fcf * 10) / 10);
    pvOfFcfs += fcf / (1 + r) ** yr;
  }

  const terminalVal = (fcf * (1 + tg)) / (r - tg);
  const pvOfTerminal = terminalVal / (1 + r) ** 5;
  const enterpriseValue = pvOfFcfs + pvOfTerminal;
  const equityValue = enterpriseValue - params.netDebtMillions;
  const intrinsicValuePerShare =
    params.sharesOutstandingMillions > 0 ? equityValue / params.sharesOutstandingMillions : 0;

  return {
    projectedFcfs,
    pvOfFcfs: Math.round(pvOfFcfs * 10) / 10,
    pvOfTerminal: Math.round(pvOfTerminal * 10) / 10,
    enterpriseValue: Math.round(enterpriseValue * 10) / 10,
    equityValue: Math.round(equityValue * 10) / 10,
    intrinsicValuePerShare: Math.round(intrinsicValuePerShare * 100) / 100,
  };
}

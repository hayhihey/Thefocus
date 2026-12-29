import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateQiblaDirection, getHijriDateInfo } from './islamicSuite';
import {
  evaluateBurnoutRisk,
  exportScheduleToIcs,
  parseIcsToFixedCommitments,
  rescueRemainingDayGoals,
} from './focusPower';
import {
  buildExamReversePlan,
  calculateDcfValuation,
  computeTrackMasteryScores,
  evaluateClinicalRegimen,
  exportFlashcardsToAnkiTsv,
  parseAnkiTsvImport,
} from './learningAccelerators';
import { decryptStateVault, encryptStateVault, exportObsidianMarkdownVault } from './vaultCrypto';
import { createInitialSeedState } from '../data/seedData';

test('Qibla bearing from Lagos, Nigeria points NE (~63 degrees) toward Makkah', () => {
  const lagos = calculateQiblaDirection(6.5244, 3.3792);
  assert.ok(lagos.bearingDegrees > 55 && lagos.bearingDegrees < 72, `Got ${lagos.bearingDegrees}`);
  assert.ok(lagos.distanceKm > 3800 && lagos.distanceKm < 4600);
});

test('Hijri calendar returns formatted Islamic date', () => {
  const info = getHijriDateInfo(new Date('2026-12-29T12:00:00Z'), 'Africa/Lagos');
  assert.ok(info.formatted.includes('AH'));
  assert.ok(info.year >= 1447);
});

test('Rescue My Day trims and preserves high-priority goals within remaining budget', () => {
  const seed = createInitialSeedState();
  const res = rescueRemainingDayGoals(seed.flexibleGoals, 70);
  assert.ok(res.rescuedCount >= 1);
  assert.equal(res.updatedGoals.length, seed.flexibleGoals.length);
});

test('Burnout Guard detects sleep debt and suggests 25/5 gentle sprint', () => {
  const high = evaluateBurnoutRisk(4.5, 120);
  assert.equal(high.level, 'high-risk');
  assert.equal(high.recommendedPreset, '25/5');
  const ok = evaluateBurnoutRisk(7.5, 90);
  assert.equal(ok.level, 'optimal');
});

test('Exam Reverse Planner computes study pace and Anki TSV round-trips cleanly', () => {
  const plan = buildExamReversePlan({
    examName: 'Pharmacology Finals',
    examDateIso: '2027-01-20',
    todayIso: '2026-12-29',
    totalChapters: 18,
    dailyMinutesCap: 90,
  });
  assert.equal(plan.daysRemaining, 22);
  assert.ok(plan.firstDayBlocks.length === 2);

  const seed = createInitialSeedState();
  const tsv = exportFlashcardsToAnkiTsv(seed.flashcards);
  const imported = parseAnkiTsvImport(tsv, 'pharmacy');
  assert.equal(imported.length, seed.flashcards.length);
});

test('Clinical simulator detects ACEi+NSAID interaction and Metformin renal contraindication', () => {
  const res = evaluateClinicalRegimen({
    ageYears: 76,
    weightKg: 60,
    serumCreatinineMgDl: 2.6,
    sex: 'female',
    selectedDrugs: ['Metformin', 'Enalapril (ACEi)', 'Ibuprofen (NSAID)'],
  });
  assert.ok(res.crClMlMin < 30);
  assert.ok(res.dosingAdjustments.some((d) => d.includes('CONTRAINDICATED')));
  assert.ok(res.interactions.some((i) => i.pair.includes('ACEi + NSAID')));
});

test('5-Year DCF Valuation & Track Mastery Scores produce sane outputs', () => {
  const dcf = calculateDcfValuation({
    currentFcfMillions: 100,
    growthRatePct: 12,
    discountRateWaccPct: 10,
    terminalGrowthPct: 3,
    sharesOutstandingMillions: 50,
    netDebtMillions: 200,
  });
  assert.equal(dcf.projectedFcfs.length, 5);
  assert.ok(dcf.intrinsicValuePerShare > 20);

  const seed = createInitialSeedState();
  const scores = computeTrackMasteryScores(seed.flashcards, []);
  assert.equal(scores.length, 6);
});

test('Two-Way .ics Calendar export/import & AES-GCM Encrypted Vault round-trip cleanly', async () => {
  const ics = exportScheduleToIcs(
    [
      {
        id: 'b1',
        sourceId: 's1',
        title: 'Ward Rounds',
        type: 'fixed',
        category: 'work',
        startMinutes: 540,
        endMinutes: 660,
        checklist: [],
        completed: false,
        isImmovable: true,
      },
    ],
    '2026-12-29'
  );
  const parsed = parseIcsToFixedCommitments(ics);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Ward Rounds');
  assert.equal(parsed[0].startMinutes, 540);

  const seed = createInitialSeedState();
  const encrypted = await encryptStateVault(seed, 'focusflow-pass-2026');
  const decrypted = await decryptStateVault(encrypted, 'focusflow-pass-2026');
  assert.equal(decrypted.prayerSettings.cityName, seed.prayerSettings.cityName);

  const md = exportObsidianMarkdownVault(seed);
  assert.ok(md.includes('FocusFlow AI — Obsidian / Notion Knowledge Export'));
});

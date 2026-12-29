// Domain-specific curated content for all 6 Learning Hub tracks (Classical Foundations + Modern Frontiers)

export interface QuranAyahItem {
  key: string;
  surah: string;
  ayahNumber: number;
  arabic: string;
  transliteration: string;
  translation: string;
  tajweedRules: { phrase: string; rule: string; explanation: string }[];
  rootWords: { word: string; root: string; meaning: string }[];
  classicalTafsir: string;
  modernReflection: string;
  targetReps: number;
}

export const QURAN_AYAHS: QuranAyahItem[] = [
  {
    key: '67:1',
    surah: 'Surah Al-Mulk',
    ayahNumber: 1,
    arabic: 'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    transliteration: 'Tabārakal-ladhī biyadihil-mulku wa huwa ‘alā kulli shay’in qadīr',
    translation: 'Blessed is He in whose hand is dominion, and He is over all things competent.',
    tajweedRules: [
      { phrase: 'تَبَارَكَ', rule: 'Madd Tabi‘i (2 counts)', explanation: 'Natural elongation on the alif after ba; maintain crisp open vowel.' },
      { phrase: 'شَيْءٍ قَدِيرٌ', rule: 'Ikhfa Haqiqi', explanation: 'Conceal the tanween before Qaf with a heavy (tafkheem) nasal ghunnah of 2 counts.' },
      { phrase: 'قَدِيرٌ', rule: 'Madd ‘Arid lis-Sukun', explanation: 'When stopping, stretch the ya 2, 4, or 6 counts with soft ra tarqeeq.' },
    ],
    rootWords: [
      { word: 'تَبَارَكَ', root: 'ب-ر-ك', meaning: 'Self-subsisting, overflowing permanence of blessing' },
      { word: 'الْمُلْكُ', root: 'م-ل-ك', meaning: 'Absolute sovereignty, ownership, and command' },
      { word: 'قَدِيرٌ', root: 'ق-د-ر', meaning: 'Measured, precise, omnipotent capability' },
    ],
    classicalTafsir: 'Ibn Kathir highlights that Allah opens Surah Al-Mulk by glorifying His own sovereign authority over all creation—nothing escapes His decree, whether hidden or manifest. This verse anchors tawakkul (reliance) in objective reality.',
    modernReflection: 'In a hyper-optimized productivity era where humans obsess over controlling every variable, Al-Mulk 67:1 re-centers executive calm: execute your causes with excellence, while recognizing ultimate outcomes rest in Sovereign Hands.',
    targetReps: 10,
  },
  {
    key: '67:2',
    surah: 'Surah Al-Mulk',
    ayahNumber: 2,
    arabic: 'الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ الْعَزِيزُ الْغَفُورُ',
    transliteration: 'Alladhī khalaqal-mawta wal-ḥayāta liyabluwakum ayyukum aḥsanu ‘amalā, wa huwal-‘Azīzul-Ghafūr',
    translation: 'He who created death and life to test you as to which of you is best in deed — and He is the Exalted in Might, the Forgiving.',
    tajweedRules: [
      { phrase: 'لِيَبْلُوَكُمْ', rule: 'Qalqalah Sughra', explanation: 'Slight echoing bounce on the sakin ba (بْ) in the middle of the word.' },
      { phrase: 'عَمَلًا ۚ وَهُوَ', rule: 'Idgham bi-Ghunnah', explanation: 'If continuing without stopping, merge tanween into waw with 2-count nasalization.' },
    ],
    rootWords: [
      { word: 'لِيَبْلُوَكُمْ', root: 'ب-ل-و', meaning: 'To test, assay, and reveal true mettle' },
      { word: 'أَحْسَنُ', root: 'ح-س-ن', meaning: 'Most excellent in quality, sincerity, and precision (not merely highest quantity)' },
      { word: 'عَمَلًا', root: 'ع-م-ل', meaning: 'Purposeful action and sustained work' },
    ],
    classicalTafsir: 'Al-Fudayl ibn ‘Iyad (quoted by Ibn Kathir) explains "Ahsanu ‘Amala" (best in deed) means the most sincere (khalis) and the most correct/aligned with prophetic guidance (sawab)—quality over sheer volume.',
    modernReflection: 'Directly mirrors first-principles mastery: deep, high-sincerity, well-directed effort ("ahsanu ‘amala") beats mindless busyness ("aktharu ‘amala"). Finite time ("death" mentioned before "life") sharpens urgency.',
    targetReps: 10,
  },
  {
    key: '67:3',
    surah: 'Surah Al-Mulk',
    ayahNumber: 3,
    arabic: 'الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِي خَلْقِ الرَّحْمَٰنِ مِن تَفَاوُتٍ',
    transliteration: 'Alladhī khalaqa sab‘a samāwātin ṭibāqā, mā tarā fī khalqir-Raḥmāni min tafāwut',
    translation: 'Who created seven heavens in layers. You do not see in the creation of the Most Merciful any inconsistency.',
    tajweedRules: [
      { phrase: 'سَبْعَ', rule: 'Qalqalah Sughra', explanation: 'Crisp echo on sakin ba.' },
      { phrase: 'مِن تَفَاوُتٍ', rule: 'Ikhfa Haqiqi', explanation: 'Light nasal concealment of nun sakinah before ta.' },
    ],
    rootWords: [
      { word: 'طِبَاقًا', root: 'ط-ب-ق', meaning: 'Perfectly stacked, harmonious layers' },
      { word: 'تَفَاوُتٍ', root: 'ف-و-ت', meaning: 'Discrepancy, flaw, fracture, or imbalance' },
    ],
    classicalTafsir: 'Ibn Kathir notes that the heavens are layered in flawless architectural harmony without pillars or fractures, inviting repeated empirical observation.',
    modernReflection: 'A direct Qur’anic call to empirical scientific inquiry—observing cosmos, biology, and physics reveals lawful symmetry and zero structural contradictions.',
    targetReps: 10,
  },
];

export interface DrugMatrixRow {
  drugClass: string;
  prototype: string;
  mechanism: string;
  pkProfile: string;
  keyAdverseEffects: string;
  classicalRef: string;
  modernFrontier: string;
}

export const PHARMACY_DRUG_MATRIX: DrugMatrixRow[] = [
  {
    drugClass: 'Beta-1 Selective Blockers',
    prototype: 'Bisoprolol / Metoprolol Succinate',
    mechanism: 'Competitive β1-adrenergic antagonism -> ↓ Gs -> ↓ adenylyl cyclase -> ↓ cAMP -> ↓ SA/AV nodal firing & renin release.',
    pkProfile: 'Bisoprolol: 50% renal / 50% hepatic balanced clearance, t½ 10–12h. Metoprolol: CYP2D6 hepatic, high lipophilicity.',
    keyAdverseEffects: 'Bradycardia, AV block, masked hypoglycemia symptoms, fatigue (avoid abrupt withdrawal -> receptor upregulation).',
    classicalRef: 'Goodman & Gilman Ch. 12: Autonomic Pharmacology',
    modernFrontier: 'Precision CYP2D6 pharmacogenomics & early uptitration in HFrEF quadruple guideline-directed therapy.',
  },
  {
    drugClass: 'SGLT2 Inhibitors',
    prototype: 'Empagliflozin / Dapagliflozin',
    mechanism: 'Blocks proximal renal tubule SGLT2 -> glycosuria + natriuresis -> restores tubuloglomerular feedback -> lowers intraglomerular pressure.',
    pkProfile: 'Oral bioavailability ~78%, glucuronidation (UGT2B7/1A9), t½ ~12.4h, minimal CYP drug-drug interactions.',
    keyAdverseEffects: 'Genital mycotic infections, volume depletion, rare euglycemic DKA (hold 3–4 days pre-surgery).',
    classicalRef: 'Katzung Ch. 41: Pancreatic Hormones & Antidiabetic Drugs',
    modernFrontier: 'Foundational pillar across HFrEF, HFpEF, and CKD regardless of diabetes status; additive synergy with finerenone.',
  },
  {
    drugClass: 'Direct Oral Anticoagulants (Factor Xa)',
    prototype: 'Apixaban / Rivaroxaban',
    mechanism: 'Direct, reversible inhibition of free and clot-bound Factor Xa -> halts prothrombin-to-thrombin burst.',
    pkProfile: 'Apixaban: ~27% renal clearance (safest in CKD), CYP3A4 + P-gp substrate, t½ ~12h.',
    keyAdverseEffects: 'GI/intracranial bleeding (lower ICH than warfarin); reversal via Andexanet alfa or 4-factor PCC.',
    classicalRef: 'BNF Section 2.8.2 & Goodman & Gilman Blood Coagulation',
    modernFrontier: 'Factor XI/XIa inhibitors (abelacimab, asundexian) in late-stage trials aiming to uncouple thrombosis from hemostasis.',
  },
  {
    drugClass: 'ARNI (Neprilysin + AT1 Blocker)',
    prototype: 'Sacubitril / Valsartan',
    mechanism: 'Sacubitril inhibits neprilysin (preserving ANP/BNP vasodilators) while Valsartan blocks AT1 receptor (curbing RAAS remodeling).',
    pkProfile: 'Prodrug converted by esterases to LBQ657 (renal elimination); requires 36h washout after ACEi.',
    keyAdverseEffects: 'Hypotension, hyperkalemia, angioedema (contraindicated with concurrent ACEi).',
    classicalRef: 'Katzung Cardiovascular Vasodilators & RAAS Physiology',
    modernFrontier: 'First-line HFrEF de-novo initiation in hospitalized stabilized patients reducing CV mortality by 20% vs enalapril.',
  },
];

export interface ClinicalVignette {
  id: string;
  title: string;
  caseSummary: string;
  question: string;
  options: { id: string; label: string; isCorrect: boolean; rationale: string }[];
}

export const PHARMACY_VIGNETTES: ClinicalVignette[] = [
  {
    id: 'vig-1',
    title: 'HFrEF + Moderate COPD Beta-Blocker Selection',
    caseSummary: 'A 66-year-old man with HFrEF (LVEF 32%), moderate COPD, and Stage 3 CKD (eGFR 42 mL/min) is stable on lisinopril and dapagliflozin. Resting HR is 82 bpm, BP 126/78 mmHg.',
    question: 'Which agent is the optimal evidence-based addition per BNF & Goodman & Gilman first principles?',
    options: [
      { id: 'a', label: 'Propranolol 40 mg BID', isCorrect: false, rationale: 'Non-selective β1/β2 blockade risks severe bronchospasm in COPD and lacks HFrEF mortality trial backing.' },
      { id: 'b', label: 'Bisoprolol 1.25 mg once daily (titrate slowly)', isCorrect: true, rationale: 'Highly β1-selective (safe in stable COPD), proven HFrEF mortality reduction (CIBIS-II), and balanced 50/50 hepatic/renal clearance.' },
      { id: 'c', label: 'Atenolol 50 mg once daily', isCorrect: false, rationale: 'Purely renally cleared (accumulates in CKD) and lacks randomized mortality benefit in HFrEF.' },
    ],
  },
  {
    id: 'vig-2',
    title: 'ACEi to ARNI Transition Safety',
    caseSummary: 'A patient taking Enalapril 10 mg BID is being switched to Sacubitril/Valsartan due to persistent NYHA Class II symptoms.',
    question: 'What mandatory pharmacokinetic safety rule must the pharmacist enforce?',
    options: [
      { id: 'a', label: 'Start ARNI immediately 4 hours after last Enalapril dose', isCorrect: false, rationale: 'Dual inhibition of ACE and neprilysin causes dangerous bradykinin accumulation and life-threatening angioedema.' },
      { id: 'b', label: 'Enforce a strict 36-hour washout period after last ACEi dose', isCorrect: true, rationale: 'Allows active enalaprilat clearance so bradykinin degradation pathways recover before neprilysin inhibition begins.' },
      { id: 'c', label: 'Double the potassium supplement during week 1', isCorrect: false, rationale: 'Both RAAS agents elevate serum K+; doubling potassium risks fatal hyperkalemia.' },
    ],
  },
];

// Track 3: Hardware & Embedded Systems — Including Complete WiFi CSI Motion Tracking Engineering Blueprint
export interface HardwareBomRow {
  component: string;
  spec: string;
  role: string;
  qty: number;
  unitCostUsd: number;
}

export const WIFI_CSI_BOM: HardwareBomRow[] = [
  { component: 'ESP32-S3 DevKitC-1 (or ESP32-C6)', spec: 'Dual-core 240MHz, 802.11 b/g/n/ax, native CSI callback API', role: '1x WiFi Transmitter (or existing router) + 1–2x CSI Receivers', qty: 2, unitCostUsd: 10 },
  { component: 'External 2.4 GHz 5dBi RP-SMA Antenna + IPEX Pigtail', spec: 'Omnidirectional or directional high-gain RF front-end', role: 'Improves Signal-to-Noise Ratio (SNR) and through-wall stability', qty: 2, unitCostUsd: 5 },
  { component: 'USB-C Data Cables + 5V 2A Low-Noise Power Supply', spec: 'Shielded cable, low voltage ripple', role: 'Stable RF oscillator power + high-speed UART serial logging (921600 baud)', qty: 2, unitCostUsd: 4 },
  { component: 'Host Compute Node (Existing Laptop or Raspberry Pi 4 / Zero 2 W)', spec: 'Python 3.11 + NumPy + SciPy + Scikit-Learn', role: 'Real-time DSP filtering, variance/Doppler extraction & motion dashboard', qty: 1, unitCostUsd: 45 },
  { component: 'Optional: 3D-Printed Enclosure & 0.96" OLED Display', spec: 'ABS/PLA non-metallic case (never metal—blocks RF)', role: 'Clean mounting at 1.2m wall height without attenuating WiFi', qty: 1, unitCostUsd: 8 },
];

export interface HardwareGlossaryItem {
  term: string;
  plainEnglish: string;
  technicalNote: string;
}

export const WIFI_CSI_GLOSSARY: HardwareGlossaryItem[] = [
  { term: 'CSI (Channel State Information)', plainEnglish: 'A high-resolution X-ray of how WiFi radio waves bent, bounced, and weakened on their trip from transmitter to receiver.', technicalNote: 'Complex vector H(f) containing Amplitude |H| and Phase ∠H for every OFDM subcarrier.' },
  { term: 'RSSI vs. CSI', plainEnglish: 'RSSI is like measuring the total brightness of a room with one number. CSI is like getting a 64-color prism spectrum—so even a chest breathing 1 cm shows up clearly.', technicalNote: 'RSSI averages across the entire 20 MHz channel, cancelling fine multipath shifts.' },
  { term: 'OFDM Subcarriers', plainEnglish: 'Instead of sending WiFi on one wide highway, the radio splits the signal into 52–64 narrow parallel lanes (subcarriers) that each react uniquely to movement.', technicalNote: '20 MHz 802.11n HT20 carries 52 data + 4 pilot subcarriers spaced 312.5 kHz apart.' },
  { term: 'Multipath Propagation', plainEnglish: 'Radio waves act like ripples in a pool—some travel straight, others bounce off walls, furniture, and your body. When you move, the ripples interfere differently.', technicalNote: 'Superposition of Line-of-Sight (LoS) and Non-Line-of-Sight (NLoS) delayed paths.' },
  { term: 'Fresnel Zone', plainEnglish: 'An invisible football-shaped sensitivity zone stretching between the WiFi sender and receiver. Crossing its center produces the strongest motion ripple.', technicalNote: 'First Fresnel radius r₁ = 0.5 · √(λ · d); at 2.4 GHz (λ ≈ 12.5 cm) and 4m distance, r₁ ≈ 0.35m.' },
  { term: 'Butterworth Bandpass Filter', plainEnglish: 'A mathematical sieve that throws away slow room-temperature drift (<0.2 Hz) and high-frequency electrical static (>15 Hz), keeping only human breathing and footsteps.', technicalNote: '4th-order zero-phase IIR filter via scipy.signal.butter + filtfilt.' },
  { term: 'Hampel Filter', plainEnglish: 'A smart spike remover that spots random WiFi glitch packets and replaces them with the calm local median.', technicalNote: 'Rolling median ± 3·MAD outlier rejection across each subcarrier time series.' },
  { term: 'Doppler Shift / Variance', plainEnglish: 'Just like an ambulance siren changes pitch as it moves, walking speeds shift WiFi wave frequency slightly—raising signal energy variance across subcarriers.', technicalNote: 'Moving-window variance or Short-Time Fourier Transform (STFT) spectrogram.' },
];

export const HARDWARE_PINOUT_CHECKLIST = [
  { id: 'hw-chk-1', label: 'Confirm 3.3V logic rails & decoupling capacitors (100nF ceramic + 10uF bulk) near ESP32-S3 VDD pins' },
  { id: 'hw-chk-2', label: 'Place TX and RX nodes 2.5m–5m apart at chest height (1.1m–1.3m) keeping clear of metal cabinets' },
  { id: 'hw-chk-3', label: 'Set UART baud rate to 921600 bps so 100 Hz CSI frames never drop bytes over serial' },
  { id: 'hw-chk-4', label: 'Lock WiFi to fixed 20 MHz channel (e.g., Ch 6) with static TX power to eliminate auto-gain jumps' },
  { id: 'hw-chk-5', label: 'Verify baseline empty-room CSI variance floor for 60 seconds before setting motion threshold' },
  { id: 'hw-chk-6', label: 'Measure ground continuity & confirm external antenna IPEX connector clicks flush (never transmit open-load)' },
];

export const HARDWARE_TROUBLESHOOT_TREE: Record<
  string,
  { symptom: string; rootCauses: string[]; diagnosticStep: string; fix: string }
> = {
  'no-csi': {
    symptom: 'Serial monitor prints zero CSI packets',
    rootCauses: ['Promiscuous/CSI callback not registered in esp_wifi_set_csi_rx_cb()', 'TX node not emitting periodic ping/beacon frames', 'Channel mismatch between TX and RX'],
    diagnosticStep: 'Check esp_wifi_get_channel() on both boards and confirm ICMP ping or ESP-NOW broadcast rate >= 50 Hz.',
    fix: 'Enable CONFIG_ESP_WIFI_CSI_ENABLED=y in sdkconfig, lock both boards to Channel 6, and send 100 Hz ESP-NOW dummy frames.',
  },
  'noisy-false': {
    symptom: 'Motion triggers randomly in an empty room',
    rootCauses: ['Automatic Gain Control (AGC) jumping on RX', 'Spinning ceiling fan or neighbor router interference', 'No Hampel spike filter before variance'],
    diagnosticStep: 'Plot raw subcarrier amplitude vs. mean-normalized amplitude across 52 subcarriers.',
    fix: 'Normalize each CSI packet by its L2 norm (cancels AGC jumps), apply Hampel outlier rejection, and use a 0.3–12 Hz Butterworth bandpass.',
  },
  'weak-wall': {
    symptom: 'Detection fails behind drywall or brick wall',
    rootCauses: ['PCB meander antenna polarization loss', 'Nodes placed too close to floor/metal studs', 'Packet rate too slow (<20 Hz)'],
    diagnosticStep: 'Inspect median SNR/RSSI (target > -72 dBm) and Fresnel clearance.',
    fix: 'Switch to ESP32-S3-WROOM-1U with external 5dBi antennas vertically polarized, and bump ESP-NOW packet rate to 100 Hz.',
  },
};

// Track 4: Innovation & First-Principles Engineering (TRIZ Matrix)
export interface TrizPair {
  improving: string;
  worsening: string;
  principles: { number: number; name: string; explanation: string; modernExample: string }[];
}

export const TRIZ_MATRIX: TrizPair[] = [
  {
    improving: 'Speed / Response Latency',
    worsening: 'Power Consumption / Battery',
    principles: [
      { number: 19, name: 'Periodic Action', explanation: 'Replace continuous high-power polling with pulsed duty-cycled bursts.', modernExample: 'Wake-on-RF BLE beacons & ESP32 ULP coprocessor waking main CPU only on motion threshold.' },
      { number: 35, name: 'Parameter Changes', explanation: 'Change quantization or precision dynamically based on context.', modernExample: 'INT8/INT4 quantized TinyML edge models running 4x faster at 1/5th energy.' },
    ],
  },
  {
    improving: 'Measurement Accuracy',
    worsening: 'Hardware Cost / Complexity',
    principles: [
      { number: 25, name: 'Self-Service / Existing Signals', explanation: 'Repurpose ambient infrastructure already present in the environment.', modernExample: 'WiFi CSI motion tracking replacing $400 LiDAR/camera arrays with ambient 2.4 GHz radio reflections.' },
      { number: 24, name: 'Intermediary', explanation: 'Use software calibration or mathematical transforms instead of tighter mechanical tolerances.', modernExample: 'Computational photography & Kalman sensor fusion turning $2 MEMS IMUs into precise trackers.' },
    ],
  },
  {
    improving: 'Retention / Learning Velocity',
    worsening: 'Available Time',
    principles: [
      { number: 2, name: 'Taking Out (Pareto Extraction)', explanation: 'Separate the vital 20% load-bearing principles from the 80% boilerplate.', modernExample: 'Dual-track Classical + Modern deconstruction paired with 3-minute SM-2 active recall drills.' },
      { number: 10, name: 'Preliminary Action', explanation: 'Pre-schedule review intervals automatically before forgetting occurs.', modernExample: 'Auto-slotted 1d / 3d / 7d / 21d spaced repetition alarms anchored between daily commitments.' },
    ],
  },
];

// Track 6: Leadership & Negotiation Scenarios
export interface LeadershipScenario {
  id: string;
  title: string;
  context: string;
  classicalPrinciple: string;
  modernFramework: string;
  prompt: string;
}

export const LEADERSHIP_SCENARIOS: LeadershipScenario[] = [
  {
    id: 'neg-1',
    title: 'Scope Creep Before a Fixed Launch Deadline',
    context: 'A senior stakeholder asks 4 days before launch to add two unverified features while refusing to move the launch date or add engineering capacity.',
    classicalPrinciple: 'Sun Tzu & Ibn Khaldun: Never fight on unfavorable terrain; force tradeoffs into the open so constraints dictate choices.',
    modernFramework: 'Voss Tactical Empathy + Calibrated "How" Questions + Clear Tradeoff Matrix.',
    prompt: 'Draft your 3-sentence response that validates the stakeholder’s goal without absorbing hidden risk.',
  },
  {
    id: 'neg-2',
    title: 'Vendor Hardware Pricing Renegotiation',
    context: 'Your PCB assembly supplier raised unit cost by 18% citing component lead times. You have a secondary vendor quote at +5% with a 1-week longer lead time.',
    classicalPrinciple: 'Know your reserve strength (BATNA) before speaking; calm silence carries more weight than threats.',
    modernFramework: 'Principled Negotiation (Fisher & Ury) — anchor on objective market benchmarks + multi-quarter volume commitment.',
    prompt: 'Draft your opening counter-proposal leveraging your BATNA while preserving a long-term supplier relationship.',
  },
];

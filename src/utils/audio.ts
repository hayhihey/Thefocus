// Pure Web Audio API chime & Hijazi-inspired Adhan alert synthesizer (zero external audio dependencies)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playToneSequence(mode: 'adhan' | 'chime' | 'wrapup' | 'tick') {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Distinct gentle harmonic patterns
  const patterns: Record<typeof mode, Array<{ freq: number; delay: number; duration: number; gain: number }>> = {
    adhan: [
      { freq: 293.66, delay: 0.0, duration: 0.55, gain: 0.14 }, // D4
      { freq: 349.23, delay: 0.45, duration: 0.55, gain: 0.14 }, // F4
      { freq: 392.0, delay: 0.9, duration: 0.75, gain: 0.16 }, // G4
      { freq: 349.23, delay: 1.55, duration: 0.5, gain: 0.12 }, // F4
      { freq: 329.63, delay: 2.0, duration: 0.85, gain: 0.12 }, // E4
    ],
    chime: [
      { freq: 523.25, delay: 0.0, duration: 0.35, gain: 0.12 }, // C5
      { freq: 659.25, delay: 0.2, duration: 0.45, gain: 0.12 }, // E5
      { freq: 783.99, delay: 0.4, duration: 0.6, gain: 0.1 }, // G5
    ],
    wrapup: [
      { freq: 587.33, delay: 0.0, duration: 0.3, gain: 0.1 },
      { freq: 440.0, delay: 0.25, duration: 0.55, gain: 0.1 },
    ],
    tick: [{ freq: 660, delay: 0.0, duration: 0.08, gain: 0.05 }],
  };

  for (const note of patterns[mode]) {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = mode === 'adhan' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    gainNode.gain.setValueAtTime(0.0001, now + note.delay);
    gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.04);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.duration + 0.05);
  }
}

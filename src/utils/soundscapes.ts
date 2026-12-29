// Pure Web Audio API Focus Soundscape Engine (offline-first, zero external media files)

export type SoundscapeId = 'off' | 'brown-noise' | 'soft-rain' | 'gamma-40hz' | 'warm-library';

export const SOUNDSCAPE_OPTIONS: Array<{
  id: SoundscapeId;
  label: string;
  shortDesc: string;
}> = [
  { id: 'off', label: 'Silence', shortDesc: 'Audio off' },
  { id: 'brown-noise', label: 'Deep Brown Noise', shortDesc: 'Masks sudden distractions' },
  { id: 'soft-rain', label: 'Soft Rain', shortDesc: 'Calm filtered rainfall' },
  { id: 'gamma-40hz', label: '40 Hz Study Pulse', shortDesc: 'Subtle binaural focus beat' },
  { id: 'warm-library', label: 'Library Warmth', shortDesc: 'Gentle low room hum' },
];

class FocusSoundscapeController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private currentId: SoundscapeId = 'off';
  private volume = 0.28;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) {
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public stop() {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeNodes = [];
    this.currentId = 'off';
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public getCurrentId(): SoundscapeId {
    return this.currentId;
  }

  public play(id: SoundscapeId) {
    this.stop();
    if (id === 'off') return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.currentId = id;

    if (id === 'gamma-40hz') {
      // Gentle 200 Hz left + 240 Hz right carrier -> 40 Hz binaural focus pulse
      const merger = ctx.createChannelMerger(2);
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      const g = ctx.createGain();
      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.value = 200;
      oscR.frequency.value = 240;
      g.gain.value = 0.22;

      oscL.connect(merger, 0, 0);
      oscR.connect(merger, 0, 1);
      merger.connect(g);
      g.connect(this.masterGain);
      oscL.start();
      oscR.start();
      this.activeNodes.push(oscL, oscR, merger, g);
      return;
    }

    // Generate 3-second seamless noise buffer
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (id === 'brown-noise' || id === 'warm-library') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }
    } else {
      // Pink-ish noise for soft rain
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    if (id === 'brown-noise') {
      filter.type = 'lowpass';
      filter.frequency.value = 340;
    } else if (id === 'warm-library') {
      filter.type = 'lowpass';
      filter.frequency.value = 180;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.65;
    }

    src.connect(filter);
    filter.connect(this.masterGain);
    src.start();
    this.activeNodes.push(src, filter);
  }
  public playLayeredMix(volumes: {
    brown: number;
    rain: number;
    gamma: number;
    library: number;
  }) {
    this.stop();
    const total = volumes.brown + volumes.rain + volumes.gamma + volumes.library;
    if (total <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.currentId = 'brown-noise';

    const makeNoise = (isBrown: boolean, freq: number, type: BiquadFilterType, vol: number) => {
      if (vol <= 0.01 || !this.masterGain) return;
      const bufLen = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufLen; i++) {
        const w = Math.random() * 2 - 1;
        last = isBrown ? (last + 0.02 * w) / 1.02 : w * 0.25;
        d[i] = isBrown ? last * 3.0 : last;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = type;
      filt.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = vol * 0.6;
      src.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      src.start();
      this.activeNodes.push(src, filt, g);
    };

    makeNoise(true, 340, 'lowpass', volumes.brown);
    makeNoise(false, 1100, 'bandpass', volumes.rain);
    makeNoise(true, 175, 'lowpass', volumes.library);

    if (volumes.gamma > 0.01) {
      const merger = ctx.createChannelMerger(2);
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      const g = ctx.createGain();
      oscL.frequency.value = 200;
      oscR.frequency.value = 240;
      g.gain.value = volumes.gamma * 0.25;
      oscL.connect(merger, 0, 0);
      oscR.connect(merger, 0, 1);
      merger.connect(g);
      g.connect(this.masterGain);
      oscL.start();
      oscR.start();
      this.activeNodes.push(oscL, oscR, merger, g);
    }
  }
}

export const soundscapeEngine = new FocusSoundscapeController();

/**
 * #4 Authentic Regional Adhan Audio Profiles (synthesized Maqam harmonic cadences)
 */
export function playAdhanProfile(profile: 'makkah' | 'madinah' | 'alaqsa' | 'chime' = 'makkah'): void {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  const melodies: Record<string, number[]> = {
    makkah: [293.66, 311.13, 369.99, 392.0, 369.99, 311.13, 293.66], // Maqam Hijaz
    madinah: [329.63, 392.0, 440.0, 392.0, 349.23, 329.63],
    alaqsa: [293.66, 329.63, 349.23, 392.0, 349.23, 293.66],
    chime: [440.0, 554.37, 659.25],
  };

  try {
    const ctx = new Ctx();
    const notes = melodies[profile] || melodies.makkah;
    let t = ctx.currentTime + 0.04;
    for (const freq of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = profile === 'chime' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.56);
      t += 0.34;
    }
  } catch {
    // Ignore autoplay restriction
  }
}

/**
 * Speaks study text aloud using Web Speech Synthesis for effortless hands-free review.
 */
export function speakStudyText(text: string, onDone?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 0.98;
  utter.pitch = 1.0;
  if (onDone) {
    utter.onend = onDone;
    utter.onerror = onDone;
  }
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopStudySpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

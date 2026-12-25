// Synthesized Web Audio API sound effects & subtle haptics (zero external assets).

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration errors
  }
}

interface ToneSpec {
  freq: number;
  endFreq?: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

function playTones(tones: ToneSpec[]): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = t.type ?? 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      if (t.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, t.endFreq), now + t.start + t.duration);
      }

      const peak = t.gain ?? 0.08;
      gainNode.gain.setValueAtTime(0.0001, now + t.start);
      gainNode.gain.linearRampToValueAtTime(peak, now + t.start + 0.015);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + t.start + t.duration);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.duration + 0.02);
    }
  } catch {
    // Ignore Web Audio errors silently
  }
}

export function playCorrectSound(enabled: boolean): void {
  if (!enabled) return;
  playTones([
    { freq: 587.33, start: 0, duration: 0.14, type: 'triangle', gain: 0.09 },
    { freq: 880, start: 0.09, duration: 0.24, type: 'triangle', gain: 0.1 },
  ]);
  vibrate(25);
}

export function playWrongSound(enabled: boolean): void {
  if (!enabled) return;
  playTones([
    { freq: 240, endFreq: 190, start: 0, duration: 0.16, type: 'sawtooth', gain: 0.05 },
    { freq: 185, endFreq: 150, start: 0.12, duration: 0.2, type: 'sawtooth', gain: 0.045 },
  ]);
  vibrate([35, 30, 35]);
}

export function playPackOpenSound(enabled: boolean): void {
  if (!enabled) return;
  playTones([
    { freq: 280, endFreq: 760, start: 0, duration: 0.34, type: 'sine', gain: 0.08 },
    { freq: 420, endFreq: 1140, start: 0.04, duration: 0.3, type: 'triangle', gain: 0.055 },
  ]);
  vibrate([20, 25, 35]);
}

export function playCardRevealSound(enabled: boolean, isNew: boolean): void {
  if (!enabled) return;
  if (isNew) {
    playTones([
      { freq: 523.25, start: 0, duration: 0.18, type: 'triangle', gain: 0.09 },
      { freq: 659.25, start: 0.08, duration: 0.2, type: 'triangle', gain: 0.09 },
      { freq: 783.99, start: 0.16, duration: 0.24, type: 'triangle', gain: 0.095 },
      { freq: 1046.5, start: 0.24, duration: 0.42, type: 'sine', gain: 0.11 },
    ]);
    vibrate([30, 25, 45]);
  } else {
    playTones([
      { freq: 523.25, start: 0, duration: 0.16, type: 'triangle', gain: 0.08 },
      { freq: 783.99, start: 0.08, duration: 0.28, type: 'sine', gain: 0.085 },
    ]);
    vibrate(30);
  }
}

export function playRerollSound(enabled: boolean): void {
  if (!enabled) return;
  playTones([
    { freq: 440, endFreq: 660, start: 0, duration: 0.12, type: 'sine', gain: 0.07 },
    { freq: 660, endFreq: 990, start: 0.1, duration: 0.18, type: 'triangle', gain: 0.075 },
  ]);
  vibrate(20);
}

export function playCalcPasteSound(enabled: boolean): void {
  if (!enabled) return;
  playTones([
    { freq: 720, endFreq: 920, start: 0, duration: 0.08, type: 'sine', gain: 0.065 },
  ]);
  vibrate(18);
}

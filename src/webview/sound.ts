/**
 * Optional, synthesised sound effects (WebAudio). Off by default; never essential.
 */
export type SoundName = 'click' | 'success' | 'error' | 'reward' | 'levelup' | 'boot';

let enabled = false;
let ctx: AudioContext | null = null;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function tone(freq: number, start: number, duration: number, type: OscillatorType, gain = 0.05): void {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  amp.gain.setValueAtTime(0, ctx.currentTime + start);
  amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.02);
}

export function playSound(name: SoundName): void {
  if (!enabled) return;
  try {
    ctx ??= new AudioContext();
    switch (name) {
      case 'click':
        tone(880, 0, 0.05, 'square', 0.02);
        break;
      case 'success':
        tone(660, 0, 0.09, 'triangle');
        tone(990, 0.08, 0.14, 'triangle');
        break;
      case 'error':
        tone(220, 0, 0.12, 'sawtooth', 0.03);
        tone(180, 0.1, 0.16, 'sawtooth', 0.03);
        break;
      case 'reward':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.16, 'triangle', 0.045));
        break;
      case 'levelup':
        [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.06, 0.22, 'square', 0.03));
        break;
      case 'boot':
        tone(110, 0, 0.4, 'sine', 0.05);
        tone(220, 0.15, 0.3, 'sine', 0.03);
        break;
    }
  } catch {
    /* audio unavailable */
  }
}

import type { Sound } from './blocks';

let ctx: AudioContext | null = null;

export function unlockAudio() {
  ctx ??= new AudioContext();
  void ctx.resume();
}

const PITCH: Record<Sound, number> = { soft: 700, hard: 1800, wood: 420, wet: 1100 };

/** Short filtered noise burst, synthesised on the fly. */
export function playSound(sound: Sound, placing = false) {
  if (!ctx) return;
  const length = placing ? 0.08 : 0.18;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = sound === 'wet' ? 'bandpass' : 'lowpass';
  filter.frequency.value = PITCH[sound] * (0.85 + Math.random() * 0.3);
  const gain = ctx.createGain();
  gain.gain.value = 0.45;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

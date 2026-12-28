import type { Layer } from './sounds.ts';

const SILENT = 0.0008;
const ATTACK_SECONDS = 0.01;
const VIBRATO = { hz: 6.5, depth: 4 };
const NOISE_SECONDS = 2;

export function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * NOISE_SECONDS, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

function glide(param: AudioParam, points: readonly number[], [start, seconds]: readonly [number, number]): void {
  points.forEach((value, i) => {
    const at = start + (seconds * i) / Math.max(1, points.length - 1);
    if (i === 0) param.setValueAtTime(value, at);
    else param.linearRampToValueAtTime(value, at);
  });
}

function voiceNodes({ hz, vowels, seconds }: Extract<Layer, { source: 'voice' }>, { target: { context: ctx }, at }: Spot): Playable {
  const pitch = hz * (0.92 + Math.random() * 0.16);
  const throat = new OscillatorNode(ctx, { type: 'sawtooth', frequency: pitch });
  glide(throat.frequency, [pitch * 1.15, pitch * 1.35, pitch * 0.8], [at, seconds]);
  const wobble = new OscillatorNode(ctx, { frequency: VIBRATO.hz });
  wobble.connect(new GainNode(ctx, { gain: VIBRATO.depth })).connect(throat.frequency);
  const mouth = new BiquadFilterNode(ctx, { type: 'bandpass', Q: 2.2 });
  glide(mouth.frequency, vowels, [at, seconds]);
  return { sources: [throat, wobble], out: throat.connect(mouth) };
}

/** Where a sound goes and when it starts, in seconds of the audio clock. */
export interface Spot { readonly target: AudioNode; readonly noise: AudioBuffer; readonly at: number }
interface Playable { readonly sources: readonly AudioScheduledSourceNode[]; readonly out: AudioNode }

function nodesFor(layer: Layer, spot: Spot): Playable {
  const { noise, at, target: { context: ctx } } = spot;
  switch (layer.source) {
    case 'tone': {
      const tone = new OscillatorNode(ctx, { type: layer.wave });
      glide(tone.frequency, [layer.from, layer.to], [at, layer.seconds]);
      return { sources: [tone], out: tone };
    }
    case 'noise': {
      const hiss = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
      return { sources: [hiss], out: hiss.connect(new BiquadFilterNode(ctx, { type: layer.filter, frequency: layer.hz })) };
    }
    case 'voice':
      return voiceNodes(layer, spot);
  }
}

/** Plays one layer, fading in fast and out slowly. */
export function playLayer(layer: Layer, spot: Spot): void {
  const { target, at: now } = spot;
  const end = now + layer.seconds;
  const { sources, out } = nodesFor(layer, spot);
  const fade = new GainNode(target.context, { gain: SILENT });
  fade.gain.setValueAtTime(SILENT, now);
  fade.gain.exponentialRampToValueAtTime(layer.volume, now + ATTACK_SECONDS);
  fade.gain.exponentialRampToValueAtTime(SILENT, end);
  out.connect(fade).connect(target);
  for (const source of sources) {
    source.start(now);
    source.stop(end);
  }
}

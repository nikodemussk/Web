import type { GameEvent } from '../game/index.ts';
import { SOUNDS, type Sound } from './sounds.ts';

function playSound(ctx: AudioContext, { wave, from, to, seconds, volume }: Sound): void {
  const [start, end] = [ctx.currentTime, ctx.currentTime + seconds];
  const tone = new OscillatorNode(ctx, { type: wave, frequency: from });
  const gain = new GainNode(ctx, { gain: volume });
  tone.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  tone.connect(gain).connect(ctx.destination);
  tone.start(start);
  tone.stop(end);
}

export function createAudio(): { unlock(): void; play(events: readonly GameEvent[]): void } {
  let ctx: AudioContext | null = null;
  return {
    /** Browsers only allow sound after a click, so call this from one. */
    unlock() {
      ctx ??= new AudioContext();
      void ctx.resume();
    },
    play(events) {
      if (ctx) for (const event of events) playSound(ctx, SOUNDS[event.type]);
    },
  };
}

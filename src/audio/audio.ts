import { ROOM } from '../data/kitchen.ts';
import { stationOf, type GameEvent, type GameState } from '../game/index.ts';
import { makeNoise, playLayer } from './layers.ts';
import { SOUNDS } from './sounds.ts';

const LOUDNESS = 0.7;
const PAN_WIDTH = 0.7;
const SIZZLE = { hz: 4200, perPan: 0.035, fadeSeconds: 0.15 };

interface Desk { readonly ctx: AudioContext; readonly master: GainNode; readonly noise: AudioBuffer; readonly sizzle: GainNode }

function openDesk(): Desk {
  const ctx = new AudioContext();
  const master = new GainNode(ctx, { gain: LOUDNESS });
  master.connect(ctx.destination);
  const noise = makeNoise(ctx);
  const sizzle = new GainNode(ctx, { gain: 0 });
  const fat = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  fat.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: SIZZLE.hz })).connect(sizzle).connect(master);
  fat.start();
  return { ctx, master, noise, sizzle };
}

const pansInUse = (state: GameState): number => state.foods.filter((f) => stationOf(f)?.kind === 'stove').length;

interface Audio {
  /** Browsers only allow sound after a click, so call this from one. */
  readonly unlock: () => void;
  readonly play: (events: readonly GameEvent[]) => void;
  readonly setMuted: (muted: boolean) => void;
  /** Pans on a stove hiss, more with each one. Null is silence. */
  readonly sizzle: (state: GameState | null) => void;
}

export function createAudio(): Audio {
  let desk: Desk | null = null;
  let muted = false;
  return {
    unlock() {
      desk ??= openDesk();
      void desk.ctx.resume();
    },
    play(events) {
      if (!desk || muted) return;
      for (const { type, at } of events) {
        const side = new StereoPannerNode(desk.ctx, { pan: (at.x / ROOM.x1) * PAN_WIDTH });
        side.connect(desk.master);
        for (const layer of SOUNDS[type]) playLayer(layer, desk.noise, side);
      }
    },
    setMuted(next) {
      muted = next;
      if (desk) desk.master.gain.value = muted ? 0 : LOUDNESS;
    },
    sizzle(state) {
      const loud = state ? pansInUse(state) * SIZZLE.perPan : 0;
      desk?.sizzle.gain.setTargetAtTime(loud, desk.ctx.currentTime, SIZZLE.fadeSeconds);
    },
  };
}

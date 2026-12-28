import { ROOM } from '../data/kitchen.ts';
import { secondsLeft, stationOf, type GameEvent, type GameState } from '../game/index.ts';
import { makeNoise, playLayer } from './layers.ts';
import { createMusic, type Mood } from './music.ts';
import { soundOf } from './sounds.ts';

const LOUDNESS = 0.7;
const MUSIC_LOUDNESS = 0.5;
const PAN_WIDTH = 0.7;
const SIZZLE = { hz: 4200, perPan: 0.035, fadeSeconds: 0.15 };

interface Desk { readonly ctx: AudioContext; readonly master: GainNode; readonly noise: AudioBuffer; readonly sizzle: GainNode; readonly music: (mood: Mood) => void }

function openDesk(): Desk {
  const ctx = new AudioContext();
  const master = new GainNode(ctx, { gain: LOUDNESS });
  master.connect(ctx.destination);
  const noise = makeNoise(ctx);
  const sizzle = new GainNode(ctx, { gain: 0 });
  const fat = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  fat.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: SIZZLE.hz })).connect(sizzle).connect(master);
  fat.start();
  const band = new GainNode(ctx, { gain: MUSIC_LOUDNESS });
  band.connect(master);
  return { ctx, master, noise, sizzle, music: createMusic({ target: band, noise }) };
}

const pansInUse = (state: GameState): number => state.foods.filter((f) => stationOf(state, f)?.kind === 'stove').length;

const TEMPO = { start: 104, end: 138, attack: 26 };
/** Faster towards the end of the shift, and wild while zombies attack. */
function moodOf(state: GameState): Mood {
  const progress = 1 - secondsLeft(state) / state.settings.shift;
  const wild = state.horde.waiting > 0 || state.customers.some((c) => c.phase.is === 'loose');
  return { tempo: TEMPO.start + (TEMPO.end - TEMPO.start) * progress + (wild ? TEMPO.attack : 0), wild };
}

interface Audio {
  /** Browsers only allow sound after a click, so call this from one. */
  readonly unlock: () => void;
  readonly play: (events: readonly GameEvent[]) => void;
  readonly setMuted: (muted: boolean) => void;
  /** The music, and the hiss of every pan on a stove. Call it often. Null is silence. */
  readonly follow: (state: GameState | null) => void;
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
      for (const event of events) {
        const side = new StereoPannerNode(desk.ctx, { pan: (event.at.x / ROOM.x1) * PAN_WIDTH });
        side.connect(desk.master);
        const spot = { target: side, noise: desk.noise, at: desk.ctx.currentTime };
        for (const layer of soundOf(event)) playLayer(layer, spot);
      }
    },
    setMuted(next) {
      muted = next;
      if (desk) desk.master.gain.value = muted ? 0 : LOUDNESS;
    },
    follow(state) {
      if (desk && state && !muted) desk.music(moodOf(state));
      const loud = state ? pansInUse(state) * SIZZLE.perPan : 0;
      desk?.sizzle.gain.setTargetAtTime(loud, desk.ctx.currentTime, SIZZLE.fadeSeconds);
    },
  };
}

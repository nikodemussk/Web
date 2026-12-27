const LEVELS = [0.5, 0.75, 1, 1.5, 2] as const;
export type Ratio = (typeof LEVELS)[number];
const WINDOW = 90;

/** Picks the pixel ratio from recent frame times: down when frames are slow, up only when there is much to spare. */
export function createResolutionControl(start = 3): (frameMs: number) => Ratio {
  let level = start;
  let frames = 0;
  let total = 0;
  return (frameMs) => {
    total += frameMs;
    if (++frames === WINDOW) {
      const average = total / WINDOW;
      if (average > 21) level = Math.max(0, level - 1);
      else if (average < 12) level = Math.min(LEVELS.length - 1, level + 1);
      frames = total = 0;
    }
    return LEVELS[level] ?? 1;
  };
}

interface Effects {
  /** Width of the shadow picture in pixels, and how many frames it is kept. */
  readonly shadow: { readonly size: number; readonly every: number };
  readonly furShells: number;
  /** Samples per pixel that smooth the edges. */
  readonly samples: number;
  readonly bloom: boolean;
  /** Pores and weave in the surfaces. */
  readonly grain: boolean;
}

/** What each resolution step can afford besides its pixels. */
export const EFFECTS: Readonly<Record<Ratio, Effects>> = {
  0.5: { shadow: { size: 1024, every: 4 }, furShells: 6, samples: 0, bloom: false, grain: false },
  0.75: { shadow: { size: 1024, every: 2 }, furShells: 8, samples: 2, bloom: false, grain: false },
  1: { shadow: { size: 1024, every: 1 }, furShells: 12, samples: 4, bloom: true, grain: true },
  1.5: { shadow: { size: 2048, every: 1 }, furShells: 18, samples: 4, bloom: true, grain: true },
  2: { shadow: { size: 2048, every: 1 }, furShells: 24, samples: 4, bloom: true, grain: true },
};

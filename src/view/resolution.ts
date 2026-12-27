const LEVELS = [0.5, 0.75, 1, 1.5, 2] as const;
const WINDOW = 90;

/** Picks the pixel ratio from recent frame times: down when frames are slow, up only when there is much to spare. */
export function createResolutionControl(start = 3): (frameMs: number) => number {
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

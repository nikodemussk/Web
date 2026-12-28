/** The game moves in fixed steps, so it plays the same at every frame rate. */
export const STEPS_PER_SECOND = 60;
/** Length of one step in seconds. */
export const STEP = 1 / STEPS_PER_SECOND;

/** Fixed numbers of the game that the player cannot tune. Metres and seconds. */
export const RULES = {
  reputation: 5,
  chefSpeed: 5.2,
  /** Seconds the chef's velocity lags behind the rat, at 0% and at 100% wobble. */
  lag: { steady: 0.05, wobbly: 0.33 },
  /** The chef acts on the best spot within `reach` of a point `lean` metres in front. */
  lean: 0.3,
  reach: 0.85,
  biteRange: 0.6,
  /** A loose zombie runs to bad food on the floor from this far, and eats it from this near. */
  sniffRange: 2.2,
  eatRange: 0.4,
  /** Seconds a loose zombie stands still after food it does not like hits it. */
  dazed: 2.2,
  /** Seconds a zombie stands and chews after it bit a guest. Without it one zombie empties the whole counter. */
  chew: 3.5,
  /**
   * Food flies at `speed` and finds a target up to `range` away, if the chef faces it: `aim` is the cosine of the angle.
   * Without a target it lands `toss` metres ahead.
   */
  throwing: { speed: 10, range: 8, aim: 0.9, toss: 2.2, hit: 0.45 },
  /** Seconds of warning, between two zombies, and of roaring in the doorway. */
  horde: { warning: 6, gap: 0.8, roar: 1.3 },
  /** Coins are multiplied by one more after every `every` meals in a row, up to `most`. */
  streak: { every: 3, most: 5 },
  /** After a bite the chef cannot be bitten again for this long. */
  biteGrace: 2.5,
  /** After a leap the chef cannot be bitten for this long. */
  leapGrace: 0.45,
  turning: 2.6,
  walkSpeed: 3,
  /** Rot of a nearly rotten crate item, where 1 is rotten. */
  staleRot: { min: 0.75, max: 0.9 },
  firstSpawn: 1.5,
  /** Spawn gap as a multiple of the `spawn` setting. It averages 1 over a shift. */
  spawnGap: { start: 1.3, end: 0.7, jitter: 0.15 },
  /** Which setting holds the patience of each kind of customer. */
  patience: { human: 'patience', zombie: 'zpatience' },
  /** Coins are base plus bonus times the patience left (0 to 1). */
  pay: { human: { base: 8, bonus: 8 }, zombie: { base: 16, bonus: 10 }, loose: 12, thrown: 5 },
} as const;

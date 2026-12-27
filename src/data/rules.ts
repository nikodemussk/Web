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
  /** A loose zombie notices bad food on the floor from this far. */
  sniffRange: 0.8,
  /** After a bite the chef cannot be bitten again for this long. */
  biteGrace: 1.2,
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
  pay: { human: { base: 8, bonus: 8 }, zombie: { base: 16, bonus: 10 } },
} as const;

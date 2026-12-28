/** One night of the campaign. It bends the difficulty the player chose. */
interface Night {
  readonly name: string;
  readonly text: string;
  readonly seats: number;
  /** Multiplies the seconds between customers: more than 1 is calmer. */
  readonly calm: number;
  /** Multiplies the share of zombies among the customers. */
  readonly zombies: number;
  /** When hordes come, as shares of the shift, and how many zombies more than the setting says. */
  readonly hordes: readonly number[];
  readonly extra: number;
  /** Coins for one, two and three stars. One star opens the next night. */
  readonly stars: readonly [number, number, number];
}

export const NIGHTS: readonly Night[] = [
  { name: 'Opening night', text: 'Steak and salad. A few guests look a bit pale.', seats: 3, calm: 1.9, zombies: 0.6, hordes: [], extra: 0, stars: [90, 200, 320] },
  { name: 'Fish on Friday', text: 'Fish is on the menu, and the first horde is on its way.', seats: 4, calm: 1.6, zombies: 0.8, hordes: [0.6], extra: 0, stars: [150, 320, 500] },
  { name: 'The regulars', text: 'More dead than alive tonight.', seats: 4, calm: 1.45, zombies: 1.3, hordes: [0.6], extra: 0, stars: [200, 420, 680] },
  { name: 'Full stoves', text: 'Three stoves, five seats, two hordes.', seats: 5, calm: 1.3, zombies: 0.9, hordes: [0.35, 0.75], extra: 0, stars: [260, 560, 900] },
  { name: 'Health inspection', text: 'Mostly humans. They do not forgive.', seats: 5, calm: 1.15, zombies: 0.5, hordes: [0.5], extra: 1, stars: [300, 640, 1000] },
  { name: 'Graveyard shift', text: 'They come in three waves.', seats: 5, calm: 1.15, zombies: 1.3, hordes: [0.25, 0.55, 0.82], extra: 0, stars: [340, 760, 1200] },
  { name: 'Rush hour', text: 'Every seat is taken, all night.', seats: 6, calm: 0.95, zombies: 0.9, hordes: [0.35, 0.75], extra: 1, stars: [420, 900, 1450] },
  { name: 'Wedding party', text: 'Hungry, loud and impatient.', seats: 6, calm: 0.9, zombies: 0.7, hordes: [0.3, 0.6, 0.85], extra: 0, stars: [460, 1000, 1600] },
  { name: 'Night of the living', text: 'Hardly anyone is.', seats: 6, calm: 0.9, zombies: 1.6, hordes: [0.25, 0.55, 0.82], extra: 1, stars: [500, 1100, 1800] },
  { name: 'The critic', text: 'Everything you have, one last time.', seats: 6, calm: 0.75, zombies: 1.1, hordes: [0.2, 0.45, 0.65, 0.85], extra: 1, stars: [600, 1300, 2100] },
];

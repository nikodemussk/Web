/** One night of the campaign. It bends the difficulty the player chose. */
interface Night {
  readonly name: string;
  readonly text: string;
  readonly seats: number;
  /** Multiplies the seconds between customers: more than 1 is calmer. */
  readonly calm: number;
  /** Multiplies the share of zombies among the customers. */
  readonly zombies: number;
  /** When hordes come, as a share of the shift, and how many zombies each has at horde size 1. */
  readonly hordes: readonly (readonly [at: number, zombies: number])[];
  /** Coins for one, two and three stars. One star opens the next night. Set from what a slow and a perfect cook earned in simulated shifts. */
  readonly stars: readonly [number, number, number];
}

export const NIGHTS: readonly Night[] = [
  { name: 'Opening night', text: 'Steak and salad. A few guests look a bit pale.', seats: 3, calm: 1.35, zombies: 0.7, hordes: [], stars: [250, 700, 1500] },
  { name: 'Fish on Friday', text: 'Fish is on the menu, and the first horde is on its way.', seats: 4, calm: 1.2, zombies: 0.8, hordes: [[0.6, 1]], stars: [400, 900, 1900] },
  { name: 'The regulars', text: 'More dead than alive tonight.', seats: 4, calm: 1.15, zombies: 1.15, hordes: [[0.35, 1], [0.7, 1]], stars: [500, 1000, 2100] },
  { name: 'Full stoves', text: 'Five seats, three stoves, two hordes.', seats: 5, calm: 1.1, zombies: 0.9, hordes: [[0.35, 1], [0.75, 1]], stars: [550, 1100, 2200] },
  { name: 'Health inspection', text: 'Mostly humans. They do not forgive.', seats: 5, calm: 1, zombies: 0.5, hordes: [[0.5, 2]], stars: [450, 1000, 2100] },
  { name: 'Graveyard shift', text: 'They come in three waves.', seats: 5, calm: 1.1, zombies: 1.15, hordes: [[0.25, 1], [0.55, 1], [0.82, 2]], stars: [550, 1100, 2200] },
  { name: 'Rush hour', text: 'Every seat is taken, all night.', seats: 6, calm: 0.95, zombies: 0.7, hordes: [[0.35, 1], [0.75, 2]], stars: [550, 1150, 2000] },
  { name: 'Wedding party', text: 'Hungry, loud and impatient.', seats: 6, calm: 0.95, zombies: 0.55, hordes: [[0.3, 1], [0.6, 1], [0.85, 2]], stars: [500, 1100, 2000] },
  { name: 'Night of the living', text: 'Hardly anyone is.', seats: 6, calm: 1.1, zombies: 1.25, hordes: [[0.25, 1], [0.55, 1], [0.82, 2]], stars: [650, 1300, 2300] },
  { name: 'The critic', text: 'Everything you have, one last time.', seats: 6, calm: 0.95, zombies: 0.85, hordes: [[0.25, 1], [0.55, 2], [0.82, 2]], stars: [600, 1300, 2300] },
];

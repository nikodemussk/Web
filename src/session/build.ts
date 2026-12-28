import { CHEF_START, GRID, type Tile } from '../data/kitchen.ts';
import { moveItem, sameTile, type Layout, type Problem } from '../game/index.ts';

/** What the pointer is over. A table top hides the floor behind it, so both can be meant. */
export interface Aim { readonly top: Tile; readonly floor: Tile }

/** The player's hand while rearranging the kitchen. */
export interface Hand {
  /** The tile the hand is over. */
  readonly at: Tile;
  /** Id of what it carries. */
  readonly held: string | null;
  /** Whether it was picked up by the press that is still down. Then letting go elsewhere drops it. */
  readonly isDragging: boolean;
  readonly problem: Problem | null;
}
export type HandMove =
  | { readonly do: 'press' | 'drag'; readonly aim: Aim }
  | { readonly do: 'release' | 'use' | 'cancel' }
  | { readonly do: 'step'; readonly by: Tile };

export const EMPTY_HAND: Hand = { at: CHEF_START, held: null, isDragging: false, problem: null };

const clampTile = ({ col, row }: Tile): Tile =>
  ({ col: Math.max(0, Math.min(GRID.cols - 1, col)), row: Math.max(GRID.firstFreeRow, Math.min(GRID.rows - 1, row)) });

interface Bench { readonly hand: Hand; readonly layout: Layout }

const thingAt = (layout: Layout, tile: Tile): string | null => layout.find((placed) => sameTile(placed, tile))?.id ?? null;
/** Things are tall: a press on a top means the thing, everything else means the floor. */
const meant = (layout: Layout, { top, floor }: Aim): Tile => (thingAt(layout, top) ? top : floor);

function hover({ hand, layout }: Bench, at: Tile): Hand {
  const tried = hand.held ? moveItem(layout, hand.held, at) : null;
  return { ...hand, at, problem: tried && 'problem' in tried ? tried.problem : null };
}

function drop(bench: Bench): Bench {
  const { hand, layout } = bench;
  const moved = hand.held ? moveItem(layout, hand.held, hand.at) : null;
  if (!moved || 'problem' in moved) return { layout, hand: { ...hand, isDragging: false } };
  return { layout: moved.layout, hand: { ...hand, held: null, isDragging: false, problem: null } };
}

function press(bench: Bench, aim: Aim): Bench {
  const at = meant(bench.layout, aim);
  if (bench.hand.held) return drop({ ...bench, hand: hover(bench, at) });
  const held = thingAt(bench.layout, at);
  return { ...bench, hand: { at, held, isDragging: held !== null, problem: null } };
}

/** Letting go where it was picked up keeps it in hand, so tapping twice works like dragging. */
function release(bench: Bench): Bench {
  const { hand, layout } = bench;
  if (!hand.isDragging) return bench;
  const isHome = thingAt(layout, hand.at) === hand.held;
  if (isHome) return { layout, hand: { ...hand, isDragging: false } };
  return hand.problem ? { layout, hand: { ...EMPTY_HAND, at: hand.at, problem: hand.problem } } : drop(bench);
}

/** One movement of the hand: drag and drop, tap and tap, or cursor keys. */
export function moveHand(bench: Bench, move: HandMove): Bench {
  const { hand, layout } = bench;
  switch (move.do) {
    case 'press': return press(bench, move.aim);
    case 'drag': return hand.isDragging ? { layout, hand: hover(bench, move.aim.top) } : bench;
    case 'release': return release(bench);
    case 'use': return hand.held ? drop(bench) : { layout, hand: { ...hand, held: thingAt(layout, hand.at), problem: null } };
    case 'cancel': return { layout, hand: { ...EMPTY_HAND, at: hand.at } };
    case 'step': return { layout, hand: hover(bench, clampTile({ col: hand.at.col + move.by.col, row: hand.at.row + move.by.row })) };
  }
}

import type { Settings } from '../data/difficulty.ts';
import type { Session } from '../session/index.ts';

/** Everything the screen shows. The app owns it, React only draws it. */
export type UiModel =
  | { readonly screen: 'loading'; readonly share: number }
  | { readonly screen: 'failed'; readonly reason: string }
  | { readonly screen: 'game'; readonly session: Session; readonly fps: number };

export interface UiActions {
  readonly start: () => void;
  readonly togglePause: () => void;
  readonly toggleMute: () => void;
  readonly tune: (settings: Settings) => void;
}

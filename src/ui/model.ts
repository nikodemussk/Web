import type { Settings } from '../data/difficulty.ts';
import type { SkillId } from '../data/skills.ts';
import type { Session } from '../session/index.ts';

/** Everything the screen shows. The app owns it, React only draws it. */
export type UiModel =
  | { readonly screen: 'loading'; readonly share: number }
  | { readonly screen: 'failed'; readonly reason: string }
  | { readonly screen: 'game'; readonly session: Session; readonly fps: number };

export interface UiActions {
  readonly play: (night: number) => void;
  /** Picks a night without starting it. */
  readonly choose: (night: number) => void;
  readonly openKitchen: () => void;
  readonly resetKitchen: () => void;
  readonly backToMenu: () => void;
  readonly useSkill: (skill: SkillId) => void;
  readonly togglePause: () => void;
  readonly toggleMute: () => void;
  readonly tune: (settings: Settings) => void;
}

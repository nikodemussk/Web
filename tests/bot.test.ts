import { describe, expect, it } from 'vitest';
import { BOTS } from '../src/bot/index.ts';
import { step } from '../src/game/index.ts';
import { guest, scene, steak } from './helpers.ts';

describe('the cook bot', () => {
  it('picks a whole mushroom off the floor and serves it', () => {
    let state = scene((s) => {
      s.customers = [{ ...guest('human'), wants: 'mushroom' }];
      s.foods = [steak({ ingredient: 'mushroom', prep: { stage: 'whole', chopsLeft: 4 }, place: { in: 'floor', at: { ...s.chef.at } } })];
    });
    for (let i = 0; i < 60 * 15; i++) state = step(state, BOTS.cook(state)).state;
    expect(state.score.fed).toBe(1);
  });
});

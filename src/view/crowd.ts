import type { Object3D } from 'three';

interface Member { readonly root: Object3D; readonly dispose: () => void }
interface Crowd<Item, Actor> {
  readonly update: (items: readonly Item[], place: (actor: Actor, item: Item) => void) => void;
  readonly clear: () => void;
}

/**
 * Keeps one actor per id, made when the id appears. Once the id is gone, `leave` runs every frame until it
 * answers true, and then the actor is removed.
 */
export function createCrowd<Item extends { readonly id: number }, Actor extends Member>(
  parent: Object3D, make: (item: Item) => Actor, leave: (actor: Actor) => boolean = () => true,
): Crowd<Item, Actor> {
  const actors = new Map<number, Actor>();
  const add = (item: Item): Actor => {
    const actor = make(item);
    actors.set(item.id, actor);
    parent.add(actor.root);
    return actor;
  };
  const remove = (id: number, actor: Actor): void => {
    parent.remove(actor.root);
    actor.dispose();
    actors.delete(id);
  };
  return {
    update(items, place) {
      const here = new Set(items.map((item) => item.id));
      for (const [id, actor] of actors) if (!here.has(id) && leave(actor)) remove(id, actor);
      for (const item of items) place(actors.get(item.id) ?? add(item), item);
    },
    clear: () => actors.forEach((actor, id) => remove(id, actor)),
  };
}

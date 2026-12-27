/** Salti reali da un sistema, per il raggio degli ordini d'acquisto. */
import type { PathTree } from '../domain/graph.ts';
import { game } from './game.svelte.ts';

const trees = new Map<number, PathTree>();

export function jumpsFrom(index: number): (systemId: number) => number {
  let tree = trees.get(index);
  if (!tree) trees.set(index, (tree = game.graph.explore(index, { maxHops: 40 })));
  return (systemId) => {
    const target = game.graph.get(systemId);
    const hops = target ? tree.hops[target.index] : -1;
    return hops < 0 ? Infinity : hops;
  };
}

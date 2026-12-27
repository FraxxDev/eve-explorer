/** Nomi dei progetti: molti non sono sul mercato e si ricavano da ciò che producono. */
import type { Blueprint, ProductionData } from '../../../lib/data/types.ts';
import { isReaction } from '../../../lib/domain/industry.ts';
import { game } from '../../../lib/state/game.svelte.ts';

const indexes = new WeakMap<ProductionData, Map<number, Blueprint>>();

export function recipeOf(data: ProductionData, blueprint: number): Blueprint | undefined {
  let index = indexes.get(data);
  if (!index) indexes.set(data, (index = new Map(data.blueprints.map((b) => [b.id, b]))));
  return index.get(blueprint);
}

export function nameOf(data: ProductionData, type: number): string {
  const recipe = game.item(type) ? undefined : recipeOf(data, type);
  return recipe ? `${game.typeName(recipe.output[0])} ${isReaction(recipe) ? 'Reaction Formula' : 'Blueprint'}` : game.typeName(type);
}

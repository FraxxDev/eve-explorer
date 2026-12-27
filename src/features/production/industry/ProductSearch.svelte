<script lang="ts">
  /** Cerca un oggetto che si può produrre. */
  import type { Blueprint, ProductionData } from '../../../lib/data/types.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import TypeSearch from '../../../lib/ui/TypeSearch.svelte';

  const { data, value, onpick }: { data: ProductionData; value?: Blueprint; onpick: (recipe: Blueprint) => void } = $props();
  /** Un prodotto con più ricette compare una volta sola. */
  const recipes = $derived(new Map(data.blueprints.map((b) => [b.output[0], b])));
  const options = $derived([...recipes.keys()].map((id) => ({ id, name: game.typeName(id) })));
</script>

<TypeSearch {options} label={value ? game.typeName(value.output[0]) : ''} placeholder={t.industry.setup.productExample} aria={t.industry.setup.product} empty={t.industry.setup.noProduct} onpick={(id) => onpick(recipes.get(id)!)} />

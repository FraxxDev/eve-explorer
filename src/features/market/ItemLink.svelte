<script lang="ts">
  /** Nome di un oggetto: apre la sua scheda nel Mercato dell'app o, dall'icona, il mercato del gioco. */
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import GameLink from '../../lib/ui/GameLink.svelte';
  import { openItem } from './market.svelte.ts';

  const { type, name = game.typeName(type), title = t.ui.openInMarket, bright = false }: { type: number; name?: string; title?: string; bright?: boolean } = $props();
</script>

{#if game.item(type)}<button class={['link', { bright }]} {title} onclick={() => openItem(type)}>{name}</button><GameLink {type} />{:else}<span class={{ bright }}>{name}</span>{/if}

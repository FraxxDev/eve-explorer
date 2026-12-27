<script lang="ts">
  /** Apre l'oggetto nel mercato vero. Compare solo con il personaggio collegato. */
  import { t } from '../i18n/index.ts';
  import { game } from '../state/game.svelte.ts';
  import { openInGame } from '../state/game-window.ts';
  import { pilot } from '../state/pilot.svelte.ts';
  import Icon from './Icon.svelte';

  const { type, label = false }: { type: number; /** Con il testo accanto all'icona. */ label?: boolean } = $props();
</script>

{#if pilot.session && game.item(type)}
  <button class={label ? 'btn' : 'game-link'} title={t.ui.gameWindow.hint} aria-label={label ? undefined : t.ui.gameWindow.named(game.typeName(type))} onclick={(e) => { e.stopPropagation(); void openInGame(type); }}>
    <Icon name="game" size={label ? 16 : 14} />{label ? t.ui.gameWindow.button : ''}
  </button>
{/if}

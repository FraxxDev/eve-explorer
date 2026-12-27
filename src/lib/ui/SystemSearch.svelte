<script lang="ts">
  import type { StarSystem } from '../domain/graph.ts';
  import { t } from '../i18n/index.ts';
  import { game } from '../state/game.svelte.ts';
  import { findPlaces, labelOf, placeName } from '../state/places.ts';
  import Sec from './Sec.svelte';

  interface Props {
    value?: StarSystem;
    placeholder?: string;
    onpick: (system: StarSystem) => void;
  }
  const { value, placeholder = t.ui.systemName, onpick }: Props = $props();

  let text = $state('');
  let field: HTMLInputElement;
  let open = $state(false);
  /** Finché non si scrive, l'elenco mostra solo i luoghi salvati. */
  let typed = $state(false);
  let active = $state(0);
  const results = $derived.by(() => {
    if (!open) return [];
    if (!typed) return findPlaces();
    return [...new Set([...(text.trim() ? findPlaces(text) : []), ...game.graph.search(text)])].slice(0, 8);
  });
  const label = $derived(value ? labelOf(value) : '');

  $effect(() => {
    text = label;
  });

  function pick(system: StarSystem) {
    text = labelOf(system);
    open = false;
    onpick(system);
    // Così il clic successivo seleziona di nuovo tutto il testo.
    field.blur();
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') active = Math.min(active + 1, results.length - 1);
    else if (event.key === 'ArrowUp') active = Math.max(active - 1, 0);
    else if (event.key === 'Enter' && results[active]) pick(results[active]);
    else if (event.key === 'Escape') open = false;
    else return;
    event.preventDefault();
  }

  function onfocus(event: FocusEvent & { currentTarget: HTMLInputElement }) {
    event.currentTarget.select();
    typed = false;
    active = 0;
    open = true;
  }

  function onblur() {
    open = false;
    text = label;
  }
</script>

<div class="search">
  <input class="input" bind:this={field} bind:value={text} {placeholder} aria-label={placeholder} role="combobox" aria-expanded={results.length > 0} aria-controls="system-results" autocomplete="off" spellcheck="false"
    oninput={() => { open = typed = true; active = 0; }} {onfocus} {onblur} {onkeydown} />
  {#if results.length}
    <ul id="system-results" role="listbox">
      {#each results as system, i (system.id)}
        <li role="option" aria-selected={i === active}>
          <button class={['item', { on: i === active }]} onmousedown={(e) => { e.preventDefault(); pick(system); }}>
            <Sec value={system.security} />{#if placeName(system)}<span class="place">★ {placeName(system)}</span>{/if}<span class="grow ellipsis">{system.name}</span><span class="dim small">{system.region}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<script lang="ts">
  import type { StarSystem } from '../domain/graph.ts';
  import { game } from '../state/game.svelte.ts';
  import Sec from './Sec.svelte';

  interface Props {
    value?: StarSystem;
    placeholder?: string;
    onpick: (system: StarSystem) => void;
  }
  const { value, placeholder = 'Nome del sistema', onpick }: Props = $props();

  let text = $state('');
  let open = $state(false);
  let active = $state(0);
  const results = $derived(open ? game.graph.search(text) : []);

  $effect(() => {
    text = value?.name ?? '';
  });

  function pick(system: StarSystem) {
    text = system.name;
    open = false;
    onpick(system);
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') active = Math.min(active + 1, results.length - 1);
    else if (event.key === 'ArrowUp') active = Math.max(active - 1, 0);
    else if (event.key === 'Enter' && results[active]) pick(results[active]);
    else if (event.key === 'Escape') open = false;
    else return;
    event.preventDefault();
  }

  function onblur() {
    open = false;
    text = value?.name ?? '';
  }
</script>

<div class="search">
  <input class="input" bind:value={text} {placeholder} aria-label={placeholder} role="combobox" aria-expanded={results.length > 0} aria-controls="system-results" autocomplete="off" spellcheck="false"
    oninput={() => { open = true; active = 0; }} onfocus={(e) => e.currentTarget.select()} {onblur} {onkeydown} />
  {#if results.length}
    <ul id="system-results" role="listbox">
      {#each results as system, i (system.id)}
        <li role="option" aria-selected={i === active}>
          <button class={['item', { on: i === active }]} onmousedown={(e) => { e.preventDefault(); pick(system); }}>
            <Sec value={system.security} /><span class="grow">{system.name}</span><span class="dim small">{system.region}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .search { position: relative; width: 100%; }
  ul { position: absolute; z-index: 20; inset: 100% 0 auto; border: 1px solid var(--line-strong); background: #0a0c0e; box-shadow: 0 8px 24px #000; }
</style>

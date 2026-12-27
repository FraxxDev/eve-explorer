<script lang="ts">
  import { game } from '../../lib/state/game.svelte.ts';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';

  const { onpick }: { onpick: (type: number) => void } = $props();
  let text = $state('');
  let open = $state(false);
  let active = $state(0);
  const results = $derived(open ? game.searchTypes(text) : []);

  function pick(type: number) {
    text = '';
    open = false;
    onpick(type);
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') active = Math.min(active + 1, results.length - 1);
    else if (event.key === 'ArrowUp') active = Math.max(active - 1, 0);
    else if (event.key === 'Enter' && results[active]) pick(results[active]);
    else if (event.key === 'Escape') open = false;
    else return;
    event.preventDefault();
  }
</script>

<div class="search">
  <input class="input" bind:value={text} placeholder="Cerca un oggetto (nome inglese)" aria-label="Cerca un oggetto" role="combobox" aria-expanded={results.length > 0} aria-controls="item-results" autocomplete="off" spellcheck="false"
    oninput={() => { open = true; active = 0; }} onfocus={() => (open = true)} onblur={() => (open = false)} {onkeydown} />
  {#if results.length}
    <ul id="item-results" role="listbox">
      {#each results as type, i (type)}
        <li role="option" aria-selected={i === active}>
          <button class={['item', { on: i === active }]} onmousedown={(e) => { e.preventDefault(); pick(type); }}><TypeIcon id={type} name={game.typeName(type)} size={24} /><span class="grow">{game.typeName(type)}</span></button>
        </li>
      {/each}
    </ul>
  {:else if open && text.trim().length > 1}
    <ul id="item-results"><li class="empty small">Nessun oggetto con questo nome</li></ul>
  {/if}
</div>

<script lang="ts">
  /** Ricerca per nome tra oggetti del gioco, con elenco a discesa. */
  import { nameMatcher } from '../domain/catalogue.ts';
  import TypeIcon from './TypeIcon.svelte';

  interface Option {
    id: number;
    name: string;
  }
  interface Props {
    options: Option[];
    /** Nome da mostrare quando non si sta cercando. */
    label?: string;
    placeholder: string;
    /** Etichetta per i lettori di schermo. */
    aria: string;
    /** Testo quando nessun nome corrisponde. */
    empty: string;
    onpick: (id: number) => void;
  }
  const { options, label = '', placeholder, aria, empty, onpick }: Props = $props();
  const SHOWN = 12;
  const uid = $props.id();

  let text = $state('');
  let open = $state(false);
  let active = $state(0);
  let field: HTMLInputElement;
  const results = $derived.by(() => {
    const query = text.trim().toLowerCase();
    if (!open || !query) return [];
    const matches = nameMatcher(query);
    const late = (name: string) => Number(!name.toLowerCase().startsWith(query));
    return options.filter((p) => matches(p.name)).sort((a, b) => late(a.name) - late(b.name) || a.name.length - b.name.length || a.name.localeCompare(b.name, 'en')).slice(0, SHOWN);
  });

  $effect(() => {
    text = label;
  });

  function pick(id: number) {
    open = false;
    onpick(id);
    field.blur();
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') active = Math.min(active + 1, results.length - 1);
    else if (event.key === 'ArrowUp') active = Math.max(active - 1, 0);
    else if (event.key === 'Enter' && results[active]) pick(results[active].id);
    else if (event.key === 'Escape') open = false;
    else return;
    event.preventDefault();
  }

  function onblur() {
    open = false;
    text = label;
  }
</script>

<div class="search">
  <input class="input" bind:this={field} bind:value={text} {placeholder} aria-label={aria} role="combobox" aria-expanded={results.length > 0} aria-controls={uid} autocomplete="off" spellcheck="false"
    oninput={() => { open = true; active = 0; }} onfocus={(e) => e.currentTarget.select()} {onblur} {onkeydown} />
  {#if results.length}
    <ul id={uid} role="listbox">
      {#each results as { id, name }, i (id)}
        <li role="option" aria-selected={i === active}>
          <button class={['item', { on: i === active }]} onmousedown={(e) => { e.preventDefault(); pick(id); }}><TypeIcon {id} {name} size={22} /><span class="grow ellipsis">{name}</span></button>
        </li>
      {/each}
    </ul>
  {:else if open && text.trim()}<ul id={uid}><li class="empty">{empty}</li></ul>{/if}
</div>

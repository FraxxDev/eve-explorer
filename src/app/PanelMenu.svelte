<script lang="ts">
  /** Mostra, nasconde e rimette a posto le schede della pagina aperta. */
  import { t } from '../lib/i18n/index.ts';
  import { docks } from '../lib/state/docks.svelte.ts';
  import Help from '../lib/ui/Help.svelte';
  import Icon from '../lib/ui/Icon.svelte';

  const uid = $props.id();
  let button = $state<HTMLButtonElement>();
  let menu = $state<HTMLElement>();
  const dock = $derived(docks.current);
  const hidden = $derived(dock?.panels.filter((p) => p.hidden).length ?? 0);

  function place(event: ToggleEvent) {
    if (event.newState !== 'open' || !button || !menu) return;
    const at = button.getBoundingClientRect();
    menu.style.top = `${at.bottom + 4}px`;
    menu.style.left = `${Math.max(8, Math.min(at.left, innerWidth - menu.offsetWidth - 8))}px`;
  }
</script>

{#if dock}
  <button class={['btn quiet panel-menu', { on: hidden }]} bind:this={button} popovertarget={uid} title={t.app.panelsHint} aria-label={t.app.panels}>
    <Icon name="panels" size={16} /><span class="optional">{t.app.panels}</span>{#if hidden}<span class="tag">{t.app.hiddenPanels(hidden)}</span>{/if}
  </button>
  <div class="menu" id={uid} popover="auto" bind:this={menu} ontoggle={place}>
    <p class="dim small">{t.app.panelsHere} <Help about="panels" /></p>
    {#each dock.panels as panel (panel.id)}
      <label class="switch"><input type="checkbox" checked={!panel.hidden} onchange={() => dock.toggle(panel.id)} /> {panel.title}</label>
    {/each}
    <button class="btn" disabled={!dock.changed} onclick={() => { dock.reset(); menu?.hidePopover(); }}><Icon name="refresh" size={15} />{t.app.resetPanels}</button>
  </div>
{/if}

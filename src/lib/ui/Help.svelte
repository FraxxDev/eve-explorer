<script lang="ts">
  import { t, type HelpKey } from '../i18n/index.ts';

  const { about }: { about: HelpKey } = $props();
  const MARGIN = 8;
  const uid = $props.id();
  let button: HTMLButtonElement;
  let open = $state(false);

  /** Mostra il fumetto sopra a tutto e lo tiene dentro lo schermo. */
  function place(bubble: HTMLElement) {
    bubble.showPopover();
    const at = button.getBoundingClientRect();
    const { width, height } = bubble.getBoundingClientRect();
    const below = at.bottom + 6 + height < innerHeight - MARGIN;
    bubble.style.left = `${Math.max(MARGIN, Math.min(at.left - 12, innerWidth - width - MARGIN))}px`;
    bubble.style.top = `${Math.max(MARGIN, below ? at.bottom + 6 : at.top - height - 6)}px`;
  }

  // Col mouse si apre passandoci sopra; col dito, toccando.
  const hover = (value: boolean) => (event: PointerEvent) => {
    if (event.pointerType === 'mouse') open = value;
  };
  function press(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    open = true;
  }
  function key(event: KeyboardEvent) {
    if (event.key === 'Escape') open = false;
  }
  function away(event: PointerEvent) {
    if (!button.contains(event.target as Node)) open = false;
  }
</script>

<svelte:window onpointerdown={open ? away : undefined} onresize={() => (open = false)} />

<button class="help" type="button" bind:this={button} aria-label={t.ui.explanation} aria-expanded={open} aria-describedby={open ? uid : undefined}
  onpointerenter={hover(true)} onpointerleave={hover(false)} onclick={press} onblur={() => (open = false)} onkeydown={key}>?</button>
{#if open}<div class="help-bubble" id={uid} role="tooltip" popover="manual" {@attach place}>{t.help[about]}</div>{/if}

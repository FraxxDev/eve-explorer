<script module lang="ts">
  import type { Snippet } from 'svelte';
  import type { PanelRules } from '../domain/dock.ts';

  export interface DockPanel extends PanelRules {
    id: string;
    title: string;
    view: Snippet;
    /** Falso quando la scheda non ha niente da mostrare. */
    when?: boolean;
    /** Ha già un suo modo di chiudersi: niente pulsante per nasconderla e niente voce nel menu. */
    own?: boolean;
    /** Quando cambia, la scheda passa davanti a quelle libere che la coprono, finché non se ne tocca un'altra. */
    raise?: number;
  }
</script>

<script lang="ts">
  /**
   * Schede di una pagina: si trascinano dal titolo, si inseriscono negli slot, si allargano dai bordi e si nascondono.
   * Restano tutte figlie dello stesso contenitore, così spostarle non le ricrea. I conti stanno in lib/domain/dock.ts.
   */
  import { onDestroy, untrack } from 'svelte';
  import { MediaQuery, SvelteMap } from 'svelte/reactivity';
  import { contain, float, insert, moveDivider, reconcile, resetDivider, resizeFloat, sameSlot, slotNear, snapMove, solve, take, type Divider, type DockColumn, type DockLayout, type DockView, type Edge, type Rect, type Slot } from '../domain/dock.ts';
  import { docks } from '../state/docks.svelte.ts';
  import { t } from '../i18n/index.ts';
  import { notify } from '../state/notices.svelte.ts';
  import { settings } from '../state/settings.svelte.ts';
  import Icon from './Icon.svelte';

  let { page, panels, columns, hole = $bindable() }: { page: string; panels: DockPanel[]; columns: DockColumn[]; hole?: Rect } = $props();

  /** Pixel oltre i quali un clic diventa uno spostamento. */
  const THRESHOLD = 4;
  const PADDING = 8;
  const KEY_STEP = 20;
  /** Spazio lasciato alla barra di scorrimento, quando serve. */
  const SCROLLBAR = 10;
  /** Altezza provvisoria, finché il contenuto non è stato misurato. */
  const FIRST_GUESS = 200;
  const CONTROLS = 'button, input, select, textarea, a, label';
  const EDGES: Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

  const wide = new MediaQuery('min-width: 961px');
  const naturals = new SvelteMap<string, number>();
  let [outerWidth, outerHeight] = $state([0, 0]);
  let area: HTMLElement;
  /** Disposizione provvisoria mentre si trascina un bordo. */
  let draft = $state.raw<DockLayout | undefined>();
  let drag = $state.raw<{ id: string; rect: Rect; slot?: Slot } | undefined>();

  /** Scheda portata davanti alle altre. */
  let front = $state<string | undefined>();
  const raised = new Map<string, number | undefined>();
  $effect(() => {
    for (const { id, raise } of panels) {
      if (raised.has(id) && raised.get(id) !== raise) front = id;
      raised.set(id, raise);
    }
  });

  const fullWidth = $derived(Math.max(0, outerWidth - 2 * PADDING));
  const height = $derived(Math.max(0, outerHeight - 2 * PADDING));
  const byId = $derived(new Map(panels.map((p) => [p.id, p])));
  const layout = $derived(draft ?? reconcile($state.snapshot(settings.docks[page]) as DockLayout | undefined, columns));
  const shown = $derived(panels.filter((p) => p.when !== false && !layout.hidden.includes(p.id)));
  const isFit = (id: string) => !!byId.get(id)?.fit;
  const fullView = $derived<DockView>({
    width: fullWidth, height,
    rules: (id) => byId.get(id) ?? {},
    natural: (id) => naturals.get(id) ?? FIRST_GUESS,
    present: (id) => shown.some((p) => p.id === id),
  });
  /** Senza la scheda che si sta trascinando: le altre si richiudono e mostrano gli slot. */
  const base = $derived(drag ? take(layout, drag.id) : layout);
  const fullSolved = $derived(solve(base, fullView));
  // La barra si decide dai conti: misurarla dalla pagina darebbe a volte un valore già vecchio.
  const tall = $derived(fullSolved.height > height + 1);
  const width = $derived(tall ? fullWidth - SCROLLBAR : fullWidth);
  const view = $derived<DockView>({ ...fullView, width });
  const solved = $derived(tall ? solve(base, view) : fullSolved);
  const preview = $derived(drag?.slot && solve(insert(base, drag.id, drag.slot, drag.rect.w), view).panels.get(drag.id));
  const order = $derived(Object.keys(base.floats));

  $effect(() => {
    if (!wide.current) hole = undefined;
    else if (!drag && !draft && width) hole = solved.hole;
  });

  const commit = (next: DockLayout) => (settings.docks = { ...settings.docks, [page]: next });

  function toggle(id: string) {
    const hiding = !layout.hidden.includes(id);
    const hidden = hiding ? [...layout.hidden, id] : layout.hidden.filter((h) => h !== id);
    commit({ ...layout, hidden });
    if (hiding && hidden.length === 1) notify(t.ui.panelHidden);
  }

  function reset() {
    const { [page]: _, ...rest } = settings.docks;
    settings.docks = rest;
  }

  $effect(() => {
    docks.current = {
      panels: panels.filter((p) => !p.own).map((p) => ({ id: p.id, title: p.title, hidden: layout.hidden.includes(p.id) })),
      changed: page in settings.docks, toggle, reset,
    };
  });
  onDestroy(() => (docks.current = undefined));

  const isFloating = (id: string) => drag?.id === id || id in base.floats;
  const rectOf = (id: string): Rect => (drag?.id === id ? drag.rect : base.floats[id] ? contain(base.floats[id], width, height) : solved.panels.get(id)) ?? { x: 0, y: 0, w: 0, h: 0 };
  const others = (id: string) => shown.filter((p) => p.id !== id).map((p) => rectOf(p.id));
  const box = (r: Rect) => `left:${Math.round(r.x)}px;top:${Math.round(r.y)}px;width:${Math.round(r.x + r.w) - Math.round(r.x)}px;height:${Math.round(r.y + r.h) - Math.round(r.y)}px`;

  function styleOf(panel: DockPanel): string {
    if (!wide.current) return '';
    const place = box(rectOf(panel.id));
    if (drag?.id === panel.id) return `${place};z-index:90`;
    const level = front === panel.id ? ';z-index:70' : '';
    if (panel.id in base.floats) return `${place}${level || `;z-index:${30 + order.indexOf(panel.id)}`}`;
    const sized = base.columns.some((c) => c.panels.some((p) => p.id === panel.id && p.height !== undefined));
    // Chi segue il contenuto deve potersi accorciare: gli si dà solo un limite.
    return `${panel.fit && !sized ? place.replace('height:', 'max-height:') : place}${level}`;
  }

  /** Segue il puntatore fino al rilascio. `end` riceve vero se il gesto è stato annullato. */
  function follow(event: PointerEvent, move: (dx: number, dy: number, e: PointerEvent) => void, end: (cancelled: boolean) => void) {
    const target = event.currentTarget instanceof HTMLElement && event.currentTarget !== area ? event.currentTarget : (event.target as HTMLElement);
    const stop = new AbortController();
    const finish = (cancelled: boolean) => {
      stop.abort();
      end(cancelled);
    };
    const { signal } = stop;
    target.setPointerCapture(event.pointerId);
    target.addEventListener('pointermove', (e) => move(e.clientX - event.clientX, e.clientY - event.clientY, e), { signal });
    target.addEventListener('pointerup', () => finish(false), { signal });
    target.addEventListener('pointercancel', () => finish(true), { signal });
    window.addEventListener('keydown', (e: KeyboardEvent) => e.key === 'Escape' && finish(true), { signal });
  }

  function grab(event: PointerEvent) {
    const target = event.target as HTMLElement;
    const id = target.closest<HTMLElement>('.dock-panel')?.dataset.panel;
    if (!id || event.button || !wide.current || target.closest('.edge')) return;
    if (id !== front) front = undefined;
    if (id in layout.floats && order.at(-1) !== id) commit(float(layout, id, layout.floats[id]));
    if (!target.closest('.panel > header') || target.closest(CONTROLS)) return;
    const from = rectOf(id);
    const limits = area.getBoundingClientRect();
    const grip = event.clientX - limits.left - from.x;
    // Una scheda alta quanto la colonna sarebbe scomoda da portare in giro.
    const size = id in layout.floats ? from : { w: Math.min(from.w, Math.max(360, width * 0.45)), h: Math.min(from.h, height * 0.7) };
    const start = { ...size, x: from.x + grip - grip * (size.w / from.w), y: from.y };
    follow(event, (dx, dy, e) => {
      if (!drag && Math.hypot(dx, dy) < THRESHOLD) return;
      drag ??= { id, rect: start };
      const slot = slotNear(solved, e.clientX - limits.left, e.clientY - limits.top);
      const moved = { ...start, x: start.x + dx, y: start.y + dy };
      drag = { id, slot, rect: slot ? contain(moved, width, height) : snapMove(moved, others(id), width, height) };
    }, (cancelled) => {
      if (drag && !cancelled) commit(drag.slot ? insert(base, id, drag.slot, drag.rect.w) : float(layout, id, drag.rect));
      drag = undefined;
    });
  }

  function stretch(event: PointerEvent, id: string, edge: Edge) {
    if (event.button) return;
    const [from, near, before] = [rectOf(id), others(id), layout];
    follow(event, (dx, dy) => (draft = float(before, id, resizeFloat(from, edge, dx, dy, near, width, height))), finishDraft);
  }

  function pull(event: PointerEvent, divider: Divider) {
    if (event.button) return;
    const before = layout;
    follow(event, (dx, dy) => (draft = moveDivider(before, divider, divider.column === undefined ? dx : dy, isFit)), finishDraft);
  }

  function finishDraft(cancelled: boolean) {
    if (draft && !cancelled) commit(draft);
    draft = undefined;
  }

  function nudge(event: KeyboardEvent, divider: Divider) {
    const keys = divider.column === undefined ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    const way = keys.indexOf(event.key);
    if (way < 0) return;
    event.preventDefault();
    commit(moveDivider(layout, divider, way ? KEY_STEP : -KEY_STEP, isFit));
  }

  /** Misura quanto sarebbe alta la scheda se nulla dovesse scorrere. */
  const measured = (panel: DockPanel) => (wrapper: HTMLElement) => {
    if (!panel.fit) return;
    const { id } = panel;
    let waiting = 0;
    const measure = () => {
      waiting = 0;
      const content = wrapper.firstElementChild as HTMLElement | null;
      if (!content || !wide.current || !wrapper.style.maxHeight) return;
      const borders = content.offsetHeight - content.clientHeight;
      const natural = [...content.children].reduce((sum, c) => sum + (c as HTMLElement).offsetHeight + Math.max(0, c.scrollHeight - c.clientHeight), borders);
      if (Math.abs(natural - (untrack(() => naturals.get(id)) ?? 0)) > 1) naturals.set(id, natural);
    };
    const later = () => (waiting ||= requestAnimationFrame(measure));
    const resized = new ResizeObserver(later);
    const changed = new MutationObserver(later);
    resized.observe(wrapper);
    changed.observe(wrapper, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['open', 'style'] });
    later();
    return () => {
      resized.disconnect();
      changed.disconnect();
      cancelAnimationFrame(waiting);
    };
  };
</script>

<div class={['dock', { flow: !wide.current, tall, dragging: drag }]} bind:offsetWidth={outerWidth} bind:offsetHeight={outerHeight}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="dock-area" bind:this={area} style:height={wide.current ? `${solved.height}px` : undefined} onpointerdown={grab}>
    {#each shown as panel (panel.id)}
      <div class={['dock-panel', { floating: isFloating(panel.id) || (front === panel.id && order.length > 0), held: drag?.id === panel.id }]} data-panel={panel.id} style={styleOf(panel)} {@attach measured(panel)}>
        {@render panel.view()}
        {#if !panel.own}<button class="dock-hide" title={t.ui.hidePanel} aria-label={t.ui.hidePanelNamed(panel.title)} onclick={() => toggle(panel.id)}><Icon name="minus" size={14} /></button>{/if}
        {#if wide.current && panel.id in base.floats}{#each EDGES as edge (edge)}<i class="edge {edge}" onpointerdown={(e) => stretch(e, panel.id, edge)}></i>{/each}{/if}
      </div>
    {/each}
    {#if wide.current && !drag}
      {#each solved.dividers as d (`${d.column}/${d.before}/${d.after}`)}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div class={['divider', { upright: d.column === undefined }]} style={box(d.rect)} role="separator" tabindex="0" aria-orientation={d.column === undefined ? 'vertical' : 'horizontal'}
          aria-label={t.ui.divider} aria-valuenow={Math.round(d.sizes[0])} title={t.ui.dividerHint}
          onpointerdown={(e) => pull(e, d)} ondblclick={() => commit(resetDivider(layout, d, columns))} onkeydown={(e) => nudge(e, d)}></div>
      {/each}
    {/if}
    {#if drag}
      {#each solved.slots as { slot, bar } (`${slot.column}/${slot.index}`)}<div class={['dock-slot', { on: sameSlot(slot, drag.slot) }]} style={box(bar)}></div>{/each}
      {#if preview}<div class="dock-preview" style={box(preview)}></div>{/if}
    {/if}
  </div>
</div>

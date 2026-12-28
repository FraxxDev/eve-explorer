<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { onMount, untrack } from 'svelte';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import MapTooltip from './MapTooltip.svelte';
  import { MapRenderer } from './map-renderer.ts';
  import { dotOf, view } from './view.svelte.ts';
  import { play } from '../../lib/ui/sound.ts';

  const JUST_NOW = 15 * 60_000;
  const { inset }: { inset: { left: number; right: number } } = $props();

  const { graph } = game;
  let host: HTMLDivElement;
  let glCanvas: HTMLCanvasElement;
  let overlay: HTMLCanvasElement;
  let renderer = $state.raw<MapRenderer>();
  let hovered = $state<number | undefined>();
  let pointer = $state({ x: 0, y: 0 });

  const touches = new Map<number, { x: number; y: number }>();
  let moved = 0;

  onMount(() => {
    const map = new MapRenderer(glCanvas, overlay, graph);
    const observer = new ResizeObserver(([entry]) => map.resize(entry.contentRect.width, entry.contentRect.height));
    map.resize(host.clientWidth, host.clientHeight);
    observer.observe(host);
    const start = graph.get(settings.startSystem);
    if (view.pose) map.camera.apply(view.pose);
    else map.camera.frame(route.path.length ? route.path : start ? around(start.index) : graph.systems.map((s) => s.index), inset);
    renderer = map;
    const unsubscribe = intel.onKill((kill) => {
      const system = graph.get(kill.systemId);
      // Dopo una pausa la diretta recupera anche kill di molti minuti prima.
      if (system && Date.now() - kill.time < JUST_NOW) map.pulse(system.index);
    });
    return () => {
      unsubscribe();
      observer.disconnect();
      view.pose = map.camera.pose;
      map.destroy();
    };
  });

  function around(index: number): number[] {
    const { hops } = graph.explore(index, { maxHops: 12 });
    return graph.systems.filter((s) => hops[s.index] >= 0).map((s) => s.index);
  }

  $effect(() => {
    void intel.version;
    renderer?.setDots(graph.systems.map((s) => dotOf(s, view.mode)));
  });

  $effect(() => {
    if (!renderer) return;
    renderer.scene = {
      path: route.path, progress: route.progress, turn: route.turn, stops: route.stops, done: route.done,
      avoid: new Set(settings.avoid.flatMap((id) => graph.get(id)?.index ?? [])),
      places: new Map(settings.places.flatMap((p) => { const s = graph.get(p.systemId); return s ? [[s.index, p.name] as const] : []; })),
      wormholes: settings.useWormholes ? intel.wormholes : [], storms: intel.storms,
      pilot: pilot.systemId ? graph.get(pilot.systemId)?.index : undefined,
      selected: view.selected, hovered,
    };
  });

  $effect(() => {
    const { frame } = view;
    if (!renderer || !frame.length) return;
    // Solo su richiesta: un cambio di larghezza non deve spostare la mappa.
    renderer.camera.frame(frame, untrack(() => inset));
    view.frame = [];
  });

  const local = (event: { clientX: number; clientY: number }) => {
    const box = host.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  function down(event: PointerEvent) {
    overlay.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, local(event));
    moved = 0;
  }

  function move(event: PointerEvent) {
    const p = local(event);
    const last = touches.get(event.pointerId);
    if (!last) {
      pointer = p;
      hovered = renderer?.camera.pick(p.x, p.y);
      return;
    }
    const other = [...touches].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(p.x - other.x, p.y - other.y);
      if (before > 0) renderer?.camera.zoomAt((p.x + other.x) / 2, (p.y + other.y) / 2, after / before);
      moved += 10;
    } else {
      renderer?.camera.pan(p.x - last.x, p.y - last.y);
      moved += Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
    }
    if (moved > 5) hovered = undefined;
    touches.set(event.pointerId, p);
  }

  function up(event: PointerEvent) {
    touches.delete(event.pointerId);
    if (moved > 5 || event.type === 'pointercancel') return;
    const p = local(event);
    view.selected = renderer?.camera.pick(p.x, p.y);
    if (view.selected !== undefined) play('click');
  }

  function wheel(event: WheelEvent) {
    event.preventDefault();
    const p = local(event);
    renderer?.camera.zoomAt(p.x, p.y, Math.exp(-event.deltaY * 0.0016));
  }

  function key(event: KeyboardEvent) {
    const step = 60;
    const pans: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (pans[event.key]) renderer?.camera.pan(...pans[event.key]);
    else if (event.key === '+' || event.key === '-') renderer?.camera.zoomAt(host.clientWidth / 2, host.clientHeight / 2, event.key === '+' ? 1.3 : 1 / 1.3);
    else if (event.key === 'Escape') view.selected = undefined;
    else return;
    event.preventDefault();
  }
</script>

<div class="map" bind:this={host}>
  <canvas bind:this={glCanvas}></canvas>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <canvas class={{ pointing: hovered !== undefined }} bind:this={overlay} tabindex="0" aria-label={t.explore.map.aria}
    onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onpointerleave={() => (hovered = undefined)} onwheel={wheel} onkeydown={key}></canvas>
  {#if hovered !== undefined}<MapTooltip system={graph.systems[hovered]} x={pointer.x} y={pointer.y} />{/if}
</div>

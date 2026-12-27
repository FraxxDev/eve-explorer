<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import type { SlotKind } from '../../lib/data/types.ts';
  import type { FitStats } from '../../lib/fitting/engine.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import { editor } from './editor.svelte.ts';
  import { arc, point, RACKS, slotAngle } from './ring-geometry.ts';

  const { stats }: { stats?: FitStats } = $props();
  const LABELS: Record<SlotKind, string> = { high: 'alto', medium: 'medio', low: 'basso', rig: 'rig' };

  const slots = $derived((Object.keys(RACKS) as SlotKind[]).flatMap((kind) =>
    Array.from({ length: 8 }, (_, index) => ({ kind, index })).filter(({ kind: k, index }) => index < (k === 'rig' ? 3 : 8))
      .map((ref) => {
        const angle = slotAngle(ref.kind, ref.index);
        return { ...ref, angle, ...point(angle, 41.3), exists: ref.index < editor.hull.slots[ref.kind], item: editor.itemAt(ref.kind, ref.index) };
      })));
  const ratio = ([used, total]: [number, number]) => (total ? Math.min(1, used / total) : 0);

  function drop(event: DragEvent, kind: SlotKind, index: number) {
    event.preventDefault();
    const [action, a, b] = (event.dataTransfer?.getData('text/plain') ?? '').split(':');
    if (action === 'module') editor.addModule(Number(a), { kind, index });
    if (action === 'slot') editor.move({ kind: a as SlotKind, index: Number(b) }, { kind, index });
  }

  function dropHull(event: DragEvent) {
    event.preventDefault();
    const [action, id] = (event.dataTransfer?.getData('text/plain') ?? '').split(':');
    if (action === 'hull') editor.newFit(Number(id));
    if (action === 'module') editor.addModule(Number(id));
  }
</script>

<div class="ring" role="group" aria-label="Slot della nave" ondragover={(e) => e.preventDefault()} ondrop={dropHull}>
  <div class="hull"><TypeIcon id={editor.hull.id} name={editor.hull.name} kind="render" size={512} /></div>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="47.6" class="rim" />
    <circle cx="50" cy="50" r="46.7" class="rim thin" />
    <circle cx="50" cy="50" r="35.8" class="rim thin" />
    {#each slots as s (s.kind + s.index)}
      <path d={arc(s.angle - 4.9, s.angle + 4.9, 41.3)} class={['cell', { exists: s.exists }]} />
    {/each}
    {#each [['calibration', -84, -46], ['cpu', 93, 134], ['power', 180, 136]] as const as [name, from, to] (name)}
      <path d={arc(from, to, 48.7)} class="gauge" />
      {#if stats && ratio(stats[name]) > 0}
        <path d={arc(from, from + (to - from) * ratio(stats[name]), 48.7)} class={[`gauge ${name}`, { over: stats[name][0] > stats[name][1] }]} />
      {/if}
    {/each}
  </svg>
  {#each slots.filter((s) => s.exists) as s (s.kind + s.index)}
    {const name = $derived(s.item ? game.typeName(s.item.type_id) : `Slot ${LABELS[s.kind]} ${s.index + 1} vuoto`)}
    <button class={[`slot ${s.kind}`, { filled: s.item, on: editor.slot?.kind === s.kind && editor.slot.index === s.index, off: s.item?.state === 'offline', active: s.item?.state === 'active' }]}
      style:left="{s.x}%" style:top="{s.y}%" style:--turn="{s.angle}deg" title={name} aria-label={name} draggable={!!s.item}
      ondragstart={(e) => e.dataTransfer?.setData('text/plain', `slot:${s.kind}:${s.index}`)}
      ondragover={(e) => e.preventDefault()} ondrop={(e) => { e.stopPropagation(); drop(e, s.kind, s.index); }}
      onclick={() => (editor.slot = { kind: s.kind, index: s.index })}
      oncontextmenu={(e) => { e.preventDefault(); editor.removeSlot(s); }}>
      {#if s.item}<TypeIcon id={s.item.type_id} {name} size={64} />{#if s.item.charge}<i></i>{/if}{/if}
    </button>
  {/each}
  {#if stats}
    <div class="corner right">
      <span class="dim"><Help about="resources" /> CPU</span><b class={{ bad: stats.cpu[0] > stats.cpu[1] }}>{stats.cpu[0].toFixed(1)}/{stats.cpu[1].toFixed(1)}</b>
      <span class="dim">Power Grid</span><b class={{ bad: stats.power[0] > stats.power[1] }}>{stats.power[0].toFixed(1)}/{stats.power[1].toFixed(1)}</b>
    </div>
    <div class="corner left">
      <span class="dim">Calibrazione</span><b class={{ bad: stats.calibration[0] > stats.calibration[1] }}>{stats.calibration[0]}/{stats.calibration[1]}</b>
      <span class="dim">Stiva</span><b class={{ bad: stats.cargo[0] > stats.cargo[1] }}>{stats.cargo[0].toFixed(1)}/{stats.cargo[1].toFixed(0)} m³</b>
    </div>
  {/if}
</div>

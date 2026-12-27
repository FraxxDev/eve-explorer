<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { game } from '../../lib/state/game.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import { editor } from './editor.svelte.ts';

  const ref = $derived(editor.slot);
  const item = $derived(ref && editor.itemAt(ref.kind, ref.index));
  const module = $derived(item && game.modules.get(item.type_id));
  const charges = $derived(module?.charges
    ? [...game.charges.values()].filter((c) => module.charges!.includes(c.groupId) && (!module.chargeSize || c.size === module.chargeSize) && c.volume <= (module.capacity ?? 0))
    : []);
</script>

<div class="slot-editor">
  {#if ref && item && module}
    <TypeIcon id={module.id} name={module.name} size={36} />
    <div class="grow"><b class="bright">{module.name}</b><br /><span class="dim small">CPU {module.cpu} · Power {module.power}</span></div>
    {#if charges.length}
      <select class="input" aria-label="Carica" value={item.charge?.type_id ?? 0} onchange={(e) => editor.setCharge(ref, Number(e.currentTarget.value) || undefined)}>
        <option value={0}>Senza carica</option>
        {#each charges as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
      </select>
    {/if}
    {#if ref.kind === 'high' || ref.kind === 'medium'}
      <button class={['btn', { on: item.state === 'active' }]} onclick={() => editor.setState(ref, item.state === 'active' ? 'online' : 'active')}>{item.state === 'active' ? 'Acceso' : 'Spento'}</button><Help about="active" />
    {/if}
    <button class="btn icon danger" aria-label="Smonta {module.name}" title="Smonta" onclick={() => editor.removeSlot(ref)}><Icon name="trash" /></button>
  {:else}
    <p class="dim">{ref ? 'Slot vuoto: scegli un modulo dall\'elenco.' : 'Clicca uno slot per modificarlo, trascina i moduli dall\'elenco. Tasto destro per smontare.'}</p>
  {/if}
</div>

<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify } from '../../lib/state/notices.svelte.ts';
  import { editor } from './editor.svelte.ts';
  import { t } from '../../lib/i18n/index.ts';

  let name = $state('');

  function add() {
    const id = game.typeId(name.trim());
    if (id === undefined) return notify(t.fit.cargo.notFound, 'warn');
    editor.setCargo(id, (editor.cargo.find((i) => i.type_id === id)?.quantity ?? 0) + 1);
    name = '';
  }
</script>

<section class="panel">
  <header><h2>{t.fit.cargo.title} <Help about="hold" /></h2></header>
  <div class="cargo">
    {#each editor.cargo as item (item.type_id)}
      <label class="row"><span class="grow">{game.typeName(item.type_id)}</span><input class="input" type="number" min="0" value={item.quantity ?? 1} onchange={(e) => editor.setCargo(item.type_id, Number(e.currentTarget.value))} /></label>
    {/each}
    <form class="row" onsubmit={(e) => { e.preventDefault(); add(); }}>
      <input class="input" bind:value={name} placeholder={t.fit.cargo.placeholder} aria-label={t.fit.cargo.itemLabel} /><button class="btn">{t.fit.cargo.add}</button>
    </form>
  </div>
</section>

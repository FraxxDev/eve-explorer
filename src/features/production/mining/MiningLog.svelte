<script lang="ts">
  import { getMining } from '../../../lib/api/character.ts';
  import { sumMined, type LogGroup } from '../../../lib/domain/mining.ts';
  import { locale, t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import { int, isk } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import { Personal } from '../../../lib/state/personal.svelte.ts';
  import NeedsAccess from '../../../lib/ui/NeedsAccess.svelte';
  import type { OreValues } from './values.svelte.ts';

  const { values }: { values: OreValues } = $props();
  const GROUPS: LogGroup[] = ['day', 'ore', 'system'];
  const log = new Personal('esi-industry.read_character_mining.v1', getMining);
  const dates = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

  const label = (key: string) => (settings.miningGroup === 'day' ? dates.format(Date.parse(key))
    : settings.miningGroup === 'ore' ? game.typeName(Number(key)) : game.graph.get(Number(key))?.name ?? `#${key}`);
  const rows = $derived([...sumMined(log.rows ?? [], game.typeVolume, values.perM3, settings.miningGroup)]
    .sort(([a, x], [b, y]) => (settings.miningGroup === 'day' ? b.localeCompare(a) : y.value - x.value || y.volume - x.volume)));
  const total = $derived(sumMined(log.rows ?? [], game.typeVolume, values.perM3).get(''));
  /** Un valore incompleto si riconosce dall'asterisco. */
  const worth = (row: { value: number; unpriced: number }) => (!values.ready ? (values.failure ? '–' : '…') : row.unpriced && !row.value ? '–' : `${isk(row.value)}${row.unpriced ? '*' : ''}`);
</script>

<section class="panel mining-log">
  <header><h2 class="grow">{t.mining.panels.log} <Help about="miningLog" /></h2></header>
  {#if log.who === undefined}<div class="body"><NeedsAccess /></div>
  {:else}
    <div class="tools row" role="group" aria-label={t.mining.log.groupBy}>{#each GROUPS as group (group)}<button class={['btn', { on: settings.miningGroup === group }]} aria-pressed={settings.miningGroup === group} onclick={() => (settings.miningGroup = group)}>{t.mining.log.groups[group]}</button>{/each}</div>
    <div class="body flush">
      {#if log.failure}<div class="note bad">{t.mining.unavailable(log.failure)} <button class="link" onclick={log.retry}>{t.mining.retry}</button></div>
      {:else if !total}<p class="empty">{log.rows ? t.mining.log.none : t.mining.reading}</p>
      {:else}
        <table class="table"><thead><tr><th>{t.mining.log.groups[settings.miningGroup]}</th><th class="num">{t.mining.log.units}</th><th class="num">m³</th><th class="num">{t.mining.log.value}</th></tr></thead><tbody>
          <tr class="sum"><td>{t.mining.log.total}</td><td class="num">{int(total.units)}</td><td class="num">{int(total.volume)}</td><td class="num">{worth(total)}</td></tr>
          {#each rows as [key, row] (key)}<tr><td>{label(key)}</td><td class="num">{int(row.units)}</td><td class="num">{int(row.volume)}</td><td class="num bright">{worth(row)}</td></tr>{/each}
        </tbody></table>
        {#if values.ready && total.unpriced}<p class="note warn">{t.mining.log.unpriced(int(Math.ceil(total.unpriced)))}</p>{/if}
      {/if}
    </div>
  {/if}
</section>

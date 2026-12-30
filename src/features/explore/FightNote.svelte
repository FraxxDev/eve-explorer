<script lang="ts">
  /** Riassunto dell'ultimo scontro nel sistema: quando, quanto, dove e chi. Il resoconto intero sta su zKillboard. */
  import { allianceName } from '../../lib/api/esi.ts';
  import { loadInteriors } from '../../lib/data/interiors.ts';
  import { relatedUrl, type Fight } from '../../lib/domain/battles.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { ago, clock, isk } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Rich from '../../lib/ui/Rich.svelte';

  const { fight }: { fight: Fight } = $props();
  const isGate = $derived(fight.place !== undefined && fight.place >= 50_000_000 && fight.place < 60_000_000);

  async function gateName(system: number, gate: number): Promise<string | undefined> {
    const target = (await loadInteriors())[system]?.gates.find(([id]) => id === gate)?.[1];
    return target === undefined ? undefined : game.graph.get(target)?.name;
  }
</script>

<div class={['note fight', fight.ongoing ? 'bad' : 'warn']}>
  <h3>{t.explore.fight.title(fight.fleet, fight.ongoing)} <Help about="fight" /></h3>
  <p class="small">{t.explore.fight.when(clock(fight.start), clock(fight.end), ago(fight.end), fight.ongoing)}</p>
  <p class="small">{t.explore.fight.losses(fight.kills, fight.pods, isk(fight.value))} · {t.explore.fight.attackers(fight.attackers)}</p>
  {#if isGate}
    {#await gateName(fight.systemId, fight.place!) then name}{#if name}<p class="small"><Rich text={t.explore.fight.atGate(name)} /></p>{/if}{:catch}{''}{/await}
  {/if}
  <dl class="fight-sides small">
    {#if fight.ships.length}
      <dt>{t.explore.fight.ships}</dt>
      <dd>{fight.ships.map((s) => `${game.typeName(s.id)} ${s.count}`).join(', ')}</dd>
    {/if}
    {#if fight.losers.length}
      <dt>{t.explore.fight.losers}</dt>
      <dd>{#each fight.losers as side, i (side.id)}{i ? ', ' : ''}{#await allianceName(side.id)}…{:then name}{name}{:catch}#{side.id}{/await} {side.count}{/each}</dd>
    {/if}
    {#if fight.winners.length}
      <dt>{t.explore.fight.winners}</dt>
      <dd>{#each fight.winners as side, i (side.id)}{i ? ', ' : ''}{#await allianceName(side.id)}…{:then name}{name}{:catch}#{side.id}{/await} {side.count}{/each}</dd>
    {/if}
  </dl>
  {#if !fight.ongoing}<p class="dim small">{t.explore.fight.weight}</p>{/if}
  <a class="small" href={relatedUrl(fight)} target="_blank" rel="noreferrer">{t.explore.fight.report}</a>
</div>

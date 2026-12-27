<script lang="ts">
  import { PLANETS } from '../../../lib/domain/planets.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { colonies, type MyColony } from '../../../lib/state/colonies.svelte.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { pilot } from '../../../lib/state/pilot.svelte.ts';
  import { duration, int } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import TypeIcon from '../../../lib/ui/TypeIcon.svelte';
  import NeedsAccess from '../../../lib/ui/NeedsAccess.svelte';
  import { planner } from './planner.svelte.ts';

  /** Skill che aumenta il numero di colonie: una più il suo livello. */
  const CONSOLIDATION = 2495;
  const DAY = 86_400_000;
  const slots = $derived(pilot.skills && 1 + (pilot.skills[CONSOLIDATION] ?? 0));
  const { now } = $derived(colonies);

  function show(colony: MyColony, i: number) {
    const { program, resource } = colony.state.extractors[i];
    planner.program = { base: program.base, hours: Math.round(program.length / 3600) };
    planner.resource = resource;
  }
</script>

<section class="panel colonies">
  <header><h2 class="grow">{t.planets.panels.colonies} <Help about="colonies" /></h2>{#if colonies.list && slots}<span class="dim small">{t.planets.colonies.slots(colonies.list.length, slots)}</span>{/if}</header>
  <div class="body flush">
    {#if !pilot.can('esi-planets.manage_planets.v1')}<NeedsAccess />
    {:else}
      {#if colonies.failure}<p class="note bad">{t.planets.colonies.failed(colonies.failure)}</p>{/if}
      {#each colonies.list as colony (colony.id)}
        <article class="colony">
          <div class="row">
            <TypeIcon id={PLANETS[colony.kind].type} name={colony.name} size={30} />
            <div class="grow"><h3>{colony.name}</h3><p class="dim small">{t.planets.kinds[colony.kind]} · {t.planets.colonies.level(colony.state.plan.level)}</p></div>
            {#if colony.state.plan.factories.length}<button class="btn" onclick={() => planner.copy(colony)}>{t.planets.colonies.open}</button>{/if}
          </div>
          {#each colony.state.extractors as e, i (i)}
            {const left = $derived(e.ends - now)}
            <button class="item extractor" title={t.planets.colonies.showProgram} onclick={() => show(colony, i)}>
              <span class="grow ellipsis">{game.typeName(e.resource)}</span><span class="dim small">{t.planets.perHour(int(e.perHour))}</span>
              <b class={left <= 0 ? 'bad' : left < DAY / 4 ? 'warn' : 'bright'}>{left <= 0 ? t.planets.colonies.ended : duration(left)}</b>
              <progress max="1" value={Math.min(1, (now - e.started) / (e.ends - e.started))}></progress>
            </button>
          {/each}
          <div class="row wrap tags">
            {#if colony.state.idle}<span class="tag warn">{t.planets.colonies.idle(colony.state.idle)}</span>{/if}
            {#if colony.surplus}<span class="tag warn">{t.planets.colonies.surplus(game.typeName(colony.surplus.resource), Math.round(colony.surplus.share * 100))}</span>{/if}
            {#if colony.full}<span class={['tag', colony.full <= now ? 'bad' : 'warn']}>{colony.full <= now ? t.planets.colonies.full : t.planets.colonies.fullIn(duration(colony.full - now))}</span>{/if}
            <span class="dim small">{t.planets.colonies.seen(duration(now - colony.updated))}</span>
          </div>
        </article>
      {:else}{#if !colonies.failure}<p class="empty">{colonies.list ? t.planets.colonies.none : t.planets.colonies.loading}</p>{/if}{/each}
    {/if}
  </div>
</section>

<script lang="ts">
  /** Resa di un estrattore ciclo per ciclo, contro ciò che le fabbriche di base riescono a usare. */
  import { averageRate, cyclesOf, programOf } from '../../../lib/domain/planets.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { duration, int } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import { planner } from './planner.svelte.ts';

  const DAYS = [1, 2, 4, 7, 14];
  const HOUR_MS = 3_600_000;
  /** Risorse che una fabbrica di base usa in un'ora. */
  const BASIC = 6000;
  const [LEFT, RIGHT, TOP, BOTTOM] = [52, 8, 10, 20];

  let width = $state(330);
  let space = $state(200);
  let at = $state<number | undefined>();
  const height = $derived(Math.max(150, space));
  const base = $derived(Math.max(1, planner.program.base || 1));
  const program = $derived(programOf(base, Math.min(336, Math.max(1, planner.program.hours || 1))));
  /** Pezzi all'ora in ogni ciclo. */
  const rates = $derived(cyclesOf(program).map((n) => (n * 3600) / program.cycle));
  const average = $derived(averageRate(program));
  const peak = $derived(Math.max(BASIC, ...rates) * 1.05);
  const x = $derived((i: number) => LEFT + (i / rates.length) * (width - LEFT - RIGHT));
  const y = $derived((n: number) => TOP + (1 - n / peak) * (height - TOP - BOTTOM));
  const factories = $derived(Math.max(1, Math.floor(average / BASIC)));

  function move(event: PointerEvent & { currentTarget: SVGSVGElement }) {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    at = Math.max(0, Math.min(rates.length - 1, Math.floor(((px - LEFT) / (width - LEFT - RIGHT)) * rates.length)));
  }
</script>

<section class="panel program">
  <header><h2 class="grow">{t.planets.panels.program} <Help about="program" /></h2>{#if planner.resource}<span class="dim small ellipsis">{game.typeName(planner.resource)}</span>{/if}</header>
  <div class="body">
    <div class="pair">
      <label class="field"><span>{t.planets.program.base}</span><input class="input" type="number" min="1" bind:value={planner.program.base} /></label>
      <label class="field"><span>{t.planets.program.hours}</span><input class="input" type="number" min="1" max="336" bind:value={planner.program.hours} /></label>
    </div>
    <div class="plot" bind:clientWidth={width} bind:clientHeight={space}>
      <svg {width} {height} role="img" aria-label={t.planets.program.label(int(average), duration(program.length * 1000))} onpointermove={move} onpointerleave={() => (at = undefined)}>
        {#each [0, peak / 2, peak] as tick (tick)}<line class="grid" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} /><text x={LEFT - 6} y={y(tick)} dy="0.32em" text-anchor="end">{int(tick)}</text>{/each}
        {#each rates as rate, i (i)}<rect class={['cycle', { on: at === i }]} x={x(i)} width={Math.max(0.5, x(i + 1) - x(i) - (rates.length < 120 ? 1 : 0))} y={y(rate)} height={y(0) - y(rate)} />{/each}
        <line class="mean" x1={LEFT} x2={width - RIGHT} y1={y(average)} y2={y(average)} />
        <line class="use" x1={LEFT} x2={width - RIGHT} y1={y(factories * BASIC)} y2={y(factories * BASIC)} />
        <text x={LEFT} y={height - 5}>0</text><text x={width - RIGHT} y={height - 5} text-anchor="end">{duration(program.length * 1000)}</text>
      </svg>
      {#if at !== undefined}<p class="readout small" style:left="{Math.max(0, Math.min(width - 190, x(at) + (x(at) > width / 2 ? -202 : 12)))}px"><b class="bright">{t.planets.perHour(int(rates[at]))}</b><br />{t.planets.program.after(duration(at * program.cycle * 1000))}</p>{/if}
    </div>
    <p class="small keys"><span class="mean-key"></span>{t.planets.program.average(int(average))}<span class="use-key"></span>{t.planets.program.use(factories)}</p>
    <table class="table small"><thead><tr><th>{t.planets.program.restart}</th><th class="num">{t.planets.program.rate}</th><th class="num">{t.planets.program.loss}</th></tr></thead><tbody>
      {#each DAYS as day (day)}
        {const rate = $derived(averageRate(programOf(base, day * 24)))}
        <tr><td><button class="link" onclick={() => (planner.program.hours = day * 24)}>{t.planets.program.days(day)}</button></td><td class="num bright">{int(rate)}</td><td class="num dim">{day === 1 ? '–' : `${int((rate / averageRate(programOf(base, 24)) - 1) * 100)}%`}</td></tr>
      {/each}
    </tbody></table>
    <p class="dim small">{t.planets.program.duration(duration(HOUR_MS * (program.cycle / 3600)))}</p>
  </div>
</section>

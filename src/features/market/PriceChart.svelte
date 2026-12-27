<script lang="ts">
  import { locale, t } from '../../lib/i18n/index.ts';
  import { lastDays, type DayPrice } from '../../lib/domain/market.ts';
  import { int, isk, price } from '../../lib/ui/format.ts';

  const { history }: { history: DayPrice[] } = $props();
  const RANGES = [[30, t.market.chart.ranges.month], [90, t.market.chart.ranges.quarter], [400, t.market.chart.ranges.year]] as const;
  const GAP = 26;
  const VOLUMES = 56;
  const AXIS = 20;
  const LEFT = 64;
  const RIGHT = 10;
  const TOP = 8;
  /** Sotto questa altezza il grafico non si legge. */
  const LOWEST = 190;
  const DAY = 86_400_000;
  const short = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const long = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const uid = $props.id();

  let range = $state<number>(90);
  let width = $state(700);
  let space = $state(320);
  let at = $state<number | undefined>();

  // Il grafico riempie la scheda, anche quando la si allarga.
  const height = $derived(Math.max(LOWEST, space));
  const prices = $derived(height - TOP - GAP - VOLUMES - AXIS);
  const days = $derived(lastDays(history, range));
  const first = $derived(days[0].day);
  const span = $derived(Math.max(DAY, days[days.length - 1].day - first));
  const x = $derived((day: number) => LEFT + ((day - first) / span) * (width - LEFT - RIGHT));

  // La scala segue i prezzi medi: un singolo scambio assurdo non deve schiacciare la linea.
  const scale = $derived.by(() => {
    const averages = days.map((d) => d.average);
    const [low, high] = [Math.min(...averages), Math.max(...averages)];
    const margin = Math.max((high - low) * 0.35, high * 0.02);
    return { low: Math.max(0, low - margin), high: high + margin };
  });
  const y = $derived((value: number) => TOP + prices * (1 - (value - scale.low) / (scale.high - scale.low)));
  const ticks = $derived.by(() => {
    const raw = (scale.high - scale.low) / Math.max(3, Math.floor(prices / 45));
    const unit = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= raw)!;
    const start = Math.ceil(scale.low / step);
    return Array.from({ length: Math.floor(scale.high / step) - start + 1 }, (_, i) => (start + i) * step);
  });
  const dates = $derived.by(() => {
    const n = Math.max(2, Math.min(6, Math.floor(width / 120)));
    return Array.from({ length: n }, (_, i) => first + (span * i) / (n - 1));
  });
  const peak = $derived(Math.max(1, ...days.map((d) => d.volume)));
  const base = $derived(TOP + prices + GAP + VOLUMES);
  const bar = $derived(Math.max(1, Math.min(14, ((width - LEFT - RIGHT) / (span / DAY + 1)) - 2)));

  const line = $derived(days.map((d, i) => `${i ? 'L' : 'M'}${x(d.day).toFixed(1)} ${y(d.average).toFixed(1)}`).join(''));
  const band = $derived(`M${days.map((d) => `${x(d.day).toFixed(1)} ${y(d.highest).toFixed(1)}`).join('L')}L${days.toReversed().map((d) => `${x(d.day).toFixed(1)} ${y(d.lowest).toFixed(1)}`).join('L')}Z`);
  const shown = $derived(at === undefined ? undefined : days[at]);

  function move(event: PointerEvent & { currentTarget: SVGSVGElement }) {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const day = first + ((px - LEFT) / (width - LEFT - RIGHT)) * span;
    at = days.reduce((best, d, i) => (Math.abs(d.day - day) < Math.abs(days[best].day - day) ? i : best), 0);
  }
  function key(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    at = Math.max(0, Math.min(days.length - 1, (at ?? days.length) + (event.key === 'ArrowLeft' ? -1 : 1)));
  }
</script>

<div class="chart">
  <div class="row ranges" role="group" aria-label={t.market.chart.period}>
    {#each RANGES as [value, label] (value)}<button class={['btn', { on: range === value }]} aria-pressed={range === value} onclick={() => { range = value; at = undefined; }}>{label}</button>{/each}
  </div>
  <div class="plot" bind:clientWidth={width} bind:clientHeight={space}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <svg {width} {height} role="img" aria-label={t.market.chart.label} tabindex="0"
      onpointermove={move} onpointerdown={move} onpointerleave={() => (at = undefined)} onblur={() => (at = undefined)} onkeydown={key}>
      <clipPath id={uid}><rect x={LEFT} y={TOP} width={Math.max(0, width - LEFT - RIGHT)} height={prices} /></clipPath>
      {#each ticks as tick (tick)}<line class="grid" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} /><text x={LEFT - 8} y={y(tick)} dy="0.32em" text-anchor="end">{tick >= 1e6 ? isk(tick) : price(tick)}</text>{/each}
      <g clip-path="url(#{uid})"><path class="band" d={band} /><path class="average" d={line} /></g>
      <text x={LEFT} y={TOP + prices + GAP - 8}>{t.market.chart.volume}</text>
      <text x={LEFT - 8} y={base - VOLUMES} dy="0.7em" text-anchor="end">{int(peak)}</text>
      {#each days as d, i (d.day)}<rect class={['volume', { on: at === i }]} x={x(d.day) - bar / 2} width={bar} y={base - (d.volume / peak) * VOLUMES} height={(d.volume / peak) * VOLUMES} />{/each}
      <line class="grid" x1={LEFT} x2={width - RIGHT} y1={base} y2={base} />
      {#each dates as date, i (i)}<text x={x(date)} y={height - 5} text-anchor={i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}>{short.format(date)}</text>{/each}
      {#if shown}<line class="cross" x1={x(shown.day)} x2={x(shown.day)} y1={TOP} y2={base} /><circle class="point" cx={x(shown.day)} cy={y(shown.average)} r="4.5" />{/if}
    </svg>
    {#if shown}
      <div class="readout" role="status" style:left="{Math.max(0, Math.min(width - 190, x(shown.day) + (x(shown.day) > width / 2 ? -202 : 12)))}px">
        <b class="bright">{price(shown.average)} ISK</b> <span class="dim small">{t.market.chart.average}</span>
        <p class="small">{t.market.chart.range(price(shown.lowest), price(shown.highest))}</p>
        <p class="small">{t.market.chart.count(int(shown.volume))}</p>
        <p class="small dim">{long.format(shown.day)}</p>
      </div>
    {/if}
  </div>
  <details>
    <summary class="dim small">{t.market.chart.asTable}</summary>
    <div class="numbers"><table class="table"><thead><tr><th>{t.market.chart.day}</th><th class="num">{t.market.chart.mean}</th><th class="num">{t.market.chart.min}</th><th class="num">{t.market.chart.max}</th><th class="num">{t.market.pieces}</th></tr></thead><tbody>
      {#each days.toReversed() as d (d.day)}<tr><td>{long.format(d.day)}</td><td class="num bright">{price(d.average)}</td><td class="num">{price(d.lowest)}</td><td class="num">{price(d.highest)}</td><td class="num">{int(d.volume)}</td></tr>{/each}
    </tbody></table></div>
  </details>
</div>

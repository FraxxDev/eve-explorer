/** Prezzi e valore di tutto ciò che si estrae, condivisi da tabella e registro. */
import { bulkPrices, type BulkPrice } from '../../../lib/api/fuzzwork.ts';
import { HUBS } from '../../../lib/config.ts';
import type { ProductionData } from '../../../lib/data/types.ts';
import { salesTax } from '../../../lib/domain/market.ts';
import { oreValue, refineTax, refineYield } from '../../../lib/domain/mining.ts';
import { brokerFee } from '../../../lib/domain/selling.ts';
import { game } from '../../../lib/state/game.svelte.ts';
import { settings } from '../../../lib/state/settings.svelte.ts';
import { within } from '../industry/calculator.svelte.ts';
import { explain } from '../../../lib/state/personal.svelte.ts';
import { levelOf } from '../industry/skills.ts';

export class OreValues {
  private quotes = $state.raw<{ station: number; prices: Record<number, BulkPrice> } | undefined>();
  failure = $state('');
  private attempt = $state(0);
  private data: ProductionData;

  hub = $derived(HUBS.find((h) => h.name === settings.marketHub) ?? HUBS[0]);
  private prices = $derived(this.quotes?.station === this.hub.station ? this.quotes!.prices : undefined);
  ready = $derived(!!this.prices);
  /** Minerali ottenuti in stazione, prima della tassa. */
  yield = $derived(refineYield(within(settings.miningBase, 30, 50) / 100, levelOf('miningReprocessing'), levelOf('miningEfficiency'), settings.miningProcessing));
  tax = $derived(refineTax(within(settings.miningStanding, -10, 10)));

  rows = $derived.by(() => {
    const now = settings.miningSale === 'now';
    const kept = 1 - salesTax(levelOf('accounting')) - (now ? 0 : brokerFee(levelOf('broker')));
    const priceOf = (type: number) => this.prices?.[type]?.[now ? 'buy' : 'sell'];
    const refined = this.yield * (1 - this.tax);
    return this.data.ores.map((ore) => ({ ore, name: game.typeName(ore.id), value: oreValue(ore, game.typeVolume(ore.id), priceOf, kept, refined) }));
  });
  private tops = $derived(new Map(this.rows.map((r) => [r.ore.id, r.value.top])));
  /** ISK per m³ nella forma che rende di più. */
  perM3 = (type: number): number | undefined => this.tops.get(type);

  /** Da creare nell'avvio di un componente. */
  constructor(data: ProductionData) {
    this.data = data;
    const types = data.ores.flatMap((o) => [o.id, o.compressed, ...o.yields.map(([type]) => type)]);
    $effect(() => {
      void this.attempt;
      const { station } = this.hub;
      this.failure = '';
      let current = true;
      bulkPrices(station, types).then(
        (prices) => { if (current) this.quotes = { station, prices }; },
        (e) => { if (current) this.failure = explain(e); },
      );
      return () => (current = false);
    });
  }

  retry = () => this.attempt++;
}

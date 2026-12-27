/** Dati dell'oggetto aperto, condivisi dalle schede del Mercato: ordini in ogni hub e storico di quello scelto. */
import { averageOver, type DayPrice, type Level } from '../../lib/domain/market.ts';
import { loadBooks, loadHistory, market, type HubBook } from './market.svelte.ts';

export const pieces = (rows: Level[]): number => rows.reduce((sum, l) => sum + l.volume, 0);

export class ItemData {
  private books = $state.raw<{ item: number; list: HubBook[] } | undefined>();
  private history = $state.raw<{ key: string; days: DayPrice[] } | undefined>();
  failure = $state('');

  private key = $derived(`${market.hub.region}:${market.item}`);
  list = $derived(this.books?.item === market.item ? this.books!.list : []);
  book = $derived(this.list.find((b) => b.hub.name === market.hub.name));
  days = $derived(this.history?.key === this.key ? this.history!.days : undefined);
  /** Prezzo medio dell'ultimo mese. */
  month = $derived(this.days && averageOver(this.days, 30));

  /** Da creare nell'avvio di un componente: ricarica quando cambiano oggetto, hub o `tick`. */
  constructor(tick: () => number) {
    const explain = (e: unknown) => (this.failure = e instanceof Error ? e.message : String(e));
    $effect(() => {
      tick();
      const { item } = market;
      this.failure = '';
      if (item !== undefined) loadBooks(item).then((list) => { if (item === market.item) this.books = { item, list }; }, explain);
    });
    $effect(() => {
      tick();
      const { key } = this;
      if (market.item !== undefined) loadHistory(market.hub, market.item).then((days) => { if (key === this.key) this.history = { key, days }; }, explain);
    });
  }
}

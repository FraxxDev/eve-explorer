/** Prezzi di molti oggetti in una stazione con una richiesta sola, già riassunti da Fuzzwork (market.fuzzwork.co.uk). */
import { FUZZWORK } from '../config.ts';
import { cached } from '../db.ts';
import { request } from './http.ts';

export interface BulkPrice {
  /** Quanto paga chi compra subito: media del 5% di offerte migliori, così una sola offerta strana non conta. */
  buy: number;
  /** A quanto si compra subito, con lo stesso criterio. */
  sell: number;
  /** Pezzi richiesti da chi compra in quella stazione. */
  wanted: number;
}

const CHUNK = 200;

/** Contano solo gli ordini piazzati in quella stazione. Un oggetto senza ordini vale 0. */
export const bulkPrices = (station: number, types: number[]) => {
  const ids = [...new Set(types)].sort((a, b) => a - b);
  return cached<Record<number, BulkPrice>>(`bulk:${station}:${ids.join()}`, 30 * 60_000, async () => {
    const prices: Record<number, BulkPrice> = {};
    for (let i = 0; i < ids.length; i += CHUNK) {
      const rows: Record<string, any> = await (await request(`${FUZZWORK}/?station=${station}&types=${ids.slice(i, i + CHUNK).join()}`)).json();
      for (const [id, r] of Object.entries(rows)) prices[Number(id)] = { buy: Number(r.buy.percentile), sell: Number(r.sell.percentile), wanted: Number(r.buy.volume) };
    }
    return prices;
  });
};

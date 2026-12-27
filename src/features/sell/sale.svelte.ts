/** Ultimo confronto di Vendi: resta disponibile, e continua a caricarsi, anche cambiando sezione. */
import { t } from '../../lib/i18n/index.ts';
import type { CargoLine } from '../../lib/domain/market.ts';
import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
import { loadMarkets, type Markets } from './find-buyers.ts';

class Sale {
  markets = $state.raw<Markets | undefined>();
  searching = $state(false);
  progress = $state('');

  async search(lines: CargoLine[], origin: number): Promise<void> {
    if (this.searching || !lines.length) return;
    this.searching = true;
    this.progress = t.sell.search.reading;
    try {
      this.markets = await loadMarkets(lines, origin, (done, total) => {
        this.progress = total > 50 ? t.sell.search.readingPercent(Math.floor((done / total) * 100)) : t.sell.search.reading;
      });
      if (this.markets.failed) notify(t.sell.search.partial(this.markets.failed), 'warn');
    } catch (error) {
      notifyError(error, t.sell.search.market);
    } finally {
      this.searching = false;
    }
  }
}

export const sale = new Sale();

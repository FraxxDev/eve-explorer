/** Carrello della spesa: cosa comprare, ordini letti e piani proposti. Resta disponibile cambiando sezione. */
import { ordersFor } from '../../lib/api/esi.ts';
import { go } from '../../app/router.svelte.ts';
import { planCart, type CartPlan } from '../../lib/domain/buying.ts';
import type { Order } from '../../lib/domain/market.ts';
import { t } from '../../lib/i18n/index.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { explain } from '../../lib/state/personal.svelte.ts';
import { settings } from '../../lib/state/settings.svelte.ts';
import { near } from './near.svelte.ts';
import { origin } from './origin.svelte.ts';

const MAX_STOPS = 3;

interface Found {
  types: Set<number>;
  regions: Set<number>;
  orders: Map<number, Order[]>;
  /** Richieste senza risposta: può mancare qualche venditore. */
  failed: number;
  at: number;
}

/** Riconosce un piano anche dopo un ricalcolo. */
export const planKey = (plan: CartPlan): string => plan.stops.map((s) => s.station).sort().join();

class Cart {
  /** Con un oggetto aperto il carrello prende il posto di "Compra vicino" e del calcolatore: insieme non ci stanno. */
  open = $state(false);
  searching = $state(false);
  /** Parte già letta, da 0 a 1. */
  progress = $state(0);
  failure = $state('');
  found = $state.raw<Found | undefined>();
  /** Stazioni del piano scelto a mano (vedi `planKey`); se manca, il più conveniente. */
  chosen = $state<string | undefined>();

  volume = $derived(settings.cart.reduce((sum, l) => sum + game.typeVolume(l.typeId) * l.quantity, 0));
  /**
   * Oggetti o regioni in più dopo la ricerca. Quantità, strade e zone più piccole si ricalcolano senza rileggere gli
   * ordini: la strada più sicura cambia anche da sola, e i piani non devono sparire per questo.
   */
  stale = $derived(!!this.found && ((!!near.regions && near.regions.split(',').some((r) => !this.found!.regions.has(Number(r)))) || settings.cart.some((l) => !this.found!.types.has(l.typeId))));
  plans = $derived.by((): CartPlan[] => {
    const { found } = this;
    if (!found || this.stale || !origin.system) return [];
    return planCart(settings.cart, (type) => found.orders.get(type) ?? [], {
      from: origin.system.id, hops: near.hops, maxJumps: settings.buyJumps, maxStops: MAX_STOPS, jumpCost: settings.cartJumpCost,
    });
  });
  best = $derived(this.plans.find((p) => p.best));
  plan = $derived(this.plans.find((p) => planKey(p) === this.chosen) ?? this.best);

  /** Apre il carrello da qualunque sezione, anche se la scheda era nascosta. */
  show(): void {
    this.open = true;
    const dock = settings.docks.market;
    if (dock?.hidden?.includes('cart')) settings.docks.market = { ...dock, hidden: dock.hidden.filter((id) => id !== 'cart') };
    go('market');
  }

  add(typeId: number, quantity: number): void {
    const pieces = Math.max(1, Math.floor(quantity));
    settings.cart = settings.cart.some((l) => l.typeId === typeId)
      ? settings.cart.map((l) => (l.typeId === typeId ? { ...l, quantity: l.quantity + pieces } : l))
      : [...settings.cart, { typeId, quantity: pieces }];
  }

  resize(typeId: number, quantity: number): void {
    settings.cart = settings.cart.map((l) => (l.typeId === typeId ? { ...l, quantity: Math.max(1, Math.floor(quantity) || 1) } : l));
  }

  remove(typeId: number): void {
    settings.cart = settings.cart.filter((l) => l.typeId !== typeId);
  }

  clear(): void {
    settings.cart = [];
    this.found = undefined;
    this.chosen = undefined;
  }

  async search(): Promise<void> {
    const { regions } = near;
    if (this.searching || !settings.cart.length || !regions) return;
    const list = regions.split(',').map(Number);
    const types = settings.cart.map((l) => l.typeId);
    const total = list.length * types.length;
    let [done, failed] = [0, 0];
    this.searching = true;
    this.failure = '';
    this.progress = 0;
    try {
      const books = await ordersFor(list, types, 'sell', (ok) => {
        if (!ok) failed++;
        this.progress = ++done / total;
      });
      if (failed === total) this.failure = t.sell.search.noAnswer;
      else {
        const orders = new Map(types.map((type) => [type, list.flatMap((region) => books.get(`${region}:${type}`) ?? [])]));
        this.found = { types: new Set(types), regions: new Set(list), orders, failed, at: Date.now() };
        this.chosen = undefined;
      }
    } catch (error) {
      this.failure = explain(error);
    } finally {
      this.searching = false;
    }
  }
}

export const cart = new Cart();

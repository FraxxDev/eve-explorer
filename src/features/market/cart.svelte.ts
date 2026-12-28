/** Carrello della spesa: cosa comprare, ordini letti e piani proposti. Resta disponibile cambiando sezione. */
import { ordersFor } from '../../lib/api/esi.ts';
import { planCart, shortestRound, type CartPlan } from '../../lib/domain/buying.ts';
import type { Order } from '../../lib/domain/market.ts';
import { t } from '../../lib/i18n/index.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { explain } from '../../lib/state/personal.svelte.ts';
import { settings } from '../../lib/state/settings.svelte.ts';
import { bandCost, near } from './near.svelte.ts';
import { origin } from './origin.svelte.ts';

const MAX_STOPS = 3;

interface Found {
  types: Set<number>;
  regions: string;
  orders: Map<number, Order[]>;
  /** Richieste senza risposta: può mancare qualche venditore. */
  failed: number;
  at: number;
}

class Cart {
  /** Con un oggetto aperto il carrello prende il posto di "Compra vicino" e del calcolatore: insieme non ci stanno. */
  open = $state(false);
  searching = $state(false);
  /** Parte già letta, da 0 a 1. */
  progress = $state(0);
  failure = $state('');
  found = $state.raw<Found | undefined>();
  /** Fermate del piano scelto; se manca, il primo che trova più roba. */
  chosen = $state<number | undefined>();

  volume = $derived(settings.cart.reduce((sum, l) => sum + game.typeVolume(l.typeId) * l.quantity, 0));
  /** Oggetti o zone cambiati dopo la ricerca. Le sole quantità si ricalcolano senza rileggere gli ordini. */
  stale = $derived(!!this.found && (this.found.regions !== near.regions || settings.cart.some((l) => !this.found!.types.has(l.typeId))));
  plans = $derived.by((): CartPlan[] => {
    const { found } = this;
    if (!found || this.stale || !origin.system) return [];
    const trees = new Map<number, Int32Array>();
    const hops = (a: number, b: number) => {
      let tree = trees.get(a);
      if (!tree) trees.set(a, (tree = game.graph.explore(game.graph.get(a)!.index, { costOf: bandCost() }).hops));
      const jumps = tree[game.graph.get(b)!.index];
      return jumps < 0 ? Infinity : jumps;
    };
    return planCart(settings.cart, (type) => found.orders.get(type) ?? [], near.jumpsTo, settings.buyJumps, MAX_STOPS)
      .map((plan) => ({ ...plan, stops: shortestRound(plan.stops, origin.system!.id, hops) }));
  });
  plan = $derived.by((): CartPlan | undefined => {
    const most = Math.max(...this.plans.map((p) => p.found));
    return this.plans.find((p) => p.stops.length === this.chosen) ?? this.plans.find((p) => p.found > most - 1e-9);
  });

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
        this.found = { types: new Set(types), regions, orders, failed, at: Date.now() };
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

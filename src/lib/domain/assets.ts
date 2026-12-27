/** Oggetti del personaggio: dove sono, cosa contengono e quanto valgono. */

/** Riga delle API CCP. */
export interface AssetRow {
  item_id: number;
  type_id: number;
  quantity: number;
  location_id: number;
  location_flag: string;
  location_type: string;
  is_singleton: boolean;
  is_blueprint_copy?: boolean;
}

export interface Item {
  id: number;
  type: number;
  quantity: number;
  /** Assemblato o usato: il mercato non lo accetta finché non lo si riconfeziona. */
  loose: boolean;
  copy: boolean;
  /** Montato su una nave. */
  fitted: boolean;
  /** Contenuto di navi e contenitori. */
  inside: Item[];
}

export interface Place {
  id: number;
  items: Item[];
  /** Oggetti messi al sicuro dal gioco dopo la perdita di una struttura. */
  safety: boolean;
}

const FITTED = /^(HiSlot|MedSlot|LoSlot|RigSlot|SubSystemSlot|ServiceSlot)\d/;
const SAFETY = 'AssetSafety';

/** Raggruppa per luogo e mette ogni oggetto dentro il suo contenitore. Le pile uguali nello stesso posto si sommano. */
export function placesOf(rows: AssetRow[]): Place[] {
  const ids = new Set(rows.map((r) => r.item_id));
  const children = new Map<number, AssetRow[]>();
  for (const r of rows) {
    const list = children.get(r.location_id);
    if (list) list.push(r);
    else children.set(r.location_id, [r]);
  }
  const build = (list: AssetRow[]): Item[] => {
    const piles = new Map<string, Item>();
    for (const r of list) {
      const inside = build(children.get(r.item_id) ?? []);
      const item: Item = { id: r.item_id, type: r.type_id, quantity: r.quantity, loose: r.is_singleton, copy: !!r.is_blueprint_copy, fitted: FITTED.test(r.location_flag), inside };
      const key = inside.length ? String(r.item_id) : `${r.type_id}:${item.loose}:${item.copy}:${item.fitted}`;
      const pile = piles.get(key);
      if (pile) pile.quantity += r.quantity;
      else piles.set(key, item);
    }
    return [...piles.values()];
  };
  // I luoghi sono i contenitori che non sono a loro volta oggetti del personaggio.
  return [...children].filter(([id]) => !ids.has(id)).map(([id, list]) => ({ id, items: build(list), safety: list.some((r) => r.location_flag === SAFETY) }));
}

export function* everything(items: Item[]): Generator<Item> {
  for (const item of items) {
    yield item;
    yield* everything(item.inside);
  }
}

/** Oggetti a cui si può aver dato un nome: navi e contenitori assemblati. */
export const nameable = (places: Place[], isShip: (type: number) => boolean): number[] =>
  places.flatMap((p) => [...everything(p.items)].filter((i) => i.loose && (i.inside.length || isShip(i.type))).map((i) => i.id));

export interface Worth {
  value: number;
  volume: number;
  /** Pezzi, contenuto compreso. */
  pieces: number;
  /** Oggetti senza prezzo: il valore è incompleto. Le copie dei progetti non si vendono sul mercato e non contano qui. */
  unpriced: number;
}

/** Valore di un oggetto con ciò che contiene. Le copie di progetti valgono 0: il loro prezzo sul mercato è quello dell'originale. */
export function worthOf(items: Item[], priceOf: (type: number) => number, volumeOf: (type: number) => number): Worth {
  const total: Worth = { value: 0, volume: 0, pieces: 0, unpriced: 0 };
  for (const item of everything(items)) {
    const price = item.copy ? 0 : priceOf(item.type);
    total.value += price * item.quantity;
    total.volume += volumeOf(item.type) * item.quantity;
    total.pieces += item.quantity;
    if (!price && !item.copy) total.unpriced++;
  }
  return total;
}

/** Ciò che si può mettere subito in vendita, contenitori aperti: niente navi e moduli montati, né copie di progetti. */
export function sellable(items: Item[]): Map<number, number> {
  const found = new Map<number, number>();
  const visit = (list: Item[]) => {
    for (const item of list) {
      if (!item.loose && !item.copy && !item.fitted) found.set(item.type, (found.get(item.type) ?? 0) + item.quantity);
      visit(item.inside);
    }
  };
  visit(items);
  return found;
}

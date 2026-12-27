/** Oggetti del personaggio con nomi, luoghi e valore, condivisi dalle schede dell'Hangar. */
import { getAssetNames, getAssets } from '../../lib/api/character.ts';
import { stationNames } from '../../lib/api/esi.ts';
import { bulkPrices, type BulkPrice } from '../../lib/api/fuzzwork.ts';
import { HUBS } from '../../lib/config.ts';
import { everything, nameable, placesOf, worthOf, type Item, type Place, type Worth } from '../../lib/domain/assets.ts';
import { nameMatcher } from '../../lib/domain/catalogue.ts';
import type { StarSystem } from '../../lib/domain/graph.ts';
import { t } from '../../lib/i18n/index.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { locate, type Spot } from '../../lib/state/locations.ts';
import { explain, Personal, remembered } from '../../lib/state/personal.svelte.ts';
import { pilot } from '../../lib/state/pilot.svelte.ts';
import { jumpsFrom } from '../../lib/state/reach.ts';
import { settings } from '../../lib/state/settings.svelte.ts';

/** CCP rinnova l'elenco ogni ora. */
const HOUR = 60 * 60_000;

interface Loaded {
  places: Place[];
  /** Nomi dati dal giocatore. */
  given: Map<number, string>;
  spots: Map<number, Spot>;
  /** Nomi di ciò che non si vende sul mercato. */
  others: Record<number, string>;
  types: number[];
}

const loadStock = remembered(HOUR, async (access): Promise<Loaded[]> => {
  const places = placesOf(await getAssets(access));
  const types = [...new Set(places.flatMap((p) => [...everything(p.items)].map((i) => i.type)))];
  const unknown = types.filter((id) => !game.item(id) && !game.skills[id]);
  // I nomi sono un aiuto: se mancano, l'elenco resta valido.
  const [given, spots, others] = await Promise.all([
    getAssetNames(access, nameable(places, (type) => game.hulls.has(type))).catch(() => new Map<number, string>()),
    locate(places.filter((p) => !p.safety).map((p) => p.id)),
    unknown.length ? stationNames(unknown).catch((): Record<number, string> => ({})) : {},
  ]);
  return [{ places, given, spots, others, types }];
});

export interface PlaceRow {
  place: Place;
  name: string;
  system?: StarSystem;
  /** Salti da dove si trova il pilota. */
  jumps?: number;
  worth: Worth;
}

export class Stock {
  /** Una riga sola: tutto l'elenco insieme. */
  private source = new Personal('esi-assets.read_assets.v1', loadStock);
  private prices = $state.raw<{ key: string; list: Record<number, BulkPrice> } | undefined>();
  priceFailure = $state('');
  private attempt = $state(0);

  who = $derived(this.source.who);
  failure = $derived(this.source.failure);
  loaded = $derived(this.source.rows?.[0]);
  hub = $derived(HUBS.find((h) => h.name === settings.marketHub) ?? HUBS[0]);
  private key = $derived(this.loaded ? `${this.hub.station}:${this.source.who}` : '');
  priced = $derived(!!this.prices && this.prices.key === this.key);

  /** Luogo aperto; undefined vuol dire tutti. */
  selected = $state<number | undefined>();
  search = $state('');

  priceOf = (type: number): number => (this.priced ? this.prices!.list[type]?.[settings.hangarSale === 'now' ? 'buy' : 'sell'] ?? 0 : 0);
  nameOf = (type: number): string => this.loaded?.others[type] ?? game.typeName(type);
  givenName = (item: Item): string | undefined => this.loaded?.given.get(item.id);
  worth = (items: Item[]): Worth => worthOf(items, this.priceOf, game.typeVolume);

  rows = $derived.by((): PlaceRow[] => {
    const { loaded } = this;
    if (!loaded) return [];
    const here = game.graph.get(pilot.systemId ?? 0);
    return loaded.places.map((place): PlaceRow => {
      const spot = loaded.spots.get(place.id);
      const system = spot?.systemId === undefined ? undefined : game.graph.get(spot.systemId);
      const jumps = system && here ? jumpsFrom(here.index)(system.id) : undefined;
      return { place, name: place.safety ? t.hangar.safety : spot?.name ?? t.ui.structure, system, jumps: Number.isFinite(jumps) ? jumps : undefined, worth: this.worth(place.items) };
    }).sort((a, b) => b.worth.value - a.worth.value || b.worth.pieces - a.worth.pieces);
  });
  total = $derived(this.worth(this.loaded?.places.flatMap((p) => p.items) ?? []));
  open = $derived(this.rows.find((r) => r.place.id === this.selected));

  private matches = $derived(nameMatcher(this.search.trim().toLowerCase()));
  searching = $derived(!!this.search.trim());
  /** Oggetti trovati con la ricerca, contenuto compreso. */
  private found = (items: Item[]): Item[] => [...everything(items)].filter((i) => this.matches(this.nameOf(i.type)) || this.matches(this.givenName(i) ?? ''));
  /** Quanti oggetti corrispondono in ogni luogo. */
  hits = $derived(new Map(this.searching ? this.rows.map((r) => [r.place.id, this.found(r.place.items).length]) : []));

  /** Righe da mostrare: il contenuto del luogo aperto o di tutti, i più cari prima. */
  contents = $derived.by((): { item: Item; from: PlaceRow; value: number }[] => {
    const from = this.open ? [this.open] : this.rows;
    return from.flatMap((row) => (this.searching ? this.found(row.place.items).map((i) => ({ ...i, inside: [] })) : row.place.items).map((item) => ({ item, from: row, value: this.worth([item]).value })))
      .sort((a, b) => b.value - a.value || this.nameOf(a.item.type).localeCompare(this.nameOf(b.item.type), 'en'));
  });

  /** Da creare nell'avvio di un componente. */
  constructor() {
    $effect(() => {
      void this.attempt;
      const { loaded, key, hub } = this;
      this.priceFailure = '';
      if (!loaded) return;
      let current = true;
      bulkPrices(hub.station, loaded.types.filter((type) => game.item(type))).then(
        (list) => { if (current) this.prices = { key, list }; },
        (e) => { if (current) this.priceFailure = explain(e); },
      );
      return () => (current = false);
    });
  }

  retry = () => {
    if (this.failure) this.source.retry();
    else this.attempt++;
  };
}

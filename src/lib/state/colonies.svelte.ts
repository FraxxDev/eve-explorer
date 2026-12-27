/** Colonie planetarie del personaggio: dati, scadenze e avvisi. */
import { getColonies, getColony, type Colony } from '../api/character.ts';
import { loadInteriors } from '../data/interiors.ts';
import { loadProduction } from '../data/static.ts';
import { flowOf, fullAt, readColony, recipesOf, surplusOf, type ColonyState, type Flow, type PlanetKind } from '../domain/planets.ts';
import type { StarSystem } from '../domain/graph.ts';
import { t } from '../i18n/index.ts';
import { game } from './game.svelte.ts';
import { notify } from './notices.svelte.ts';
import { pilot } from './pilot.svelte.ts';

/** CCP tiene la stessa risposta per 10 minuti. */
const REFRESH = 10 * 60_000 + 5000;
const CHECK = 30_000;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];

export interface MyColony {
  id: number;
  name: string;
  kind: PlanetKind;
  system?: StarSystem;
  /** Ultima volta che la colonia è stata aperta nel gioco. */
  updated: number;
  state: ColonyState;
  flow: Flow;
  /** Fine del primo programma che si ferma. */
  ends?: number;
  full?: number;
  surplus?: { resource: number; share: number };
}

class Colonies {
  list = $state.raw<MyColony[] | undefined>();
  failure = $state('');
  now = $state(Date.now());
  /** Programmi già finiti quando l'app li ha visti la prima volta: niente avviso. */
  private announced = new Set<string>();

  /** Aggiorna finché il personaggio è collegato; restituisce la funzione per smettere. */
  watch(): () => void {
    let live = true;
    const load = () => this.load(() => live);
    void load();
    const refresh = setInterval(load, REFRESH);
    const check = setInterval(() => this.check(), CHECK);
    return () => {
      live = false;
      clearInterval(refresh);
      clearInterval(check);
      this.list = undefined;
      this.announced.clear();
    };
  }

  private async load(live: () => boolean): Promise<void> {
    const { access } = pilot;
    if (!access) return;
    try {
      const [{ schematics }, interiors, colonies] = await Promise.all([loadProduction(), loadInteriors(), getColonies(access)]);
      const recipes = recipesOf(schematics);
      const list = await Promise.all(colonies.map(async (colony: Colony): Promise<MyColony> => {
        const layout = await getColony(access, colony.planet_id);
        const system = game.graph.get(colony.solar_system_id);
        const planet = interiors[colony.solar_system_id]?.planets.find((p) => p[5] === colony.planet_id);
        const state = readColony(layout.pins, colony.upgrade_level, schematics, game.typeVolume);
        const flow = flowOf(state.plan, recipes, true);
        const updated = Date.parse(colony.last_update);
        return {
          id: colony.planet_id, system, updated, state, flow, kind: colony.planet_type as PlanetKind,
          name: `${system?.name ?? '?'} ${planet ? ROMAN[planet[0]] ?? planet[0] : ''}`.trim(),
          ends: state.extractors.length ? Math.min(...state.extractors.map((e) => e.ends)) : undefined,
          full: fullAt(state, flow, updated, game.typeVolume), surplus: surplusOf(state.plan, flow),
        };
      }));
      if (!live()) return;
      const first = !this.list;
      this.list = list.sort((a, b) => (a.ends ?? Infinity) - (b.ends ?? Infinity));
      this.failure = '';
      this.check(first);
    } catch (error) {
      if (live()) this.failure = error instanceof Error ? error.message : String(error);
    }
  }

  private check(silent = false): void {
    this.now = Date.now();
    for (const { id, name, ends } of this.list ?? []) {
      const key = `${id}:${ends}`;
      if (!ends || ends > this.now || this.announced.has(key)) continue;
      this.announced.add(key);
      if (!silent) notify(t.planets.colonies.stopped(name), 'warn');
    }
  }
}

export const colonies = new Colonies();

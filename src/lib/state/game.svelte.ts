/** Dati di gioco statici, disponibili dopo `loadGame()`. */
import { latestBuild, loadGameData, type LatestBuild } from '../data/static.ts';
import type { ChargeInfo, FitCatalog, HullInfo, ModuleInfo } from '../data/types.ts';
import type { CatalogueItem, GroupRow } from '../domain/catalogue.ts';
import { StarGraph } from '../domain/graph.ts';

class Game {
  graph!: StarGraph;
  build = 0;
  released = '';
  /** Ultima versione pubblicata da CCP, se il controllo è riuscito. */
  latest = $state.raw<LatestBuild | undefined>();
  hulls = new Map<number, HullInfo>();
  modules = new Map<number, ModuleInfo>();
  charges = new Map<number, ChargeInfo>();
  skills: FitCatalog['skills'] = {};
  alpha: FitCatalog['alpha'] = {};
  /** Oggetti in vendita e categorie del mercato. */
  items: CatalogueItem[] = [];
  groups: GroupRow[] = [];
  private shipGroups = new Set<string>();
  private byId = new Map<number, CatalogueItem>();
  private names = new Map<number, string>();
  private volumes = new Map<number, number>();
  private ids = new Map<string, number>();

  async load(): Promise<void> {
    const { map, market, tree, fit } = await loadGameData();
    this.graph = new StarGraph(map);
    this.build = map.build;
    this.released = map.released;
    this.groups = tree;
    this.items = market.map(([id, name, , group, meta]) => ({ id, name, group, meta }));
    for (const item of this.items) this.byId.set(item.id, item);
    for (const [id, name, volume] of market) {
      this.names.set(id, name);
      this.volumes.set(id, volume);
      this.ids.set(name.toLowerCase(), id);
    }
    for (const h of fit.hulls) {
      this.hulls.set(h.id, h);
      this.shipGroups.add(h.group);
    }
    for (const m of fit.modules) this.modules.set(m.id, m);
    for (const c of fit.charges) this.charges.set(c.id, c);
    this.skills = fit.skills;
    this.alpha = fit.alpha;
  }

  get outdated(): boolean {
    return !!this.latest && this.latest.build > this.build;
  }

  async checkUpdate(): Promise<void> {
    this.latest = await latestBuild().catch(() => undefined);
  }

  item = (id: number): CatalogueItem | undefined => this.byId.get(id);
  /** Vero per i gruppi di navi, come "Frigate". */
  isShipGroup = (group: string): boolean => this.shipGroups.has(group);
  typeName = (id: number): string => this.names.get(id) ?? this.skills[id] ?? `#${id}`;
  typeVolume = (id: number): number => this.volumes.get(id) ?? 0;
  typeId = (name: string): number | undefined => this.ids.get(name.toLowerCase());
}

export const game = new Game();

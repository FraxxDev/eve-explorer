/** Archivio dei dati fissi del gioco: stelle, oggetti, navi e moduli, con le ricerche per id e per nome. */
import type { ChargeInfo, FitCatalog, GameData, HullInfo, ModuleInfo } from '../data/types.ts';
import { groupsAbove, type CatalogueItem, type GroupRow } from './catalogue.ts';
import { kindOf, type DscanRow, type TypeFacts } from './dscan.ts';
import { StarGraph } from './graph.ts';

export class Archive {
  graph!: StarGraph;
  build = 0;
  released = '';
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
  private groupNames = new Map<number, string>();

  fill({ map, market, tree, fit }: GameData): void {
    this.graph = new StarGraph(map);
    this.build = map.build;
    this.released = map.released;
    this.groups = tree;
    this.groupNames = new Map(tree.map(([group, name]) => [group, name]));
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

  item = (id: number): CatalogueItem | undefined => this.byId.get(id);
  /** Vero per i gruppi di navi, come "Frigate". */
  isShipGroup = (group: string): boolean => this.shipGroups.has(group);
  typeName = (id: number): string => this.names.get(id) ?? this.skills[id] ?? `#${id}`;
  typeVolume = (id: number): number => this.volumes.get(id) ?? 0;
  /** Quante cariche entrano in un modulo. Il margine corregge gli arrotondamenti, come 0,8 / 0,1. */
  loadOf = (moduleId: number, chargeId: number): number =>
    Math.max(1, Math.floor((this.modules.get(moduleId)?.capacity ?? 0) / (this.charges.get(chargeId)?.volume || Infinity) + 1e-6));
  typeId = (name: string): number | undefined => this.ids.get(name.toLowerCase());
  /** Categorie del mercato sopra un oggetto, dalla più esterna, come "Drones > Combat Drones". */
  marketPath = (id: number): string[] => {
    const item = this.byId.get(id);
    return item ? groupsAbove(this.groups, item.group).reverse().map((group) => this.groupNames.get(group) ?? '') : [];
  };
  /** Cosa è un oggetto visto dallo scanner direzionale: conta il nome del tipo, poi l'id della riga. */
  describe = (row: DscanRow): TypeFacts => {
    const id = this.typeId(row.type) ?? row.typeId ?? 0;
    return kindOf(row.type, this.hulls.get(id)?.group, this.marketPath(id));
  };
}

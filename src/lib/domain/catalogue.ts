/** Catalogo del mercato: albero di categorie come nel gioco, con filtri. Logica pura. */
export interface CatalogueItem {
  id: number;
  name: string;
  /** Categoria di mercato in cui si trova. */
  group: number;
  /** Livello tecnologico secondo CCP (vedi TIERS); assente per SKIN, progetti e simili. */
  meta?: number;
}

/** [id, nome, categoria superiore oppure 0] */
export type GroupRow = [number, string, number];

export interface Branch {
  id: number;
  name: string;
  children: Branch[];
  items: CatalogueItem[];
  /** Oggetti contenuti, sottocategorie comprese. */
  total: number;
}

export type CatalogueRow =
  | { kind: 'group'; key: string; depth: number; branch: Branch; open: boolean }
  | { kind: 'item'; key: string; depth: number; item: CatalogueItem };

export type ItemOrder = (a: CatalogueItem, b: CatalogueItem) => number;

const NAMES = new Intl.Collator('en', { numeric: true });
export const byName: ItemOrder = (a, b) => NAMES.compare(a.name, b.name);

/** Albero dei soli oggetti accettati: le categorie rimaste vuote spariscono. */
export function buildCatalogue(groups: GroupRow[], items: CatalogueItem[], accept: (item: CatalogueItem) => boolean = () => true, order: ItemOrder = byName): Branch[] {
  const branches = new Map(groups.map(([id, name]): [number, Branch] => [id, { id, name, children: [], items: [], total: 0 }]));
  for (const item of items) if (accept(item)) branches.get(item.group)?.items.push(item);
  const roots: Branch[] = [];
  for (const [id, , parent] of groups) (branches.get(parent)?.children ?? roots).push(branches.get(id)!);

  const tidy = (list: Branch[]): Branch[] => list.filter((branch) => {
    branch.children = tidy(branch.children);
    branch.items.sort(order);
    branch.total = branch.items.length + branch.children.reduce((sum, c) => sum + c.total, 0);
    return branch.total > 0;
  }).sort((a, b) => NAMES.compare(a.name, b.name));
  return tidy(roots);
}

/** Righe da mostrare, entrando solo nelle categorie aperte. */
export function visibleRows(branches: Branch[], isOpen: (id: number) => boolean, depth = 0): CatalogueRow[] {
  return branches.flatMap((branch): CatalogueRow[] => {
    const open = isOpen(branch.id);
    const row: CatalogueRow = { kind: 'group', key: `g${branch.id}`, depth, branch, open };
    if (!open) return [row];
    return [row, ...visibleRows(branch.children, isOpen, depth + 1),
      ...branch.items.map((item): CatalogueRow => ({ kind: 'item', key: `i${item.id}`, depth: depth + 1, item }))];
  });
}

/** Categorie da aprire per arrivare a un oggetto, dalla più interna. */
export function groupsAbove(groups: GroupRow[], group: number): number[] {
  const parents = new Map(groups.map(([id, , parent]) => [id, parent]));
  const path: number[] = [];
  for (let id: number | undefined = group; id && !path.includes(id); id = parents.get(id)) path.push(id);
  return path;
}

/** Vero se il nome contiene tutte le parole cercate, in qualunque ordine. */
export function nameMatcher(text: string): (name: string) => boolean {
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (name) => {
    const lower = name.toLowerCase();
    return words.every((w) => lower.includes(w));
  };
}

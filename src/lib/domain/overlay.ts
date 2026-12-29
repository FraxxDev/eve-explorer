/** Finestrella sopra al gioco: quali blocchi mostrare e in che ordine, kill sulla rotta, salti rimasti. */
import type { Kill } from './risk.ts';

export const BLOCKS = ['here', 'next', 'ahead', 'jumps', 'alerts', 'actions', 'sites'] as const;
export type BlockId = (typeof BLOCKS)[number];

/** Colonne affiancate nella stessa finestrella: il browser ne concede una sola sempre in primo piano. */
export const MAX_PAGES = 3;

export interface OverlayLayout {
  /** Blocchi di ogni pagina, in ordine. Un blocco sta al massimo in una pagina. */
  pages: BlockId[][];
  /** Blocchi spenti dall'utente. Quelli che non stanno né qui né in una pagina sono nuovi. */
  hidden: BlockId[];
  /** Testo più piccolo e solo l'essenziale. */
  compact: boolean;
}

/** Di partenza due pagine: dove sei e dove vai a sinistra, la strada e il resto a destra. */
export const DEFAULT_OVERLAY: OverlayLayout = { pages: [['here', 'next', 'jumps'], ['ahead', 'alerts', 'actions', 'sites']], hidden: [], compact: false };

/** Pagina unica delle prime versioni, mai cambiata: chi l'ha ancora riceve le due pagine nuove. */
const FIRST_DEFAULTS = [BLOCKS.join(), BLOCKS.filter((id) => id !== 'here').join()];

const known = (id: unknown): id is BlockId => BLOCKS.includes(id as BlockId);

/** Scelte salvate, anche dalla versione con una pagina sola (`order`). */
type Saved = Partial<OverlayLayout> & { order?: unknown[] };

/** Scelte salvate da un'altra versione: i blocchi che non esistono più spariscono, quelli nuovi vanno in fondo alla prima pagina. */
export function reconcile(saved: Saved | undefined): OverlayLayout {
  if (!saved) return structuredClone(DEFAULT_OVERLAY);
  const single = saved?.pages ? saved.pages.length === 1 && saved.pages[0] : saved?.order;
  if (Array.isArray(single) && !saved?.hidden?.length && FIRST_DEFAULTS.includes(single.join())) return { ...structuredClone(DEFAULT_OVERLAY), compact: saved?.compact === true };
  const hidden = [...new Set((saved?.hidden ?? []).filter(known))];
  const used = new Set<BlockId>(hidden);
  const source: unknown[][] = saved?.pages ?? (saved?.order ? [saved.order] : [[]]);
  const pages = source.slice(0, MAX_PAGES).map((page) => (Array.isArray(page) ? page : []).filter((id): id is BlockId => known(id) && !used.has(id) && !!used.add(id)));
  if (!pages.length) pages.push([]);
  pages[0] = [...pages[0], ...BLOCKS.filter((id) => !used.has(id))];
  return { pages, hidden, compact: saved?.compact === true };
}

const pageOf = (layout: OverlayLayout, id: BlockId): number => layout.pages.findIndex((page) => page.includes(id));
const without = (layout: OverlayLayout, id: BlockId): BlockId[][] => layout.pages.map((page) => page.filter((b) => b !== id));

/** Sposta un blocco di un posto nella sua pagina, in su (-1) o in giù (1). */
export function move(layout: OverlayLayout, id: BlockId, step: -1 | 1): OverlayLayout {
  const p = pageOf(layout, id);
  if (p < 0) return layout;
  const page = [...layout.pages[p]];
  const from = page.indexOf(id);
  const to = from + step;
  if (to < 0 || to >= page.length) return layout;
  [page[from], page[to]] = [page[to], page[from]];
  return { ...layout, pages: layout.pages.map((old, i) => (i === p ? page : old)) };
}

/** Spegne un blocco, o lo riaccende in fondo alla prima pagina. */
export function toggle(layout: OverlayLayout, id: BlockId): OverlayLayout {
  if (layout.hidden.includes(id)) return { ...layout, hidden: layout.hidden.filter((h) => h !== id), pages: layout.pages.map((page, i) => (i === 0 ? [...page, id] : page)) };
  return { ...layout, hidden: [...layout.hidden, id], pages: without(layout, id) };
}

/** Porta un blocco in fondo a un'altra pagina; se era spento si riaccende. */
export function moveTo(layout: OverlayLayout, id: BlockId, page: number): OverlayLayout {
  if (page < 0 || page >= layout.pages.length || layout.pages[page].includes(id)) return layout;
  return { ...layout, hidden: layout.hidden.filter((h) => h !== id), pages: without(layout, id).map((blocks, i) => (i === page ? [...blocks, id] : blocks)) };
}

export function addPage(layout: OverlayLayout): OverlayLayout {
  return layout.pages.length >= MAX_PAGES ? layout : { ...layout, pages: [...layout.pages, []] };
}

/** Toglie una pagina: i suoi blocchi passano in fondo a quella prima, o alla seconda se era la prima. */
export function removePage(layout: OverlayLayout, page: number): OverlayLayout {
  if (layout.pages.length < 2 || page < 0 || page >= layout.pages.length) return layout;
  const target = page === 0 ? 1 : page - 1;
  const pages = layout.pages.map((blocks, i) => (i === target ? (page < target ? [...layout.pages[page], ...blocks] : [...blocks, ...layout.pages[page]]) : blocks));
  return { ...layout, pages: pages.filter((_, i) => i !== page) };
}

/** Pagine da mostrare: quelle vuote non occupano spazio. */
export const shownPages = (layout: OverlayLayout): BlockId[][] => layout.pages.filter((page) => page.length);

/** Per quanto una kill sulla rotta resta un avviso. */
export const FRESH_KILL = 15 * 60_000;

export interface RouteKill {
  kill: Kill;
  /** Indice del sistema nel grafo. */
  system: number;
  /** Salti da dove sei: 0 è il sistema in cui ti trovi. */
  distance: number;
}

/**
 * Kill di giocatori recenti nei sistemi ancora da attraversare, dalla più vicina e poi dalla più fresca.
 * Un sistema che torna al ritorno conta alla prima volta che ci passi.
 */
export function killsAhead(remaining: readonly number[], killsOf: (system: number) => readonly Kill[], now: number, within = FRESH_KILL): RouteKill[] {
  const found: RouteKill[] = [];
  remaining.forEach((system, distance) => {
    if (remaining.indexOf(system) !== distance) return;
    for (const kill of killsOf(system)) if (!kill.npc && now - kill.time <= within) found.push({ kill, system, distance });
  });
  return found.sort((a, b) => a.distance - b.distance || b.kill.time - a.kill.time);
}

export interface JumpsLeft {
  /** Salti fino alla fine della rotta. */
  total: number;
  /** Prossima tappa da fare, se non è la fine della rotta. */
  stop?: { system: number; jumps: number };
}

/** Salti rimasti da dove sei: alla fine della rotta e, se diversa, alla prossima tappa non ancora fatta. */
export function jumpsLeft(remaining: readonly number[], stops: readonly number[], done: ReadonlySet<number>): JumpsLeft {
  const total = Math.max(0, remaining.length - 1);
  const jumps = remaining.findIndex((s, i) => i > 0 && stops.includes(s) && !done.has(s));
  return jumps > 0 && jumps < total ? { total, stop: { system: remaining[jumps], jumps } } : { total };
}

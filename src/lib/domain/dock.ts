/**
 * Disposizione delle schede di una pagina: colonne con schede impilate, schede libere e schede nascoste.
 * Logica pura: qui si calcolano posizioni e misure, in pixel; il disegno sta in lib/ui/Dock.svelte.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DockColumn {
  /** Senza larghezza la colonna si divide lo spazio che avanza, in proporzione a `grow`. */
  width?: number;
  grow?: number;
  /** Colonna trasparente: lascia vedere ciò che c'è sotto e tiene le sue schede in basso. */
  hole?: boolean;
  /** Spazio libero in cima, in pixel. */
  top?: number;
  /** Senza altezza la scheda usa le sue regole. */
  panels: { id: string; height?: number }[];
}

export interface DockLayout {
  columns: DockColumn[];
  /** Schede libere, dalla più in fondo alla più in vista. */
  floats: Record<string, Rect>;
  hidden: string[];
}

export interface PanelRules {
  /** Alta quanto il contenuto, invece di riempire la colonna. */
  fit?: boolean;
  min?: number;
  grow?: number;
}

/** Punto in cui si può inserire una scheda: tra due schede di una colonna, o come nuova colonna se manca `index`. */
export interface Slot {
  column: number;
  index?: number;
}

/** Bordo trascinabile tra due colonne, o tra due schede della stessa colonna. */
export interface Divider {
  rect: Rect;
  /** Assente se divide due colonne. */
  column?: number;
  before: number;
  after: number;
  sizes: [number, number];
  mins: [number, number];
}

export interface Solved {
  panels: Map<string, Rect>;
  dividers: Divider[];
  slots: { slot: Slot; bar: Rect }[];
  hole?: Rect;
  /** Altezza necessaria: può superare quella disponibile. */
  height: number;
}

export interface DockView {
  width: number;
  height: number;
  rules: (id: string) => PanelRules;
  /** Altezza naturale del contenuto, per le schede con `fit`. */
  natural: (id: string) => number;
  present: (id: string) => boolean;
}

export const GAP = 8;
const COLUMN_MIN = 220;
const FLEXIBLE_MIN = 320;
const PANEL_MIN = 120;
const BAR = 4;
/** Distanza a cui uno slot, o un bordo, attira la scheda. */
const SLOT_REACH = 40;
const SNAP_REACH = 10;

interface Piece {
  size?: number;
  min: number;
  grow: number;
}

/** Divide lo spazio: prima chi ha una misura, il resto a chi non ce l'ha. Se non basta, tutti scendono verso il minimo. */
export function share(pieces: Piece[], room: number, stretch: boolean): number[] {
  const sizes = pieces.map((p) => Math.max(p.min, p.size ?? 0));
  let flexible = pieces.flatMap((p, i) => (p.size === undefined ? [i] : []));
  if (!flexible.length && stretch && pieces.length) flexible = [sizes.indexOf(Math.max(...sizes))];
  for (const i of flexible) sizes[i] = pieces[i].min;
  const sum = () => sizes.reduce((total, s) => total + s, 0);
  const excess = sum() - room;
  if (excess > 0) {
    const spare = sizes.map((s, i) => s - pieces[i].min);
    const available = spare.reduce((total, s) => total + s, 0);
    if (available > 0) spare.forEach((s, i) => (sizes[i] -= Math.min(1, excess / available) * s));
    return sizes;
  }
  // Chi con la sua parte starebbe sotto il minimo resta al minimo, e lascia il resto agli altri.
  let open = flexible;
  let left = room - sum() + open.reduce((total, i) => total + pieces[i].min, 0);
  for (;;) {
    const weight = open.reduce((total, i) => total + pieces[i].grow, 0);
    const short = open.filter((i) => (left * pieces[i].grow) / weight < pieces[i].min);
    if (!short.length) {
      for (const i of open) sizes[i] = (left * pieces[i].grow) / weight;
      return sizes;
    }
    left -= short.reduce((total, i) => total + pieces[i].min, 0);
    open = open.filter((i) => !short.includes(i));
  }
}

export function solve(layout: DockLayout, view: DockView): Solved {
  const solved: Solved = { panels: new Map(), dividers: [], slots: [], height: view.height };
  const columns = layout.columns.map((column, index) => ({ column, index, panels: column.panels.map((p, at) => ({ ...p, at })).filter((p) => view.present(p.id)) }))
    .filter((c) => c.column.hole || c.panels.length);
  const pieces = columns.map(({ column }): Piece => {
    const size = column.hole ? undefined : column.width;
    return { size, min: size === undefined ? FLEXIBLE_MIN : COLUMN_MIN, grow: column.grow ?? 1 };
  });
  const widths = share(pieces, view.width - GAP * (columns.length - 1), true);

  let x = 0;
  columns.forEach(({ column, index, panels }, c) => {
    const w = widths[c];
    const top = column.top ?? 0;
    const room = view.height - top - GAP * Math.max(0, panels.length - 1);
    const rows = panels.map((p): Piece & { fit: boolean } => {
      const { fit, min = PANEL_MIN, grow = 1 } = view.rules(p.id);
      const natural = fit && p.height === undefined ? view.natural(p.id) : undefined;
      return { size: p.height ?? natural, min: natural === undefined ? min : Math.min(min, natural), grow, fit: natural !== undefined };
    });
    const heights = share(rows, room, !column.hole && !rows.some((r) => r.fit));
    const used = heights.reduce((total, h) => total + h, 0);
    let y = top + (column.hole ? Math.max(0, room - used) : 0);
    if (column.hole) solved.hole = { x, y: 0, w, h: view.height };

    solved.slots.push({ slot: { column: index }, bar: { x: x - (GAP + BAR) / 2, y: 0, w: BAR, h: view.height } });
    if (c) solved.dividers.push({ rect: { x: x - GAP, y: 0, w: GAP, h: view.height }, before: columns[c - 1].index, after: index, sizes: [widths[c - 1], w], mins: [pieces[c - 1].min, pieces[c].min] });
    panels.forEach((p, i) => {
      const edge = y - (GAP + BAR) / 2;
      solved.panels.set(p.id, { x, y, w, h: heights[i] });
      solved.slots.push({ slot: { column: index, index: p.at }, bar: { x, y: edge, w, h: BAR } });
      if (i) solved.dividers.push({ rect: { x, y: y - GAP, w, h: GAP }, column: index, before: panels[i - 1].at, after: p.at, sizes: [heights[i - 1], heights[i]], mins: [rows[i - 1].min, rows[i].min] });
      y += heights[i] + GAP;
    });
    const end = panels.length ? y - GAP : view.height;
    solved.height = Math.max(solved.height, end);
    solved.slots.push({ slot: { column: index, index: (panels.at(-1)?.at ?? -1) + 1 }, bar: { x, y: end + (GAP - BAR) / 2, w, h: BAR } });
    x += w + GAP;
  });
  solved.slots.push({ slot: { column: layout.columns.length }, bar: { x: x - (GAP + BAR) / 2, y: 0, w: BAR, h: view.height } });
  return solved;
}

/** Lo slot più vicino al puntatore, se è abbastanza vicino. */
export function slotNear(solved: Solved, x: number, y: number): Slot | undefined {
  const away = ({ bar }: Solved['slots'][number]) =>
    Math.hypot(Math.max(bar.x - x, 0, x - bar.x - bar.w), Math.max(bar.y - y, 0, y - bar.y - bar.h));
  const best = solved.slots.reduce((a, b) => (away(b) < away(a) ? b : a));
  return away(best) <= SLOT_REACH ? best.slot : undefined;
}

export const sameSlot = (a: Slot | undefined, b: Slot | undefined): boolean => a?.column === b?.column && a?.index === b?.index;

/** Toglie la scheda da colonne e schede libere. Una colonna rimasta vuota sparisce. */
export function take(layout: DockLayout, id: string): DockLayout {
  const { [id]: _, ...floats } = layout.floats;
  const columns = layout.columns.map((c) => ({ ...c, panels: c.panels.filter((p) => p.id !== id) }))
    .filter((c, i) => c.hole || c.panels.length || !layout.columns[i].panels.length);
  return { ...layout, floats, columns };
}

/** Inserisce in uno slot una scheda già tolta. */
export function insert(layout: DockLayout, id: string, slot: Slot, width: number): DockLayout {
  const columns = layout.columns.map((c) => ({ ...c, panels: [...c.panels] }));
  if (slot.index === undefined) columns.splice(slot.column, 0, { width, panels: [{ id }] });
  else columns[slot.column].panels.splice(slot.index, 0, { id });
  return { ...layout, columns };
}

/** Mette la scheda libera sopra a tutte. */
export function float(layout: DockLayout, id: string, rect: Rect): DockLayout {
  const free = take(layout, id);
  return { ...free, floats: { ...free.floats, [id]: rect } };
}

/** Sposta un bordo di `delta` pixel. Chi si adatta allo spazio continua ad adattarsi. */
export function moveDivider(layout: DockLayout, divider: Divider, delta: number, isFit: (id: string) => boolean): DockLayout {
  const [a, b] = divider.sizes;
  const [minA, minB] = divider.mins;
  const first = Math.max(minA, Math.min(a + delta, a + b - minB));
  const columns = layout.columns.map((c) => ({ ...c, panels: c.panels.map((p) => ({ ...p })) }));
  if (divider.column === undefined) {
    const [left, right] = [columns[divider.before], columns[divider.after]];
    if (!left.hole && (left.width !== undefined || (right.width === undefined && !right.hole))) left.width = first;
    if (right.width !== undefined) right.width = a + b - first;
    else if (left.hole) right.width = a + b - first;
  } else {
    const { panels } = columns[divider.column];
    const [above, below] = [panels[divider.before], panels[divider.after]];
    const fills = (p: { id: string; height?: number }) => p.height === undefined && !isFit(p.id);
    if (!fills(above) || fills(below)) above.height = first;
    if (below.height !== undefined || (fills(above) && !fills(below))) below.height = a + b - first;
  }
  return { ...layout, columns };
}

/** Doppio clic su un bordo: le due parti tornano alla misura automatica. */
export function resetDivider(layout: DockLayout, divider: Divider, defaults: DockColumn[]): DockLayout {
  const columns = layout.columns.map((c, i) => {
    if (divider.column === undefined) {
      if (i !== divider.before && i !== divider.after) return c;
      const { width: _, ...rest } = c;
      const width = defaults.find((d) => d.panels.some((p) => c.panels.some((q) => q.id === p.id)))?.width;
      return width === undefined ? rest : { ...rest, width };
    }
    return i === divider.column ? { ...c, panels: c.panels.map((p, at) => (at === divider.before || at === divider.after ? { id: p.id } : p)) } : c;
  });
  return { ...layout, columns };
}

export type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const FLOAT_MIN = { w: 240, h: 120 };

/** Tiene una scheda libera dentro la pagina. */
export function contain(rect: Rect, width: number, height: number): Rect {
  const w = Math.max(FLOAT_MIN.w, Math.min(rect.w, width));
  const h = Math.max(Math.min(FLOAT_MIN.h, rect.h), Math.min(rect.h, height));
  return { x: Math.max(0, Math.min(rect.x, width - w)), y: Math.max(0, Math.min(rect.y, height - h)), w, h };
}

/** Spostamento verso la linea più vicina, o zero se sono tutte lontane. */
function pull(from: number[], lines: number[][]): number {
  const all = from.flatMap((edge, i) => lines[i].map((line) => line - edge));
  const best = all.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), Infinity);
  return Math.abs(best) <= SNAP_REACH ? best : 0;
}

/** Linee utili a un lato iniziale e a uno finale: allineati alle altre schede, o accanto con lo spazio solito. */
const guides = (others: Rect[], at: 'x' | 'y', size: 'w' | 'h', room: number): [number[], number[]] => [
  [0, ...others.flatMap((o) => [o[at], o[at] + o[size] + GAP])],
  [room, ...others.flatMap((o) => [o[at] + o[size], o[at] - GAP])],
];

/** Avvicina una scheda in movimento ai bordi delle altre e della pagina. */
export function snapMove(rect: Rect, others: Rect[], width: number, height: number): Rect {
  const x = rect.x + pull([rect.x, rect.x + rect.w], guides(others, 'x', 'w', width));
  const y = rect.y + pull([rect.y, rect.y + rect.h], guides(others, 'y', 'h', height));
  return contain({ ...rect, x, y }, width, height);
}

/** Ridimensiona una scheda libera dal lato o dall'angolo indicato, agganciandolo ai bordi vicini. */
export function resizeFloat(rect: Rect, edge: Edge, dx: number, dy: number, others: Rect[], width: number, height: number): Rect {
  const axis = (at: 'x' | 'y', size: 'w' | 'h', start: boolean, end: boolean, delta: number, room: number): [number, number] => {
    let [low, high] = [rect[at], rect[at] + rect[size]];
    const [starts, ends] = guides(others, at, size, room);
    if (start) low = Math.max(0, Math.min(low + delta + pull([low + delta], [starts]), high - FLOAT_MIN[size]));
    if (end) high = Math.min(room, Math.max(high + delta + pull([high + delta], [ends]), low + FLOAT_MIN[size]));
    return [low, high - low];
  };
  const [x, w] = axis('x', 'w', edge.includes('w'), edge.includes('e'), dx, width);
  const [y, h] = axis('y', 'h', edge.includes('n'), edge.includes('s'), dy, height);
  return { x, y, w, h };
}

/** Adatta una disposizione salvata alle schede di oggi: toglie quelle sparite, aggiunge quelle nuove accanto alle loro vicine. */
export function reconcile(saved: DockLayout | undefined, defaults: DockColumn[]): DockLayout {
  const fresh: DockLayout = { columns: defaults, floats: {}, hidden: [] };
  if (!Array.isArray(saved?.columns) || !saved.floats || !Array.isArray(saved.hidden)) return fresh;
  if (defaults.some((c) => c.hole) !== saved.columns.some((c) => c.hole)) return { ...fresh, hidden: saved.hidden };
  const known = new Set(defaults.flatMap((c) => c.panels.map((p) => p.id)));
  const seen = new Set(Object.keys(saved.floats));
  const columns = saved.columns.map((c) => ({ ...c, panels: c.panels.filter((p) => known.has(p.id) && !seen.has(p.id) && seen.add(p.id)) })).filter((c) => c.hole || c.panels.length);
  for (const column of defaults) {
    for (const [i, { id }] of column.panels.entries()) {
      if (seen.has(id)) continue;
      const home = columns.find((c) => (column.hole ? c.hole : c.panels.some((p) => column.panels.some((q) => q.id === p.id))));
      if (home) {
        // Al suo posto: prima della scheda che la segue nella disposizione di partenza.
        const next = home.panels.findIndex((p) => column.panels.slice(i + 1).some((q) => q.id === p.id));
        home.panels.splice(next < 0 ? home.panels.length : next, 0, { id });
      }
      else columns.push({ ...column, panels: [{ id }] });
    }
  }
  return {
    columns,
    floats: Object.fromEntries(Object.entries(saved.floats).filter(([id]) => known.has(id))),
    hidden: saved.hidden.filter((id) => known.has(id)),
  };
}

/** Grafo dei sistemi: ricerca per nome e percorsi minimi pesati. */
import { NEVER_VISIT, THERA } from '../config.ts';
import type { MapData } from '../data/types.ts';
import { t } from '../i18n/index.ts';

export type Band = 'high' | 'low' | 'null';

export interface StarSystem {
  /** Posizione nell'array `systems`, usata come chiave interna. */
  index: number;
  id: number;
  name: string;
  security: number;
  band: Band;
  x: number;
  y: number;
  region: string;
  regionId: number;
  pirate: string;
  constellation: string;
  stations: number;
}

export interface Wormhole {
  from: number;
  to: number;
  /** Firma da scansionare nel sistema di partenza. */
  signature: string;
  hoursLeft: number;
  maxShip: string;
}

/** Sicurezza mostrata in gioco: 0.01-0.05 si arrotonda a 0.1. */
export function displaySecurity(raw: number): number {
  if (raw > 0 && raw < 0.05) return 0.1;
  return Math.round(raw * 10) / 10;
}

export function bandOf(raw: number): Band {
  const shown = displaySecurity(raw);
  if (shown >= 0.5) return 'high';
  return shown > 0 ? 'low' : 'null';
}

export interface PathTree {
  cost: Float64Array;
  hops: Int32Array;
  previous: Int32Array;
}

export interface SearchOptions {
  /** Costo per entrare in un sistema (minimo 1). Infinity lo esclude. */
  costOf?: (index: number) => number;
  maxHops?: number;
  wormholes?: Wormhole[];
  /** Falso se da un sistema non si può passare a quello accanto. */
  allows?: (from: number, to: number) => boolean;
}

export class StarGraph {
  readonly systems: StarSystem[];
  readonly gates: [number, number][];
  readonly neighbours: number[][];
  private readonly byId = new Map<number, number>();
  private readonly byName = new Map<string, number>();

  constructor(map: MapData) {
    this.systems = map.systems.map(([id, name, security, x, y, r, c, stations], index) => ({
      index, id, name, security, band: bandOf(security), x, y,
      region: map.regions[r].name, regionId: map.regions[r].id, pirate: map.regions[r].pirate,
      constellation: map.constellations[c], stations,
    }));
    this.gates = map.gates;
    // Thera non ha gate: esiste solo come nodo per le scorciatoie wormhole.
    this.systems.push({
      index: this.systems.length, id: THERA, name: 'Thera', security: -0.99, band: 'null', x: 330, y: 20,
      region: t.domain.wormholeSpace, regionId: 11000031, pirate: '', constellation: 'Thera', stations: 4,
    });
    this.neighbours = this.systems.map(() => []);
    for (const [a, b] of map.gates) {
      this.neighbours[a].push(b);
      this.neighbours[b].push(a);
    }
    for (const s of this.systems) {
      this.byId.set(s.id, s.index);
      this.byName.set(s.name.toLowerCase(), s.index);
    }
  }

  get(id: number): StarSystem | undefined {
    const i = this.byId.get(id);
    return i === undefined ? undefined : this.systems[i];
  }

  find(name: string): StarSystem | undefined {
    const i = this.byName.get(name.trim().toLowerCase());
    return i === undefined ? undefined : this.systems[i];
  }

  search(text: string, limit = 8): StarSystem[] {
    const q = text.trim().toLowerCase();
    if (!q) return [];
    const starts: StarSystem[] = [];
    const contains: StarSystem[] = [];
    for (const s of this.systems) {
      const name = s.name.toLowerCase();
      if (name.startsWith(q)) starts.push(s);
      else if (name.includes(q)) contains.push(s);
    }
    starts.sort((a, b) => a.name.length - b.name.length);
    return [...starts, ...contains].slice(0, limit);
  }

  /** Dijkstra da un sistema verso tutti gli altri. */
  explore(start: number, { costOf = () => 1, maxHops = Infinity, wormholes = [], allows }: SearchOptions = {}): PathTree {
    const n = this.systems.length;
    const cost = new Float64Array(n).fill(Infinity);
    const hops = new Int32Array(n).fill(-1);
    const previous = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    const extra = new Map<number, number[]>();
    for (const w of wormholes) {
      extra.set(w.from, [...(extra.get(w.from) ?? []), w.to]);
      extra.set(w.to, [...(extra.get(w.to) ?? []), w.from]);
    }
    const heap = new MinHeap();
    cost[start] = 0;
    hops[start] = 0;
    heap.push(start, 0);
    for (let node = heap.pop(); node !== undefined; node = heap.pop()) {
      if (done[node]) continue;
      done[node] = 1;
      if (hops[node] >= maxHops) continue;
      const links = extra.has(node) ? [...this.neighbours[node], ...extra.get(node)!] : this.neighbours[node];
      for (const next of links) {
        if (done[next] || NEVER_VISIT.has(this.systems[next].id)) continue;
        if (allows && !allows(node, next)) continue;
        const total = cost[node] + costOf(next);
        if (total < cost[next]) {
          cost[next] = total;
          hops[next] = hops[node] + 1;
          previous[next] = node;
          heap.push(next, total);
        }
      }
    }
    return { cost, hops, previous };
  }

  /** Ricostruisce il percorso (estremi inclusi). Vuoto se irraggiungibile. */
  static trace(tree: PathTree, target: number): number[] {
    if (!Number.isFinite(tree.cost[target])) return [];
    const path: number[] = [];
    for (let i = target; i !== -1; i = tree.previous[i]) path.push(i);
    return path.reverse();
  }

  path(from: number, to: number, options?: SearchOptions): number[] {
    return StarGraph.trace(this.explore(from, options), to);
  }
}

class MinHeap {
  private nodes: number[] = [];
  private keys: number[] = [];

  push(node: number, key: number): void {
    let i = this.nodes.push(node) - 1;
    this.keys.push(key);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent] <= this.keys[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number | undefined {
    if (!this.nodes.length) return undefined;
    const last = this.nodes.length - 1;
    this.swap(0, last);
    const node = this.nodes.pop()!;
    this.keys.pop();
    for (let i = 0; ; ) {
      const left = 2 * i + 1;
      const right = left + 1;
      let min = i;
      if (left < last && this.keys[left] < this.keys[min]) min = left;
      if (right < last && this.keys[right] < this.keys[min]) min = right;
      if (min === i) return node;
      this.swap(i, min);
      i = min;
    }
  }

  private swap(a: number, b: number): void {
    [this.nodes[a], this.nodes[b]] = [this.nodes[b], this.nodes[a]];
    [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
  }
}

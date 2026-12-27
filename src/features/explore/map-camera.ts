/** Inquadratura della mappa: spostamento, zoom, animazioni e selezione. */
import type { StarGraph } from '../../lib/domain/graph.ts';

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 14;
const FLIGHT = 700;

export interface Pose {
  x: number;
  y: number;
  zoom: number;
}

export class MapCamera {
  x = 0;
  y = 0;
  zoom = 0.6;
  width = 1;
  height = 1;
  private flight?: { from: Pose; to: Pose; start: number };
  private readonly graph: StarGraph;
  private readonly calm: boolean;

  constructor(graph: StarGraph, calm: boolean) {
    this.graph = graph;
    this.calm = calm;
  }

  /** Inquadratura attuale, o quella a cui sta arrivando. */
  get pose(): Pose {
    return this.flight?.to ?? { x: this.x, y: this.y, zoom: this.zoom };
  }

  pan(dx: number, dy: number): void {
    this.flight = undefined;
    this.x -= dx / this.zoom;
    this.y += dy / this.zoom;
  }

  zoomAt(x: number, y: number, factor: number): void {
    this.flight = undefined;
    const before = this.toWorld(x, y);
    this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor));
    const after = this.toWorld(x, y);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
  }

  /** Inquadra un gruppo di sistemi lasciando spazio ai pannelli laterali. */
  frame(indices: number[], inset = { left: 0, right: 0 }): void {
    if (!indices.length) return;
    const xs = indices.map((i) => this.graph.systems[i].x);
    const ys = indices.map((i) => this.graph.systems[i].y);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const width = Math.max(200, this.width - inset.left - inset.right);
    const zoom = Math.min(5, Math.max(MIN_ZOOM, Math.min(width / (maxX - minX + 40), this.height / (maxY - minY + 40)) * 0.9));
    const shift = (inset.right - inset.left) / 2 / zoom;
    const to = { x: (minX + maxX) / 2 + shift, y: (minY + maxY) / 2, zoom };
    if (this.calm) this.apply(to);
    else this.flight = { from: { x: this.x, y: this.y, zoom: this.zoom }, to, start: performance.now() };
  }

  pick(x: number, y: number, radius = 14): number | undefined {
    const w = this.toWorld(x, y);
    let best: number | undefined;
    let limit = (radius / this.zoom) ** 2;
    for (const s of this.graph.systems) {
      const d = (s.x - w.x) ** 2 + (s.y - w.y) ** 2;
      if (d < limit) [best, limit] = [s.index, d];
    }
    return best;
  }

  toScreen(index: number): { x: number; y: number } {
    const s = this.graph.systems[index];
    return { x: (s.x - this.x) * this.zoom + this.width / 2, y: (this.y - s.y) * this.zoom + this.height / 2 };
  }

  private toWorld(x: number, y: number) {
    return { x: (x - this.width / 2) / this.zoom + this.x, y: this.y - (y - this.height / 2) / this.zoom };
  }

  /** Avanza l'animazione di spostamento. */
  advance(now: number): void {
    if (!this.flight) return;
    const { from, to, start } = this.flight;
    const t = Math.min(1, (now - start) / FLIGHT);
    const k = 1 - (1 - t) ** 3;
    this.apply({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, zoom: from.zoom * (to.zoom / from.zoom) ** k });
    if (t === 1) this.flight = undefined;
  }

  apply(pose: Pose): void {
    this.x = pose.x;
    this.y = pose.y;
    this.zoom = pose.zoom;
  }
}

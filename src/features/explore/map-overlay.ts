/** Livello 2D della mappa: rotta, etichette, segnalini e kill in diretta. */
import type { StarGraph, Wormhole } from '../../lib/domain/graph.ts';
import type { StormEffect, StormKind } from '../../lib/domain/storms.ts';
import type { MapCamera } from './map-camera.ts';
import type { Dot } from './view.svelte.ts';

export interface Scene {
  path: number[];
  progress: number;
  stops: number[];
  done: ReadonlySet<number>;
  avoid: Set<number>;
  /** Punto di `path` in cui inizia il ritorno. */
  turn: number;
  /** Luoghi salvati: sistema e nome scelto dall'utente. */
  places: ReadonlyMap<number, string>;
  wormholes: Wormhole[];
  /** Tempeste che toccano ogni sistema. */
  storms: ReadonlyMap<number, StormEffect[]>;
  pilot?: number;
  selected?: number;
  hovered?: number;
}

const ROUTE = '#e0a03c';
const ACCENT = '#66c3dd';
const PLACE = '#f0d27a';
const PULSE_LIFE = 20_000;
/** Gli stessi di --storm-electric e --storm in tokens.css. */
const STORM_ELECTRIC = '#8c9bff';
const STORM = '#a9b4ba';
/** Lettera al centro delle tempeste; quella elettrica ha un fulmine. */
const STORM_LETTERS: Record<Exclude<StormKind, 'electric'>, string> = { gamma: 'G', plasma: 'P', exotic: 'E', unknown: '?' };
const BADGE = 9;
const STRIPES = 12;
/** Oltre questa distanza sulla mappa (il 90% dei gate è più corto) la fascia coprirebbe sistemi estranei. */
const LONG_GATE = 15;

/** Rettangolo occupato da un'etichetta: sinistra, alto, destra, basso. */
type Box = [number, number, number, number];

export class OverlayLayer {
  scene: Scene = { path: [], progress: 0, stops: [], done: new Set(), avoid: new Set(), places: new Map(), wormholes: [], storms: new Map(), turn: Infinity };
  private camera!: MapCamera;
  private pulses: { index: number; born: number }[] = [];
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly graph: StarGraph;
  private readonly regions: { name: string; x: number; y: number }[];
  private readonly calm: boolean;
  private readonly stripes: CanvasPattern;

  constructor(canvas: HTMLCanvasElement, graph: StarGraph, calm: boolean) {
    this.canvas = canvas;
    this.graph = graph;
    this.calm = calm;
    this.ctx = canvas.getContext('2d')!;
    this.regions = this.regionLabels();
    this.stripes = this.stripePattern();
  }

  /** Segnala una kill appena avvenuta con un anello che si allarga. */
  pulse(index: number): void {
    this.pulses.push({ index, born: performance.now() });
    if (this.pulses.length > 60) this.pulses.shift();
  }

  draw(now: number, camera: MapCamera, dots?: Dot[]): void {
    this.camera = camera;
    const { ctx } = this;
    const ratio = this.canvas.width / camera.width;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, this.camera.width, this.camera.height);
    if (dots) this.drawBasic(dots);
    this.drawStorms();
    this.drawWormholes();
    this.drawRoute(now);
    const badges = this.drawStormBadges();
    this.drawPulses(now);
    this.drawLabels(badges);
    this.drawMarkers(now);
  }

  /** Ripiego per PC senza WebGL. */
  private drawBasic(dots: Dot[]): void {
    const { ctx } = this;
    ctx.strokeStyle = 'rgb(84 107 117 / 40%)';
    ctx.beginPath();
    for (const [a, b] of this.graph.gates) {
      const [p, q] = [this.camera.toScreen(a), this.camera.toScreen(b)];
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    dots.forEach((d, i) => {
      const p = this.camera.toScreen(i);
      ctx.fillStyle = d.color;
      ctx.fillRect(p.x - d.size / 2, p.y - d.size / 2, d.size, d.size);
    });
  }

  private line(indices: number[]): void {
    this.ctx.beginPath();
    indices.forEach((index, i) => {
      const p = this.camera.toScreen(index);
      if (i) this.ctx.lineTo(p.x, p.y);
      else this.ctx.moveTo(p.x, p.y);
    });
    this.ctx.stroke();
  }

  private drawRoute(now: number): void {
    const { ctx, scene } = this;
    if (scene.path.length < 2) return;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgb(224 160 60 / 35%)';
    this.line(scene.path.slice(0, scene.progress + 1));
    // Il ritorno è tratteggiato: spesso ripassa sopra l'andata.
    const back = scene.path.slice(Math.max(scene.turn, scene.progress));
    if (back.length > 1) {
      ctx.setLineDash([1, 7]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = ROUTE;
      this.line(back);
      ctx.setLineDash([]);
    }
    const ahead = scene.path.slice(scene.progress, scene.turn + 1);
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgb(224 160 60 / 20%)';
    this.line(ahead);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ROUTE;
    this.line(ahead);
    ctx.setLineDash([3, 15]);
    ctx.lineDashOffset = this.calm ? 0 : -(now / 45) % 18;
    ctx.strokeStyle = '#fff3d8';
    this.line(ahead);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px sans-serif';
    scene.stops.forEach((index, i) => {
      const p = this.camera.toScreen(index);
      const done = scene.done.has(index);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = done ? '#24523a' : '#17110a';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = done ? '#5fc48b' : ROUTE;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText(done ? '✓' : String(i + 1), p.x, p.y + 0.5);
    });
  }

  private drawWormholes(): void {
    const { ctx, scene } = this;
    if (!scene.wormholes.length) return;
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgb(178 132 230 / 60%)';
    for (const w of scene.wormholes) this.line([w.from, w.to]);
    ctx.restore();
  }

  /** Righe diagonali: la tempesta elettrica si riconosce anche senza distinguere i colori. */
  private stripePattern(): CanvasPattern {
    const tile = document.createElement('canvas');
    tile.width = tile.height = STRIPES;
    const ctx = tile.getContext('2d')!;
    ctx.strokeStyle = STORM_ELECTRIC;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const x of [-STRIPES, 0, STRIPES]) {
      ctx.moveTo(x - 2, STRIPES + 2);
      ctx.lineTo(x + STRIPES + 2, -2);
    }
    ctx.stroke();
    return this.ctx.createPattern(tile, 'repeat')!;
  }

  /** Zone delle tempeste: una fascia lungo i gate vicini, più fitta nella parte centrale. */
  private drawStorms(): void {
    const { ctx, camera } = this;
    if (!this.scene.storms.size) return;
    // Le righe seguono la mappa quando la si trascina.
    const origin = this.camera.toScreen(0);
    this.stripes.setTransform(new DOMMatrix([1, 0, 0, 1, origin.x % STRIPES, origin.y % STRIPES]));
    const width = Math.max(10, Math.min(44, 9 * camera.zoom));
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const electric of [false, true]) {
      ctx.strokeStyle = electric ? this.stripes : STORM;
      for (const core of [false, true]) {
        ctx.globalAlpha = (electric ? 0.4 : 0.14) + (core ? 0.12 : 0);
        ctx.lineWidth = core ? width * 1.35 : width;
        this.stormBand(electric, core);
      }
    }
    ctx.restore();
  }

  /** Un tratto solo per tutta la zona: dove le fasce si toccano il colore non si somma. */
  private stormBand(electric: boolean, core: boolean): void {
    const { ctx, scene, graph } = this;
    const { systems } = graph;
    const long = (a: number, b: number) => Math.hypot(systems[a].x - systems[b].x, systems[a].y - systems[b].y) > LONG_GATE;
    const inside = (i: number, kind: StormKind) => scene.storms.get(i)?.some((e) => e.kind === kind && (!core || e.strength === 'core'));
    ctx.beginPath();
    for (const [index, effects] of scene.storms) {
      for (const { kind, strength } of effects) {
        if ((kind === 'electric') !== electric || (core && strength !== 'core')) continue;
        const p = this.camera.toScreen(index);
        // Un tratto quasi nullo, con le estremità tonde, disegna un disco.
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 0.01, p.y);
        for (const next of graph.neighbours[index]) {
          if (next < index || long(index, next) || !inside(next, kind)) continue;
          const q = this.camera.toScreen(next);
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
        }
      }
    }
    ctx.stroke();
  }

  /** Simbolo sopra il centro di ogni tempesta; restituisce lo spazio occupato, per le etichette. */
  private drawStormBadges(): Box[] {
    const { ctx } = this;
    const boxes: Box[] = [];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px sans-serif';
    for (const [index, effects] of this.scene.storms) {
      effects.filter((e) => e.center === index).forEach(({ kind }, i) => {
        const p = this.camera.toScreen(index);
        const [x, y] = [p.x + i * (2 * BADGE + 3), p.y - 21];
        const color = kind === 'electric' ? STORM_ELECTRIC : STORM;
        ctx.beginPath();
        ctx.arc(x, y, BADGE, 0, Math.PI * 2);
        ctx.fillStyle = '#0b0e10';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = color;
        ctx.stroke();
        ctx.fillStyle = color;
        if (kind === 'electric') {
          ctx.beginPath();
          [[1.5, -6], [-4, 1], [-0.5, 1], [-1.5, 6], [4, -1.5], [0.5, -1.5]].forEach(([dx, dy], n) => (n ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)));
          ctx.closePath();
          ctx.fill();
        } else ctx.fillText(STORM_LETTERS[kind], x, y + 0.5);
        boxes.push([x - BADGE, y - BADGE, x + BADGE, y + BADGE]);
      });
    }
    ctx.restore();
    return boxes;
  }

  private drawPulses(now: number): void {
    const { ctx } = this;
    this.pulses = this.pulses.filter((p) => now - p.born < PULSE_LIFE);
    for (const pulse of this.pulses) {
      const age = (now - pulse.born) / PULSE_LIFE;
      const p = this.camera.toScreen(pulse.index);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + (this.calm ? 6 : ((now / 900) % 1) * 18), 0, Math.PI * 2);
      ctx.strokeStyle = `rgb(227 93 79 / ${((1 - age) * 90).toFixed(0)}%)`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private regionLabels() {
    const sums = new Map<string, { x: number; y: number; n: number }>();
    for (const s of this.graph.systems) {
      if (!this.graph.neighbours[s.index].length) continue;
      const r = sums.get(s.region) ?? { x: 0, y: -Infinity, n: 0 };
      sums.set(s.region, { x: r.x + s.x, y: Math.max(r.y, s.y), n: r.n + 1 });
    }
    return [...sums].map(([name, r]) => ({ name, x: r.x / r.n, y: r.y }));
  }

  private drawLabels(badges: Box[]): void {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (this.camera.zoom < 3.2) {
      ctx.font = `500 ${Math.min(15, 9 + this.camera.zoom * 3)}px sans-serif`;
      ctx.fillStyle = `rgb(190 206 214 / ${this.camera.zoom < 1.8 ? 62 : 32}%)`;
      for (const r of this.regions) {
        ctx.fillText(r.name, (r.x - this.camera.x) * this.camera.zoom + this.camera.width / 2, (this.camera.y - r.y) * this.camera.zoom + this.camera.height / 2 - 12);
      }
    }
    ctx.textAlign = 'left';
    ctx.font = '11px sans-serif';
    const { scene } = this;
    const close = this.camera.zoom >= 3.2;
    const first = [...scene.places.keys(), scene.selected, scene.pilot, ...scene.stops, ...scene.path].filter((i) => i !== undefined);
    const highlighted = new Set(first);
    const taken: Box[] = scene.stops.map((i) => {
      const p = this.camera.toScreen(i);
      return [p.x - 10, p.y - 10, p.x + 10, p.y + 10];
    });
    taken.push(...badges);
    for (const index of highlighted) this.label(index, scene.places.has(index) ? PLACE : '#ffe2ae', taken);
    if (!close) return;
    for (const s of this.graph.systems) if (!highlighted.has(s.index)) this.label(s.index, '#aebbc1', taken);
  }

  /** Scrive il nome accanto al sistema, in una posizione libera; se non c'è, lo omette. */
  private label(index: number, color: string, taken: Box[]): void {
    const { ctx } = this;
    const p = this.camera.toScreen(index);
    if (p.x < -80 || p.y < -20 || p.x > this.camera.width + 20 || p.y > this.camera.height + 20) return;
    const place = this.scene.places.get(index);
    const text = place ? `★ ${place}` : this.graph.systems[index].name;
    const width = ctx.measureText(text).width;
    const spots = [[13, 0], [-13 - width, 0], [-width / 2, -17], [-width / 2, 17]];
    for (const [dx, dy] of spots) {
      const box: Box = [p.x + dx - 2, p.y + dy - 7, p.x + dx + width + 2, p.y + dy + 7];
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgb(7 9 11 / 85%)';
      ctx.strokeText(text, p.x + dx, p.y + dy);
      ctx.fillStyle = color;
      ctx.fillText(text, p.x + dx, p.y + dy);
      return;
    }
  }

  private ring(index: number, radius: number, color: string, width = 1.5): void {
    const p = this.camera.toScreen(index);
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
  }

  private drawMarkers(now: number): void {
    const { ctx, scene } = this;
    for (const index of scene.avoid) {
      const p = this.camera.toScreen(index);
      ctx.strokeStyle = '#e35d4f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - 5, p.y - 5);
      ctx.lineTo(p.x + 5, p.y + 5);
      ctx.moveTo(p.x + 5, p.y - 5);
      ctx.lineTo(p.x - 5, p.y + 5);
      ctx.stroke();
    }
    for (const index of scene.places.keys()) this.ring(index, 8, PLACE, 2);
    if (scene.hovered !== undefined) this.ring(scene.hovered, 9, '#ffffff', 1);
    if (scene.selected !== undefined) this.ring(scene.selected, 14, ACCENT, 2);
    if (scene.pilot !== undefined) {
      const wave = this.calm ? 0.5 : (now / 1600) % 1;
      this.ring(scene.pilot, 8 + wave * 18, `rgb(102 195 221 / ${((1 - wave) * 90).toFixed(0)}%)`, 2);
      const p = this.camera.toScreen(scene.pilot);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 9);
      ctx.lineTo(p.x + 7, p.y + 7);
      ctx.lineTo(p.x, p.y + 3);
      ctx.lineTo(p.x - 7, p.y + 7);
      ctx.closePath();
      ctx.fillStyle = ACCENT;
      ctx.fill();
      ctx.strokeStyle = '#07090b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

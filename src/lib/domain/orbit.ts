/** Disposizione degli oggetti di un sistema visti dall'alto, e distanze tra loro. */

/** Posizione in centesimi di unità astronomica, con la stella in 0,0,0. */
export type Spot = readonly [x: number, y: number, z: number];

/** Portata massima dello scanner direzionale, in unità astronomiche. */
export const DSCAN_AU = 14.3;

export const distanceAu = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 100;

const PASSES = 80;

/**
 * Coordinate sullo schermo, con la stella al centro. Le distanze sono compresse (radice quadrata)
 * perché i pianeti interni non finiscano uno sull'altro; chi resta sovrapposto viene scostato.
 */
export function arrange(spots: Spot[], radius: number, gap: number): { x: number; y: number }[] {
  const far = Math.max(1, ...spots.map(([x, , z]) => Math.hypot(x, z)));
  const placed = spots.map(([x, , z], i) => {
    const r = Math.hypot(x, z);
    // Oggetti nello stesso punto partono in direzioni diverse, altrimenti non si separerebbero.
    const angle = (r ? Math.atan2(-z, x) : 0) + i * 1e-3;
    const shown = Math.max(gap, radius * Math.sqrt(r / far));
    return { x: Math.cos(angle) * shown, y: Math.sin(angle) * shown };
  });
  for (let pass = 0; pass < PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const [a, b] = [placed[i], placed[j]];
        const distance = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
        if (distance >= gap) continue;
        const push = (gap - distance) / 2 / distance;
        const [dx, dy] = [(b.x - a.x) * push, (b.y - a.y) * push];
        a.x -= dx; a.y -= dy; b.x += dx; b.y += dy;
        moved = true;
      }
    }
    for (const p of placed) {
      const r = Math.hypot(p.x, p.y) || 1;
      const limit = Math.min(radius, Math.max(gap, r));
      p.x *= limit / r; p.y *= limit / r;
    }
    if (!moved) break;
  }
  return placed;
}

/** Angolo, in gradi, tra le direzioni con cui si arriva a `target` partendo da `a` e da `b`. */
export function approachAngle(target: Spot, a: Spot, b: Spot): number {
  const [u, v] = [a, b].map((s) => s.map((n, i) => n - target[i]));
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const size = Math.hypot(...u) * Math.hypot(...v);
  return size ? (Math.acos(Math.max(-1, Math.min(1, dot / size))) * 180) / Math.PI : 0;
}

/** Sotto questo angolo una bolla messa sulla linea tra due gate può ancora prendere la nave. */
const SAFE_ANGLE = 20;
/** Più vicino di così la direzione non è affidabile: le posizioni sono arrotondate al centesimo di AU. */
const MIN_AU = 1;

export interface Detour<T> {
  via: T;
  /** Scostamento minimo dalle linee che arrivano dagli altri gate. */
  angle: number;
  /** Da qui lo scanner direzionale vede il gate. */
  scannable: boolean;
}

/**
 * Tappa intermedia da cui arrivare a un gate fuori dalla linea degli altri gate, dove si mettono
 * di solito le bolle. Preferisce i punti da cui si può controllare il gate con lo scanner.
 */
export function safeDetour<T extends { spot: Spot }>(target: Spot, gates: Spot[], candidates: T[]): Detour<T> | undefined {
  const lines = gates.filter((g) => distanceAu(g, target) > 0);
  const options = candidates.filter((c) => distanceAu(c.spot, target) >= MIN_AU).map((via) => ({
    via, angle: Math.min(180, ...lines.map((g) => approachAngle(target, g, via.spot))), scannable: distanceAu(via.spot, target) <= DSCAN_AU,
  })).filter((o) => o.angle >= SAFE_ANGLE);
  return options.sort((a, b) => Number(b.scannable) - Number(a.scannable) || b.angle - a.angle)[0];
}

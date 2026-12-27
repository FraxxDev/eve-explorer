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

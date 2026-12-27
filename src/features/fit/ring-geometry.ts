/** Posizioni degli slot sull'anello, come nella finestra di fitting del gioco. */
import type { SlotKind } from '../../lib/data/types.ts';

/** Primo angolo di ogni fila (0 = alto, senso orario). */
export const RACKS: Record<SlotKind, number> = { high: -34, medium: 53, low: 141, rig: -76 };
const STEP = 10.4;

export const slotAngle = (kind: SlotKind, index: number) => RACKS[kind] + index * STEP;

/** Punto in percentuale su un cerchio di raggio `radius` centrato in 50,50. */
export function point(angle: number, radius: number): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180;
  return { x: 50 + Math.sin(rad) * radius, y: 50 - Math.cos(rad) * radius };
}

export function arc(from: number, to: number, radius: number): string {
  const a = point(from, radius);
  const b = point(to, radius);
  return `M${a.x} ${a.y}A${radius} ${radius} 0 0 ${to > from ? 1 : 0} ${b.x} ${b.y}`;
}

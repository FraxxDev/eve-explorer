/** Sovranità delle alleanze: colori stabili e alleanze più grandi. Logica pura. */

export interface Holding {
  alliance: number;
  /** Sistemi che l'alleanza controlla. */
  systems: number;
}

/** Mescola i bit dell'id: id vicini danno colori lontani. */
function mix(id: number): number {
  let h = Math.imul(id ^ (id >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Colore sempre uguale per la stessa alleanza, su ogni computer e in ogni sessione. */
export function allianceColor(id: number): string {
  const h = mix(id);
  const hue = h % 360;
  const light = [58, 72, 48][(h >>> 9) % 3];
  const saturation = [72, 58][(h >>> 13) % 2];
  return `hsl(${hue} ${saturation}% ${light}%)`;
}

/** Alleanze per numero di sistemi, dalla più grande; a pari sistemi decide l'id, così l'ordine non cambia. */
export function holdings(owners: Readonly<Record<number, number>>): Holding[] {
  const count = new Map<number, number>();
  for (const alliance of Object.values(owners)) count.set(alliance, (count.get(alliance) ?? 0) + 1);
  return [...count].map(([alliance, systems]) => ({ alliance, systems })).sort((a, b) => b.systems - a.systems || a.alliance - b.alliance);
}

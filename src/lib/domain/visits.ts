/** Sistemi esplorati da poco: per un po' il pianificatore non li ripropone come tappe. */

/** ID del sistema → quando ci sei stato. */
export type Visits = Record<string, number>;

const HOUR = 3_600_000;

/** Durate tra cui scegliere, in ore. L'ultima è anche il limite oltre cui una visita si cancella. */
export const COOLDOWNS = [6, 12, 24, 48, 72, 168];

/** Visite ancora valide, dalla più recente. */
export function recent(visits: Visits, hours: number, now: number): { id: number; time: number }[] {
  return Object.entries(visits)
    .map(([id, time]) => ({ id: Number(id), time }))
    .filter(({ time }) => now - time < hours * HOUR)
    .sort((a, b) => b.time - a.time);
}

/** Aggiunge una visita e cancella quelle troppo vecchie per qualunque durata. */
export function withVisit(visits: Visits, id: number, now: number): Visits {
  const kept = recent(visits, COOLDOWNS.at(-1)!, now).map((v) => [v.id, v.time]);
  return { ...Object.fromEntries(kept), [id]: now };
}

export function withoutVisit(visits: Visits, id: number): Visits {
  return Object.fromEntries(Object.entries(visits).filter(([key]) => key !== String(id)));
}

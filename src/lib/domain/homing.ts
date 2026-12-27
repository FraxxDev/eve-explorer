/** Cosa fare della rotta quando il pilota cambia sistema. */
export interface Move {
  /** Sistemi della rotta ancora da percorrere, quello attuale compreso. */
  remaining: number[];
  /** Tappe da esplorare che restano. */
  stops: number[];
  here: number;
  /** Il pilota stava seguendo la rotta prima di questo salto. */
  following: boolean;
  /** Si trova in highsec. */
  safe: boolean;
  /** Salti da qui a un altro sistema, -1 se è troppo lontano. */
  hopsTo: (index: number) => number;
}

/** Salti entro cui conviene riprendere il giro invece di tornare a casa. */
const REJOIN_JUMPS = 5;

export function afterMove({ remaining, stops, here, following, safe, hopsTo }: Move): 'keep' | 'rejoin' | 'home' {
  if (remaining.includes(here)) return 'keep';
  // Senza rotta, o a rotta finita, si propone il ritorno solo dove serve; una mai iniziata resta com'è.
  if (remaining.length < 2) return safe ? 'keep' : 'home';
  if (!following) return 'keep';
  const near = stops.some((s) => remaining.includes(s)) && remaining.some((i) => {
    const hops = hopsTo(i);
    return hops >= 0 && hops <= REJOIN_JUMPS;
  });
  return near ? 'rejoin' : 'home';
}

/**
 * Primo tratto della rotta senza sistemi ripetuti: il gioco rifiuta due waypoint uguali, quindi un giro
 * con ritorno si invia a pezzi. Il sistema attuale non è una destinazione e resta fuori.
 */
export function firstLeg(remaining: number[]): number[] {
  const repeat = remaining.findIndex((s, i) => remaining.indexOf(s) < i);
  return remaining.slice(1, repeat < 0 ? undefined : repeat);
}

/** Evita di cambiare strada per differenze minime. */
export const worthSwitching = (current: number, candidate: number): boolean => candidate < current * 0.8;

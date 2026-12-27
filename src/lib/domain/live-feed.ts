/**
 * Regole per seguire le kill in diretta senza farsi bloccare (zkillboard.com/api/docs, sezione R2Z2):
 * la posizione si salva, il puntatore `sequence.json` si chiede di rado, dopo un blocco si sta fermi.
 */
export interface FeedState {
  /** Prossima kill da leggere. */
  sequence?: number;
  /** Quando è stata letta l'ultima. */
  at?: number;
  /** Quando è stato chiesto l'ultimo puntatore. */
  pointerAt?: number;
  blockedUntil?: number;
  /** Blocchi di fila, per aspettare sempre di più. */
  blocks?: number;
}

const MINUTE = 60_000;
/** Oltre, recuperare le kill perse costa più richieste che ripartire dal puntatore. */
const RESUME_WITHIN = 60 * MINUTE;
const POINTER_EVERY = 5 * MINUTE;
const FIRST_BLOCK = 15 * MINUTE;
const LONGEST_BLOCK = 2 * 60 * MINUTE;

/** Cosa fare prima della prossima richiesta: aspettare, riprendere da dove si era o chiedere il puntatore. */
export function nextRequest({ sequence, at = 0, pointerAt = 0, blockedUntil = 0 }: FeedState, now: number): { wait: number } | 'resume' | 'pointer' {
  if (blockedUntil > now) return { wait: blockedUntil - now };
  if (sequence !== undefined && now - at < RESUME_WITHIN) return 'resume';
  const since = now - pointerAt;
  return since < POINTER_EVERY ? { wait: POINTER_EVERY - since } : 'pointer';
}

/** Attesa quando la kill successiva non c'è ancora: almeno 6 secondi, poi sempre di più. */
export const edgeWait = (misses: number): number => Math.min(6500 * 1.4 ** Math.max(0, misses - 1), 30_000);

export function blocked(state: FeedState, now: number, retryAfter = 0): FeedState {
  const blocks = (state.blocks ?? 0) + 1;
  return { ...state, blocks, blockedUntil: now + Math.max(retryAfter, Math.min(FIRST_BLOCK * 2 ** (blocks - 1), LONGEST_BLOCK)) };
}

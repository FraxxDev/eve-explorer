/** Preferenze dell'utente, salvate automaticamente. */
import { db } from '../db.ts';
import type { DockLayout } from '../domain/dock.ts';
import type { Place } from './places.ts';

export type SkillMode = 'none' | 'alpha' | 'all5' | 'pilot';

const DEFAULTS = {
  clientId: '',
  startSystem: 30000142,
  /** Dove tornare; finché non lo scegli è la partenza che avevi salvato. */
  homeSystem: 30000142,
  /** Tiene pronta la strada di casa dalla posizione attuale. */
  autoHome: false,
  maxJumps: 25,
  stops: 6,
  minScore: 70,
  useWormholes: false,
  liveKills: true,
  showLegend: true,
  avoid: [] as number[],
  places: [] as Place[],
  /** Gate con un punto a 500 km salvato nel gioco (vedi perches.ts). */
  perches: [] as string[],
  returnTrip: true,
  /** Reinvia la rotta al gioco ogni volta che cambia. */
  autoSend: false,
  /** Disposizione delle schede cambiata dall'utente, per sezione (vedi lib/ui/Dock.svelte). */
  docks: {} as Record<string, DockLayout>,
  /** Oggetti osservati nel Mercato. */
  watch: [] as number[],
  marketHub: 'Jita',
  skillMode: 'alpha' as SkillMode,
  accounting: 0,
  broker: 0,
  /** Attesa accettata per vendere meglio: posizione in WAITS (features/sell/find-buyers.ts). */
  saleWait: 0,
  /** In quanti mercati si può dividere il carico. */
  saleStops: 1,
  allowLowsecSale: false,
  defaultFit: '',
};

export type Settings = typeof DEFAULTS;

export const settings = $state<Settings>(structuredClone(DEFAULTS));

export async function loadSettings(): Promise<void> {
  const saved = await db.get<Partial<Settings>>('settings', 'main');
  // Le preferenze di versioni vecchie che non esistono più si perdono qui.
  const known = Object.entries(saved ?? {}).filter(([key]) => key in DEFAULTS);
  Object.assign(settings, saved?.startSystem && { homeSystem: saved.startSystem }, Object.fromEntries(known));
}

/** Da chiamare una volta in un componente: salva a ogni modifica. */
export function autosaveSettings(): void {
  $effect(() => {
    const copy = $state.snapshot(settings);
    const timer = setTimeout(() => void db.set('settings', 'main', copy), 300);
    return () => clearTimeout(timer);
  });
}

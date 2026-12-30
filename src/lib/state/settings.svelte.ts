/** Preferenze dell'utente, salvate automaticamente. */
import type { Ore } from '../data/types.ts';
import { db } from '../db.ts';
import type { CartLine } from '../domain/buying.ts';
import type { DockLayout } from '../domain/dock.ts';
import type { Autopilot } from '../domain/homing.ts';
import type { LogGroup } from '../domain/mining.ts';
import { DEFAULT_OVERLAY } from '../domain/overlay.ts';
import { language, type Language } from '../i18n/index.ts';
import type { Step } from '../domain/skills.ts';
import type { Passage } from '../domain/planner.ts';
import type { RoadStyle } from '../domain/roads.ts';
import type { StormMode } from '../domain/storms.ts';
import type { Visits } from '../domain/visits.ts';
import type { Place } from './places.ts';

/** Come si ricordano i sistemi visitati: da soli e a mano, solo a mano, per niente. */
export type VisitMode = 'auto' | 'manual' | 'off';

export type SkillMode = 'none' | 'alpha' | 'all5' | 'pilot';

const DEFAULTS = {
  /** Scelta all'avvio in src/main.ts, si cambia con `changeLanguage`. */
  language: 'it' as Language,
  clientId: '',
  startSystem: 30000142,
  /** Dove tornare; finché non lo scegli è la partenza che avevi salvato. */
  homeSystem: 30000142,
  /** Tiene pronta la strada di casa dalla posizione attuale. */
  autoHome: false,
  /** Scheda dei giri in nullsec aperta: chi usa l'app per altro la trova chiusa. */
  toursOpen: false,
  maxJumps: 25,
  stops: 6,
  minScore: 70,
  useWormholes: false,
  /** Strada dei viaggi senza carico: rotte e giri. La soglia `minScore` vale anche per le tappe dei giri. */
  roads: 'safe' as RoadStyle,
  /** Strada dei viaggi con carico: ritorno a casa, Vendi, "Compra vicino" e carrello. */
  cargoRoads: 'safe' as RoadStyle,
  cargoMinScore: 70,
  /** Propone giri diversi a ogni ricerca, tra quelli abbastanza sicuri. */
  varyTours: true,
  /** Zone proposte nelle ultime ricerche, dalla più recente. */
  seenTours: [] as Passage[][],
  liveKills: true,
  /** Suoni dell'interfaccia (lib/ui/sound.ts). */
  sounds: true,
  showLegend: true,
  avoid: [] as number[],
  places: [] as Place[],
  /** Gate con un punto a 500 km salvato nel gioco (vedi perches.ts). */
  perches: [] as string[],
  returnTrip: true,
  /** Tempeste elettriche, dove il cloak non funziona: vale per giri e rotte. */
  electricStorms: 'avoid' as StormMode,
  visitMode: 'auto' as VisitMode,
  /** Per quante ore un sistema visitato non viene riproposto. */
  visitHours: 24,
  visits: {} as Visits,
  /** Fin dove mandare al gioco una destinazione sola invece di un waypoint per sistema. */
  autopilot: 'high' as Autopilot,
  /** Reinvia la rotta al gioco ogni volta che cambia. */
  autoSend: false,
  /** Disposizione delle schede cambiata dall'utente, per sezione (vedi lib/ui/Dock.svelte). */
  docks: {} as Record<string, DockLayout>,
  /** Oggetti osservati nel Mercato. */
  watch: [] as number[],
  /** Hangar: valore vendendo subito o con propri ordini, nell'hub preferito. */
  hangarSale: 'now' as 'now' | 'order',
  /** Giorni riassunti nel Portafoglio; 0 per tutto ciò che è salvato. */
  walletDays: 30,
  marketHub: 'Jita',
  /** Vendi: percentuale del prezzo "subito" pagata da un buyback, per lo scambio tra giocatori. */
  tradePercent: 90,
  /** Carrello del Mercato. */
  cart: [] as CartLine[],
  /** Dove cercare chi vende vicino: salti e tipo di sistemi. */
  buyJumps: 10,
  buyBand: 'high' as 'high' | 'any',
  /**
   * ISK che un salto in più deve far risparmiare, nel carrello. Scelto a mano, non misurato: circa un minuto di
   * viaggio per chi guadagna una quindicina di milioni l'ora.
   */
  cartJumpCost: 250_000,
  /** Parte aperta della Produzione. */
  productionTab: 'planets' as 'planets' | 'industry' | 'mining',
  /** Tassa mostrata dall'ufficio doganale, in percentuale. */
  planetsTax: 10,
  /** Livello della Command Center nel calcolatore. */
  planetsLevel: 4,
  /** Vende con ordini propri invece che a chi compra subito. */
  planetsOrders: false,
  planetsJumps: 8,
  planetsBand: 'high' as 'high' | 'any',
  /** Dove si lavora: 0 è il sistema di casa. */
  industrySystem: 0,
  industryPlace: 'station' as 'station' | 'complex' | 'structure',
  /** Tassa e sconto della struttura di giocatori, in percentuale. */
  industryTax: 1,
  industryDiscount: 0,
  industryAlpha: true,
  /** Materiali comprati subito o con propri ordini. */
  industryBuying: 'now' as 'now' | 'order',
  /** Skill usate senza login. */
  industrySkill: 0,
  industryAdvanced: 0,
  miningReprocessing: 0,
  miningEfficiency: 0,
  /** Livello della skill del singolo minerale, che cambia per ognuno. */
  miningProcessing: 0,
  /** Resa della stazione, in percentuale, e standing con chi la possiede. */
  miningBase: 50,
  miningStanding: 0,
  miningKind: 'ore' as Ore['kind'],
  miningSale: 'now' as 'now' | 'order',
  miningGroup: 'day' as LogGroup,
  skillMode: 'alpha' as SkillMode,
  /** Skill da allenare, nell'ordine scelto (features/skills). */
  skillPlan: [] as Step[],
  /** Velocità di allenamento: CCP non dice se il clone è Omega, di solito si capisce dalla coda. */
  skillClone: 'auto' as 'auto' | 'alpha' | 'omega',
  /** Livello a cui portare le skill da esplorazione. */
  skillTarget: 3,
  accounting: 0,
  broker: 0,
  /** Attesa accettata per vendere meglio: posizione in WAITS (features/sell/find-buyers.ts). */
  saleWait: 0,
  /** In quanti mercati si può dividere il carico. */
  saleStops: 1,
  allowLowsecSale: false,
  defaultFit: '',
  /** Blocchi dell'overlay sopra al gioco (features/overlay); da leggere con `reconcile`. */
  overlay: DEFAULT_OVERLAY,
  /** Spiegazione per Hyprland nell'overlay, finché l'utente non la chiude. */
  overlayHyprlandTip: true,
  /** Ultime novità chiuse dall'utente (src/app/news.ts). */
  newsSeen: 0,
  /** Triangoli delle novità già visti (MARKS in src/app/news.ts). */
  marksSeen: [] as string[],
};

export type Settings = typeof DEFAULTS;

export const settings = $state<Settings>(structuredClone(DEFAULTS));

/** Falso se è la prima apertura: non c'era ancora niente di salvato. */
export async function loadSettings(): Promise<boolean> {
  const saved = await db.get<Partial<Settings>>('settings', 'main');
  // Chi usava già l'app ritrova aperti i giri in nullsec.
  // Le preferenze di versioni vecchie che non esistono più si perdono qui.
  const known = Object.entries(saved ?? {}).filter(([key]) => key in DEFAULTS);
  Object.assign(settings, saved?.startSystem && { homeSystem: saved.startSystem }, saved && { toursOpen: true }, saved?.minScore && { cargoMinScore: saved.minScore }, Object.fromEntries(known), { language });
  return !!saved;
}

/** Da chiamare una volta in un componente: salva a ogni modifica. */
export function autosaveSettings(): void {
  $effect(() => {
    const copy = $state.snapshot(settings);
    const timer = setTimeout(() => void db.set('settings', 'main', copy), 300);
    return () => clearTimeout(timer);
  });
}

/** I testi si leggono all'avvio: la lingua nuova vale ricaricando la pagina. */
export async function changeLanguage(chosen: Language): Promise<void> {
  await db.set('settings', 'main', { ...$state.snapshot(settings), language: chosen });
  location.reload();
}

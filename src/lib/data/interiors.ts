/** Interno dei sistemi: stella, pianeti, gate e stazioni con le posizioni. Non cambia mai tra una versione e l'altra. */
import { t } from '../i18n/index.ts';

/** Posizione in centesimi di unità astronomica, con la stella al centro. */
type Spot = [x: number, y: number, z: number];

export interface Interior {
  /** Pianeti in ordine di orbita: numero, tipo, posizione, id, raggio in km. */
  planets: [index: number, type: number, ...Spot, id: number, radius: number][];
  /** Gate: id, id del sistema di arrivo, posizione. */
  gates: [id: number, to: number, ...Spot][];
  /** Stazioni NPC: id, numero del pianeta vicino, posizione. */
  stations: [id: number, planet: number, ...Spot][];
}

/** Per id di sistema. */
export type Interiors = Record<number, Interior>;

let loading: Promise<Interiors> | undefined;

/** Scarica il file solo la prima volta che si apre la mappa interna. */
export function loadInteriors(): Promise<Interiors> {
  loading ??= fetch('./data/interiors.json').then((r) => {
    if (!r.ok) throw new Error(t.data.missingFile('interiors.json'));
    return r.json();
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

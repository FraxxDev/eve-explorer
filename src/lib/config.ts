/** Costanti globali: indirizzi, limiti e valori di gioco. */

export const APP_VERSION = '0.1.0';
export const APP_AGENT = `eve-explorer/${APP_VERSION}`;
export const CALLBACK_URL = 'http://localhost:8377/';

export const ESI = 'https://esi.evetech.net';
export const ESI_COMPAT_DATE = '2026-11-19';
export const ZKILL = 'https://zkillboard.com/api';
export const R2Z2 = 'https://r2z2.zkillboard.com/ephemeral';
export const EVE_SCOUT = 'https://api.eve-scout.com/v2/public/signatures';
export const FUZZWORK = 'https://market.fuzzwork.co.uk/aggregates';
/** Pagina del progetto: guide che non stanno nell'app (per esempio l'overlay su Hyprland nel README). */
export const REPOSITORY = 'https://github.com/FraxxDev/eve-explorer';
export const IMAGES = 'https://images.evetech.net';
export const SDE_BASE = 'https://developers.eveonline.com/static-data/tranquility';
export const FIT_DATA_PKG = 'https://registry.npmjs.org/@eveshipfit/sde';
/** Versione maggiore dei dati fit compatibile col motore incluso. */
export const FIT_DATA_MAJOR = 14;

export interface Hub {
  name: string;
  station: number;
  system: number;
  region: number;
}

export const HUBS: Hub[] = [
  { name: 'Jita', station: 60003760, system: 30000142, region: 10000002 },
  { name: 'Amarr', station: 60008494, system: 30002187, region: 10000043 },
  { name: 'Dodixie', station: 60011866, system: 30002659, region: 10000032 },
  { name: 'Rens', station: 60004588, system: 30002510, region: 10000030 },
  { name: 'Hek', station: 60005686, system: 30002053, region: 10000042 },
];

/** Il PLEX si scambia in un mercato unico, uguale ovunque. */
export const PLEX = 44992;
export const PLEX_REGION = 19000001;

export const THERA = 31000005;
export const TURNUR = 30002086;
/** Sistemi da non proporre mai: Zarzakh blocca i gate di uscita. */
export const NEVER_VISIT = new Set([30100000]);

export const BASE_SALES_TAX = 0.075;
export const ACCOUNTING_SKILL = 16622;
export const BROKER_SKILL = 3446;

/** Skill di chi esplora: sonde (forza, raggio, tempo, precisione), virus dei due analizzatori, cloak. */
export const EXPLORATION_SKILLS = [3412, 25739, 25811, 25810, 21718, 13278, 11579];
/** Altre skill che si sentono su ogni nave: guida, capacitor, CPU e Power Grid, difese. */
export const PILOT_SKILLS = [3449, 3453, 3452, 3454, 3455, 3327, 3426, 3413, 3418, 3417, 3392, 3419, 3394, 3431];

/** Navi da exploration economiche: fregate T1 e corvette. */
export const EXPLORER_HULLS = [605, 607, 586, 29248];
export const CORVETTE_HULLS = [601, 596, 606, 588];
/** Navi usate dagli esploratori: se vengono distrutte, il segnale è forte. */
export const EXPLORER_VICTIMS = new Set([
  605, 607, 586, 29248, 33468, 11188, 11192, 11182, 11172,
]);

/** Fazioni NPC che attaccano chiunque: Guristas, Angel, Blood Raider, Sansha, Serpentis, Drifter, droni, Triglavian. */
export const PIRATE_FACTIONS = new Set([500010, 500011, 500012, 500019, 500020, 500024, 500025, 500026]);
/** Le loro corporazioni: spesso zKillboard indica solo questa. Polizia, CONCORD e torrette restano fuori: puniscono chi se lo merita. */
export const PIRATE_CORPS = new Set([
  1000124, 1000127, 1000133, 1000134, 1000135, 1000136, 1000138, 1000141, 1000157, 1000161, 1000162,
  1000274, 1000287, 1000288, 1000289, 1000290, 1000291, 1000292, 1000293, 1000294, 1000298, 1000436, 1000437,
]);

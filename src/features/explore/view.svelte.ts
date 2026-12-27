/** Stato visivo della mappa: selezione, colori e inquadratura. */
import { game } from '../../lib/state/game.svelte.ts';
import { intel } from '../../lib/state/intel.svelte.ts';
import type { StarSystem } from '../../lib/domain/graph.ts';
import type { Pose } from './map-camera.ts';
import { riskColor, SECURITY_COLORS, securityColor } from '../../lib/ui/format.ts';

export const COLOR_MODES = {
  risk: 'Sicurezza stimata',
  security: 'Security status',
  jumps: 'Salti (ultima ora)',
  kills: 'Kill PvP recenti',
} as const;
export type ColorMode = keyof typeof COLOR_MODES;

class View {
  selected = $state<number | undefined>();
  /** Sistema di cui si guarda l'interno. */
  inside = $state<number | undefined>();
  mode = $state<ColorMode>('risk');
  /** Ultima inquadratura, per ritrovarla tornando su Esplora. */
  pose?: Pose;
  /** Sistemi da inquadrare; la mappa lo svuota appena li ha inquadrati. */
  frame = $state.raw<number[]>([]);

  focus(indices: number[]): void {
    this.frame = [...indices];
  }
}

export const view = new View();

/** Salti all'ora oltre i quali il colore è al massimo. */
const BUSY_JUMPS = 240;
const IDLE = '#3a4449';
const heatColor = (heat: number) => `hsl(${(48 - heat * 44).toFixed(0)} 85% 58%)`;
const HEAT = [0, 0.5, 1].map(heatColor);

/** Scala dei colori di ogni modalità, spiegata nella legenda. */
export const SCALES: Record<ColorMode, { colors: string[]; from: string; to: string; note: string }> = {
  risk: {
    colors: [0, 25, 50, 75, 100].map(riskColor), from: '0 pericoloso', to: '100 tranquillo',
    note: 'Stima su traffico e kill dell\'ultima ora, nel sistema e fino a 3 salti di distanza. Dove pianifichi un giro o apri un sistema conta anche le ultime 24 ore. I punti sotto 50 sono più grandi.',
  },
  security: {
    colors: SECURITY_COLORS, from: '0.0 nullsec', to: '1.0 highsec',
    note: 'Il valore fisso del gioco: da 0.5 in su è highsec, da 0.1 a 0.4 lowsec, da 0.0 in giù nullsec.',
  },
  jumps: {
    colors: HEAT, from: 'pochi salti', to: `${BUSY_JUMPS} o più`,
    note: 'Navi passate nell\'ultima ora. Più il punto è grande e rosso, più c\'è traffico. Grigio: nessuno.',
  },
  kills: {
    colors: HEAT, from: 'poche navi perse', to: 'molte',
    note: 'Navi distrutte di recente. Più il punto è grande e rosso, più si combatte. Grigio: nessuna.',
  },
};

export interface Dot {
  color: string;
  /** Diametro in pixel a zoom medio. */
  size: number;
}

export function dotOf(system: StarSystem, mode: ColorMode): Dot {
  if (mode === 'security') return { color: securityColor(system.security), size: 4 };
  if (mode === 'risk') {
    const { score } = intel.riskOf(system);
    return { color: riskColor(score), size: score < 50 ? 6 : 4 };
  }
  const activity = intel.activityOf(system.id);
  const value = mode === 'jumps' ? activity.jumps / (BUSY_JUMPS / 20) : Math.max(activity.shipKills, intel.killsIn(system.id).length / 3) * 3;
  if (value === 0) return { color: IDLE, size: 3 };
  const heat = Math.min(1, value / 20);
  return { color: heatColor(heat), size: 4 + heat * 12 };
}

export const systemAt = (index: number | undefined): StarSystem | undefined => (index === undefined ? undefined : game.graph.systems[index]);

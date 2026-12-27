/** Stato visivo della mappa: selezione, colori e inquadratura. */
import { game } from '../../lib/state/game.svelte.ts';
import { intel } from '../../lib/state/intel.svelte.ts';
import type { StarSystem } from '../../lib/domain/graph.ts';
import { riskColor, securityColor } from '../../lib/ui/format.ts';

export const COLOR_MODES = {
  risk: 'Sicurezza stimata',
  security: 'Security status',
  jumps: 'Salti (ultima ora)',
  kills: 'Kill PvP recenti',
} as const;
export type ColorMode = keyof typeof COLOR_MODES;

class View {
  selected = $state<number | undefined>();
  mode = $state<ColorMode>('risk');
  /** Sistemi da inquadrare; cambia riferimento a ogni richiesta. */
  frame = $state.raw<number[]>([]);

  focus(indices: number[]): void {
    this.frame = [...indices];
  }
}

export const view = new View();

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
  const value = mode === 'jumps' ? activity.jumps / 12 : Math.max(activity.shipKills, intel.killsIn(system.id).length / 3) * 3;
  if (value === 0) return { color: '#3a4449', size: 3 };
  const heat = Math.min(1, value / 20);
  return { color: `hsl(${(48 - heat * 44).toFixed(0)} 85% 58%)`, size: 4 + heat * 12 };
}

export const systemAt = (index: number | undefined): StarSystem | undefined => (index === undefined ? undefined : game.graph.systems[index]);

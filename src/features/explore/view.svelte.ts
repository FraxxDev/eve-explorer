/** Stato visivo della mappa: selezione, colori e inquadratura. */
import { t } from '../../lib/i18n/index.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { intel } from '../../lib/state/intel.svelte.ts';
import type { StarSystem } from '../../lib/domain/graph.ts';
import type { Pose } from './map-camera.ts';
import { allianceColor } from '../../lib/domain/sovereignty.ts';
import { riskColor, SECURITY_COLORS, securityColor } from '../../lib/ui/format.ts';

export const COLOR_MODES = t.explore.colorModes;
export type ColorMode = keyof typeof COLOR_MODES;

class View {
  selected = $state<number | undefined>();
  /** Aumenta a ogni sistema scelto dalla mappa: la sua scheda passa davanti alle altre. */
  picks = $state(0);
  /** Sistema di cui si guarda l'interno. */
  inside = $state<number | undefined>();
  mode = $state<ColorMode>('risk');
  /** Ultima inquadratura, per ritrovarla tornando su Esplora. */
  pose?: Pose;
  /** Sistemi da inquadrare; la mappa lo svuota appena li ha inquadrati. */
  frame = $state.raw<number[]>([]);

  /** Sceglie un sistema dalla mappa o dalla ricerca. */
  pick(index: number | undefined): void {
    this.selected = index;
    if (index !== undefined) this.picks++;
  }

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
export const SCALES: Record<Exclude<ColorMode, 'alliance'>, { colors: string[]; from: string; to: string; note: string }> = {
  risk: { colors: [0, 25, 50, 75, 100].map(riskColor), ...t.explore.scales.risk },
  security: { colors: SECURITY_COLORS, ...t.explore.scales.security },
  jumps: { colors: HEAT, ...t.explore.scales.jumps, to: t.explore.scales.jumps.to(BUSY_JUMPS) },
  kills: { colors: HEAT, ...t.explore.scales.kills },
};
/** Per alleanza non c'è una scala: la legenda elenca le alleanze più grandi. */
export const scaleOf = (mode: ColorMode) => (mode === 'alliance' ? undefined : SCALES[mode]);

/** Nullsec senza un'alleanza: NPC o senza padrone. */
export const UNCLAIMED = '#6b767b';
const OUTSIDE = '#262d31';

export interface Dot {
  color: string;
  /** Diametro in pixel a zoom medio. */
  size: number;
}

export function dotOf(system: StarSystem, mode: ColorMode): Dot {
  if (mode === 'alliance') {
    const owner = intel.ownerOf(system.id);
    if (owner) return { color: allianceColor(owner), size: 5 };
    return system.band === 'null' ? { color: UNCLAIMED, size: 3 } : { color: OUTSIDE, size: 2 };
  }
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

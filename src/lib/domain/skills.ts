/** Allenamento delle skill: punti, tempi, requisiti in ordine e piano. */
import type { Need, SkillData } from '../data/types.ts';

export type Attribute = 'intelligence' | 'memory' | 'charisma' | 'perception' | 'willpower';
export type Attributes = Record<Attribute, number>;

/** Un personaggio nuovo, senza impianti. */
export const BASE_ATTRIBUTES: Attributes = { intelligence: 20, memory: 20, perception: 20, willpower: 20, charisma: 19 };
/** Identificativi degli attributi nei dati di gioco. */
const ATTRIBUTE: Record<number, Attribute> = { 164: 'charisma', 165: 'intelligence', 166: 'memory', 167: 'perception', 168: 'willpower' };

/** Oltre questi punti, non assegnati compresi, a un clone Alpha si ferma l'allenamento. */
export const ALPHA_LIMIT = 5_000_000;
export const MAX_LEVEL = 5;

export interface Trained {
  level: number;
  points: number;
}
export type Known = Record<number, Trained>;

/** Voce della coda, con i tempi in millisecondi. Senza date la coda è in pausa. */
export interface Queued {
  skill: number;
  level: number;
  start?: number;
  finish?: number;
  /** Punti all'inizio dell'allenamento e all'inizio e alla fine del livello. */
  from?: number;
  levelStart?: number;
  levelEnd?: number;
}

export interface Step {
  skill: number;
  level: number;
}

export interface TimedStep extends Step {
  points: number;
  /** Millisecondi per questo passo e dall'inizio del piano fino alla sua fine. */
  time: number;
  end: number;
  /** Livello che un clone Alpha non può allenare. */
  omega: boolean;
}

/** Punti totali per avere un livello. */
export const pointsFor = (rank: number, level: number): number => (level <= 0 ? 0 : Math.ceil(250 * rank * 32 ** ((level - 1) / 2)));

/** Punti al minuto. Gli attributi letti da CCP contengono già gli impianti. */
export function pace(data: SkillData, skill: number, attributes: Attributes, alpha: boolean): number {
  const [, primary, secondary] = data.skills[skill];
  const full = attributes[ATTRIBUTE[primary]] + attributes[ATTRIBUTE[secondary]] / 2;
  return alpha ? full / 2 : full;
}

export const levelOf = (known: Known, skill: number): number => known[skill]?.level ?? 0;

/** Punti che mancano per passare a `level` avendo già quello prima. */
export function pointsLeft(data: SkillData, known: Known, { skill, level }: Step): number {
  const rank = data.skills[skill][0];
  return Math.max(0, pointsFor(rank, level) - Math.max(pointsFor(rank, level - 1), known[skill]?.points ?? 0));
}

/** CCP aggiorna i livelli al login: qui si aggiunge ciò che la coda ha finito, e i punti di ciò che sta allenando. */
export function applyQueue(known: Known, queue: Queued[], now: number): Known {
  const result = { ...known };
  for (const q of queue) {
    if (q.finish === undefined || q.start === undefined || q.levelEnd === undefined) continue;
    const before = result[q.skill] ?? { level: 0, points: 0 };
    if (q.finish <= now) {
      if (q.level > before.level) result[q.skill] = { level: q.level, points: Math.max(before.points, q.levelEnd) };
    } else if (q.start <= now) {
      const from = q.from ?? q.levelStart ?? 0;
      const points = from + (q.levelEnd - from) * ((now - q.start) / (q.finish - q.start));
      result[q.skill] = { ...before, points: Math.max(before.points, points) };
    }
  }
  return result;
}

/**
 * Omega o Alpha, che CCP non dice: si capisce dalla velocità della coda o dai livelli che un Alpha non può usare.
 * Undefined se non c'è modo di saperlo.
 */
export function guessAlpha(data: SkillData, queue: Queued[], attributes: Attributes, capped: boolean): boolean | undefined {
  const running = queue.find((q) => q.start !== undefined && q.finish !== undefined && q.finish > q.start && q.levelEnd !== undefined && data.skills[q.skill]);
  if (!running) return capped || undefined;
  const speed = (running.levelEnd! - (running.from ?? running.levelStart ?? 0)) / ((running.finish! - running.start!) / 60_000);
  return speed < pace(data, running.skill, attributes, false) * 0.75;
}

/** Livelli da allenare per arrivare agli obiettivi, uno per passo, con i prerequisiti prima di ciò che li chiede. */
export function stepsFor(data: SkillData, goals: Need[], known: Known): Step[] {
  const steps: Step[] = [];
  const reached = new Map<number, number>();
  const visit = (skill: number, target: number) => {
    const have = reached.get(skill) ?? levelOf(known, skill);
    if (have >= target || !data.skills[skill]) return;
    reached.set(skill, target);
    if (have === 0) for (const [need, level] of data.needs[skill] ?? []) visit(need, level);
    for (let level = have + 1; level <= target; level++) steps.push({ skill, level });
  };
  for (const [skill, level] of goals) visit(skill, Math.min(level, MAX_LEVEL));
  return steps;
}

/** Requisiti diretti di più oggetti insieme, col livello più alto di ogni skill. */
export function needsOf(data: SkillData, types: Iterable<number>): Need[] {
  const needs = new Map<number, number>();
  for (const type of types) for (const [skill, level] of data.needs[type] ?? []) needs.set(skill, Math.max(needs.get(skill) ?? 0, level));
  return [...needs];
}

/** Durata di ogni passo e del piano intero. */
export function timed(data: SkillData, steps: Step[], known: Known, attributes: Attributes, alpha: boolean, limits: Record<number, number>): TimedStep[] {
  let end = 0;
  return steps.map((step) => {
    const points = pointsLeft(data, known, step);
    const time = (points / pace(data, step.skill, attributes, alpha)) * 60_000;
    end += time;
    return { ...step, points, time, end, omega: step.level > (limits[step.skill] ?? 0) };
  });
}

/** Il piano salvato, completato con ciò che manca a questo personaggio e senza ciò che ha già. */
export const arrange = (data: SkillData, plan: Step[], known: Known): Step[] => stepsFor(data, plan.map((s): Need => [s.skill, s.level]), known);

const requires = (data: SkillData, step: Step, earlier: Step): boolean =>
  (step.skill === earlier.skill && step.level > earlier.level)
  || (step.level === 1 && (data.needs[step.skill] ?? []).some(([skill, level]) => skill === earlier.skill && level >= earlier.level));

/** Vero se il passo si può scambiare con quello dopo senza allenare qualcosa prima dei suoi requisiti. */
export const canSwap = (data: SkillData, steps: Step[], index: number): boolean =>
  !!steps[index] && !!steps[index + 1] && !requires(data, steps[index + 1], steps[index]);

export function swap(data: SkillData, steps: Step[], index: number): Step[] {
  if (!canSwap(data, steps, index)) return steps;
  const next = [...steps];
  [next[index], next[index + 1]] = [next[index + 1], next[index]];
  return next;
}

/** Toglie un passo e tutto ciò che senza di lui non si può più allenare. */
export function without(data: SkillData, steps: Step[], index: number): Step[] {
  const gone = [steps[index]];
  return steps.filter((step, i) => {
    if (i < index) return true;
    if (i === index) return false;
    if (gone.some((g) => requires(data, step, g))) {
      gone.push(step);
      return false;
    }
    return true;
  });
}

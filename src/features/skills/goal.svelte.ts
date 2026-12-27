/** Obiettivo aperto nella sezione Skill e piano di allenamento. */
import { go } from '../../app/router.svelte.ts';
import type { Need, SkillData } from '../../lib/data/types.ts';
import { arrange, levelOf, MAX_LEVEL, needsOf, stepsFor, swap, timed, without, type Step, type TimedStep } from '../../lib/domain/skills.ts';
import type { Fit } from '../../lib/fitting/engine.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { settings } from '../../lib/state/settings.svelte.ts';
import { training } from '../../lib/state/training.svelte.ts';
import { editor } from '../fit/editor.svelte.ts';

/** Il fit aperto, un preset, oppure una nave, un modulo o una skill. */
export type Goal = { kind: 'open' } | { kind: 'preset'; id: string } | { kind: 'type'; id: number };

class Target {
  goal = $state.raw<Goal>({ kind: 'open' });
  /** Livello voluto, se l'obiettivo è una skill. */
  level = $state(1);

  pickType(id: number): void {
    this.goal = { kind: 'type', id };
    if (game.skills[id]) this.level = Math.min(MAX_LEVEL, levelOf(training.known, id) + 1);
  }
}

export const target = new Target();

/** Mostra cosa manca per il fit aperto. */
export function trainForFit(): void {
  target.goal = { kind: 'open' };
  go('skills');
}

/** Mostra cosa manca per un oggetto. */
export function trainFor(type: number): void {
  target.pickType(type);
  go('skills');
}

export const fitOf = (goal: Goal): Fit | undefined =>
  (goal.kind === 'open' ? editor.fit : goal.kind === 'preset' ? editor.presets.find((p) => p.id === goal.id)?.fit : undefined);

/** Skill chieste dall'obiettivo, con il livello. La stiva non conta: per portare un oggetto non serve saperlo usare. */
export function needsFor(data: SkillData, goal: Goal, level: number): Need[] {
  const fit = fitOf(goal);
  if (fit) return needsOf(data, [fit.ship.type_id, ...fit.items.filter((i) => i.slot.type !== 'cargo').flatMap((i) => [i.type_id, ...(i.charge ? [i.charge.type_id] : [])])]);
  if (goal.kind !== 'type') return [];
  return game.skills[goal.id] ? [[goal.id, level]] : needsOf(data, [goal.id]);
}

const time = (data: SkillData, steps: Step[]): TimedStep[] => timed(data, steps, training.known, training.attributes, training.alpha, game.alpha);
export const timesFor = (data: SkillData, needs: Need[]): TimedStep[] => time(data, stepsFor(data, needs, training.known));

export const planSteps = (data: SkillData): TimedStep[] => time(data, arrange(data, settings.skillPlan, training.known));

const store = (steps: Step[]) => (settings.skillPlan = steps.map(({ skill, level }) => ({ skill, level })));
/** Aggiunge in fondo ciò che manca; quello che il piano ha già resta dov'è. */
export const addToPlan = (data: SkillData, needs: Need[]): void => void store(arrange(data, [...settings.skillPlan, ...needs.map(([skill, level]) => ({ skill, level }))], training.known));
/** Scambia un passo con il successivo. */
export const swapSteps = (data: SkillData, index: number): void => void store(swap(data, arrange(data, settings.skillPlan, training.known), index));
export const removeStep = (data: SkillData, index: number): void => void store(without(data, arrange(data, settings.skillPlan, training.known), index));
export const clearPlan = (): void => void store([]);

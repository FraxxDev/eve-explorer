/** Skill usate nei conti della Produzione: dal personaggio, o scelte a mano senza login. */
import { ACCOUNTING_SKILL, BROKER_SKILL } from '../../../lib/config.ts';
import { pilot } from '../../../lib/state/pilot.svelte.ts';
import { settings } from '../../../lib/state/settings.svelte.ts';

const SKILLS = {
  industrySkill: 3380, industryAdvanced: 3388, miningReprocessing: 3385, miningEfficiency: 3389,
  accounting: ACCOUNTING_SKILL, broker: BROKER_SKILL,
};
export type SkillKey = keyof typeof SKILLS;

export const levelOf = (key: SkillKey): number => (pilot.skills ? pilot.skills[SKILLS[key]] ?? 0 : settings[key]);

import type { Verdict } from '../../lib/domain/sites.ts';
import { t } from '../../lib/i18n/index.ts';

const names = t.sites.reference;

export const REFERENCE: { name: string; where: string; verdict: Verdict; why: string }[] = [
  { ...names.ruined, verdict: 'go' },
  { ...names.central, verdict: 'go' },
  { ...names.decayed, verdict: 'go' },
  { ...names.crumbling, verdict: 'go' },
  { ...names.detected, verdict: 'care' },
  { ...names.covert, verdict: 'avoid' },
  { ...names.cache, verdict: 'avoid' },
  { ...names.forgotten, verdict: 'avoid' },
];

export const TIPS = t.sites.tips;

export const WORDS = t.sites.words;

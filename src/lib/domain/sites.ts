/** Riconosce i siti exploration dal nome della firma. */
import { t } from '../i18n/index.ts';

export type Verdict = 'go' | 'care' | 'avoid' | 'unknown';

export interface SiteInfo {
  verdict: Verdict;
  title: string;
  kind: string;
  advice: string;
}

interface Rule extends SiteInfo {
  pattern: RegExp;
}

const RULES: Rule[] = [
  { pattern: /covert research|ghost site/i, verdict: 'avoid', title: t.sites.rules.ghost.title, kind: 'Data', advice: t.sites.rules.ghost.advice },
  { pattern: /sleeper cache/i, verdict: 'avoid', title: t.sites.rules.cache.title, kind: 'Data', advice: t.sites.rules.cache.advice },
  { pattern: /\b(forgotten|unsecured)\b/i, verdict: 'avoid', title: t.sites.rules.sleeper.title, kind: 'Wormhole', advice: t.sites.rules.sleeper.advice },
  { pattern: /\bdetected\b.*\b(ruined|central)\b/i, verdict: 'care', title: t.sites.rules.detected.title, kind: 'Relic/Data', advice: t.sites.rules.detected.advice },
  { pattern: /\bruined\b/i, verdict: 'go', title: t.sites.rules.ruined.title, kind: 'Relic', advice: t.sites.rules.ruined.advice },
  { pattern: /\bcentral\b/i, verdict: 'go', title: t.sites.rules.central.title, kind: 'Data', advice: t.sites.rules.central.advice },
  { pattern: /\bdecayed\b/i, verdict: 'go', title: t.sites.rules.decayed.title, kind: 'Relic', advice: t.sites.rules.decayed.advice },
  { pattern: /\bregional\b/i, verdict: 'go', title: t.sites.rules.regional.title, kind: 'Data', advice: t.sites.rules.regional.advice },
  { pattern: /\bcrumbling\b/i, verdict: 'go', title: t.sites.rules.crumbling.title, kind: 'Relic', advice: t.sites.rules.crumbling.advice },
  { pattern: /\blocal\b.*(mainframe|virus|processing|data|network|site|terminal|shattered)/i, verdict: 'go', title: t.sites.rules.local.title, kind: 'Data', advice: t.sites.rules.local.advice },
];

const UNKNOWN: SiteInfo = {
  verdict: 'unknown', title: t.sites.rules.unknown.title, kind: '?',
  advice: t.sites.rules.unknown.advice,
};

export function classifySite(name: string): SiteInfo {
  return RULES.find((r) => r.pattern.test(name)) ?? UNKNOWN;
}

export interface Signature {
  id: string;
  group: string;
  name: string;
  info?: SiteInfo;
}

/** Legge le righe copiate dalla finestra Probe Scanner, o semplici nomi. */
export function parseSignatures(text: string): Signature[] {
  return text.split(/\r?\n/).filter((l) => l.trim()).map((line) => {
    const columns = line.split('\t').map((c) => c.trim());
    if (!/^[A-Z]{3}-\d{3}$/.test(columns[0])) return { id: '', group: '', name: line.trim(), info: classifySite(line) };
    const [id, , group = '', name = ''] = columns;
    return { id, group, name, info: name ? classifySite(name) : undefined };
  });
}

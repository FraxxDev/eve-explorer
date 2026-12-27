/** Riconosce i siti exploration dal nome della firma. */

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
  { pattern: /covert research|ghost site/i, verdict: 'avoid', title: 'Ghost Site', kind: 'Data', advice: 'Timer nascosto: arrivano NPC e dopo 30 secondi esplode tutto. In nullsec il danno è di circa 10.000: distrugge qualsiasi fregata.' },
  { pattern: /sleeper cache/i, verdict: 'avoid', title: 'Sleeper Cache', kind: 'Data', advice: 'Trappole, torrette e hack che esplodono. Da imparare con una guida e una nave adatta.' },
  { pattern: /\b(forgotten|unsecured)\b/i, verdict: 'avoid', title: 'Sito Sleeper', kind: 'Wormhole', advice: 'Difeso da Sleeper, NPC molto forti. Una nave da exploration non sopravvive.' },
  { pattern: /\bdetected\b.*\b(ruined|central)\b/i, verdict: 'care', title: 'Sito "Detected"', kind: 'Relic/Data', advice: 'Nato da un potenziamento di un\'alleanza: di solito sei in casa di qualcuno. Più difficile da scansionare.' },
  { pattern: /\bruined\b/i, verdict: 'go', title: 'Relic site nullsec', kind: 'Relic', advice: 'Nessun NPC. Usa il Relic Analyzer e controlla la local prima di ogni hack.' },
  { pattern: /\bcentral\b/i, verdict: 'go', title: 'Data site nullsec', kind: 'Data', advice: 'Nessun NPC. Usa il Data Analyzer. In media rende meno di un relic.' },
  { pattern: /\bdecayed\b/i, verdict: 'go', title: 'Relic site lowsec', kind: 'Relic', advice: 'Nessun NPC, bottino medio. Attenzione ai gate camp in lowsec.' },
  { pattern: /\bregional\b/i, verdict: 'go', title: 'Data site lowsec', kind: 'Data', advice: 'Nessun NPC, bottino medio.' },
  { pattern: /\bcrumbling\b/i, verdict: 'go', title: 'Relic site highsec', kind: 'Relic', advice: 'Tranquillo ma povero: meno di 1M. Ottimo per fare pratica.' },
  { pattern: /\blocal\b.*(mainframe|virus|processing|data|network|site|terminal|shattered)/i, verdict: 'go', title: 'Data site highsec', kind: 'Data', advice: 'Tranquillo ma povero. Ottimo per fare pratica.' },
];

const UNKNOWN: SiteInfo = {
  verdict: 'unknown', title: 'Sito non riconosciuto', kind: '?',
  advice: 'Non è un relic/data pirata standard: potrebbe contenere NPC. Se non lo conosci, lascialo stare.',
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

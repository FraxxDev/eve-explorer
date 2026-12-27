/** Fazione pirata dei siti exploration per regione (fonte: dotlan, dicembre 2026). */

const BY_FACTION: Record<string, string[]> = {
  "Sansha's Nation": ['Catch', 'Derelik', 'Devoid', 'Domain', 'Esoteria', 'Paragon Soul', 'Providence', 'Stain', 'Tash-Murkon'],
  Serpentis: ['Cloud Ring', 'Essence', 'Everyshore', 'Fade', 'Fountain', 'Outer Ring', 'Placid', 'Sinq Laison', 'Solitude', 'Syndicate', 'Verge Vendor'],
  Guristas: ['Black Rise', 'Branch', 'Deklein', 'Geminate', 'Lonetrek', 'Pure Blind', 'Tenal', 'The Citadel', 'The Forge', 'Tribute', 'Vale of the Silent', 'Venal'],
  'Blood Raiders': ['Aridia', 'Delve', 'Genesis', 'Kador', 'Khanid', 'Kor-Azor', 'Period Basis', 'Querious', 'The Bleak Lands'],
  'Angel Cartel': ['Cache', 'Curse', 'Detorid', 'Feythabolis', 'Great Wildlands', 'Heimatar', 'Immensea', 'Impass', 'Insmother', 'Metropolis', 'Molden Heath', 'Omist', 'Scalding Pass', 'Tenerifis', 'Wicked Creek'],
  'Rogue Drones': ['Cobalt Edge', 'Etherium Reach', 'Malpais', 'Oasa', 'Outer Passage', 'Perrigen Falls', 'The Kalevala Expanse', 'The Spire'],
};

const LOOKUP = new Map(
  Object.entries(BY_FACTION).flatMap(([faction, regions]) => regions.map((r) => [r, faction] as const)),
);

export const pirateOf = (region: string): string => LOOKUP.get(region) ?? '';

/** Valore medio stimato di un relic site nullsec in milioni di ISK (evestarforge.com, 30/09/2026). */
export const RELIC_VALUE: Record<string, number> = {
  "Sansha's Nation": 30.2,
  Serpentis: 23.6,
  Guristas: 17.1,
  'Blood Raiders': 16.1,
  'Angel Cartel': 14.2,
};

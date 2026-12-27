import type { Verdict } from '../../lib/domain/sites.ts';

export const REFERENCE: { name: string; where: string; verdict: Verdict; why: string }[] = [
  { name: 'Ruined + fazione', where: 'Nullsec, wormhole C1-C3', verdict: 'go', why: 'Relic, i più ricchi. Nessun NPC.' },
  { name: 'Central + fazione', where: 'Nullsec, wormhole C1-C3', verdict: 'go', why: 'Data. Nessun NPC.' },
  { name: 'Decayed, Regional', where: 'Lowsec', verdict: 'go', why: 'Bottino medio, nessun NPC.' },
  { name: 'Crumbling, Local', where: 'Highsec', verdict: 'go', why: 'Poveri: ideali per fare pratica.' },
  { name: 'Detected', where: 'Nullsec di alleanze', verdict: 'care', why: 'Sei quasi sempre in casa di qualcuno.' },
  { name: 'Covert Research Facility', where: 'Ovunque', verdict: 'avoid', why: 'Ghost Site: timer nascosto, poi esplode.' },
  { name: 'Sleeper Cache', where: 'Ovunque', verdict: 'avoid', why: 'Trappole e torrette.' },
  { name: 'Forgotten, Unsecured', where: 'Wormhole', verdict: 'avoid', why: 'Difesi da Sleeper.' },
];

export const TIPS = [
  'Prima di iniziare guarda la local: se entra qualcuno che non conosci, allontanati.',
  'Durante l\'hack guarda spesso la local e usa lo scanner direzionale: se arriva qualcuno, warpa subito via.',
  'Lancia le sonde da un safe spot, non dal gate. Come crearlo è spiegato in Guida.',
  'Dopo due hack falliti il contenitore si distrugge. Un Cargo Scanner I nello slot libero ti mostra prima cosa contiene.',
  'Quando la stiva vale più di quanto vuoi rischiare, vai a vendere.',
];

export const WORDS: [string, string][] = [
  ['Local', 'La chat che elenca chi è nel tuo sistema. Nei wormhole non mostra nessuno finché non scrive.'],
  ['Safe spot', 'Un punto salvato da te con Ctrl+B durante un warp, lontano da gate e pianeti. Per raggiungerti lì servono di norma le sonde da combattimento.'],
  ['Scanner direzionale', 'Mostra navi e sonde vicine, fino a 14,3 AU, ma non quelle occultate. Le sonde da combattimento vogliono dire che ti stanno cercando.'],
  ['Gate camp', 'Giocatori appostati a un gate per distruggere chi arriva.'],
  ['Highsec, lowsec, nullsec', 'Sistemi da 0.5 in su, da 0.1 a 0.4, da 0.0 in giù. Solo in highsec la polizia (CONCORD) punisce chi ti attacca.'],
  ['Hub', 'Le stazioni dove si concentra il commercio: Jita, Amarr, Dodixie, Rens e Hek.'],
];

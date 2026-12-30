const failedRegions = (n: number) => `zKillboard non risponde per ${n} regioni: lì il punteggio usa solo i dati dell'ultima ora`;

export const route = {
  readingTraffic: 'Leggo il traffico dell\'ultima ora…',
  checkingRegions: (n: number) => `Controllo le kill delle 24 ore in ${n} regioni…`,
  failedRegions,
  noTours: (hasVisited: boolean) => `Nessun giro con questi limiti: aumenta i salti${hasVisited ? ', togli qualche sistema visitato' : ''} o abbassa la sicurezza minima`,
  planning: 'Pianificazione',
  unreachableAvoid: 'Sistema non raggiungibile con le esclusioni attuali',
  unreachable: 'Sistema non raggiungibile',
  sameStart: (name: string) => `${name} è già la partenza: cambiala per avere una rotta fin qui`,
  checkingRoute: 'Controllo le kill lungo la rotta…',
  offRoute: 'Sei fuori rotta: giro ricalcolato da qui',
  alreadyHome: (name: string) => `Sei già a ${name}`,
  noWayHome: 'Da qui nessun gate porta a casa: serve un wormhole o un filamento',
  checkingHome: (name: string) => `Controllo le kill verso ${name}…`,
  returnHome: (name: string, jumps: number, shortest: number) =>
    `Ritorno a ${name}: ${jumps} salti${shortest < jumps ? `. La strada più breve ne ha ${shortest}, ma è più rischiosa` : ''}`,
  belowLimit: (limit: number, name: string, score: number) =>
    `Nessuna strada resta sopra ${limit}: questa è la più prudente. Il punto peggiore è ${name} (${score}/100): se puoi, aspetta e ricalcola`,
  dangersAhead: (n: number, name: string, score: number) =>
    `La rotta passa da ${n} ${n === 1 ? 'sistema pericoloso' : 'sistemi pericolosi'}. Il peggiore è ${name} (${score}/100)`,
  noHighRoad: (name: string) => `Non si arriva a ${name} restando in highsec`,
  saferFound: 'C\'è una strada più sicura: decidi nella scheda Rotta',
  saferWay: 'Ritorno cambiato: ora c\'è una strada più sicura',
  sentPartial: (name: string, border: string) => `Rotta impostata fino a ${name}${border}. Il resto parte da solo quando ci arrivi, con l'app aperta`,
  border: (band: string) => `, ultimo sistema prima del ${band}`,
  sent: 'Rotta impostata nel gioco',
  sendingRoute: 'Invio della rotta',
  inYourSystem: 'nel tuo sistema',
  jumpsAway: (n: number) => `a ${n} salti da te`,
  destroyed: (ship: string, system: string, where: string) => `${ship} distrutta in ${system}, ${where}`,
  campAhead: (system: string) => `Possibile gate camp più avanti, a ${system}`,
};

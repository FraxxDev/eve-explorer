/** Elementi comuni a tutte le sezioni (lib/ui). */
export const ui = {
  now: 'adesso',
  minutesAgo: (minutes: number) => `${minutes} min fa`,
  hoursAgo: (hours: number, minutes: number) => `${hours} h ${minutes} min fa`,
  explanation: 'Spiegazione',
  systemName: 'Nome del sistema',
  score: 'Sicurezza stimata: 100 è il massimo',
  hidePanel: 'Nascondi la scheda',
  hidePanelNamed: (title: string) => `Nascondi ${title}`,
  panelHidden: 'Scheda nascosta. Per farla tornare: "Schede", nella barra in alto',
  divider: 'Bordo tra le schede',
  dividerHint: 'Trascina per cambiare misura, doppio clic per quella automatica',
};

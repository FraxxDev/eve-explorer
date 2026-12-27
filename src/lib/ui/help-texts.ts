/** Spiegazioni mostrate dai "?" dell'app. Per chiarire una voce basta modificare il testo qui. */
export const HELP = {
  // Esplora
  start: 'Scrivi il nome di un sistema. Cliccando nel campo compaiono i luoghi che hai salvato: vale per ogni ricerca dell\'app.',
  places: 'Dai un nome ai sistemi in cui torni spesso, per esempio "Casa". Li vedi in oro sulla mappa e li scegli al volo come partenza, destinazione o posizione in Vendi.',
  maxJumps: 'Salti dalla partenza alla prima tappa in nullsec. Quelli tra una tappa e l\'altra sono in più.',
  stops: 'Quanti sistemi nullsec scansionare nel giro. Tra una tappa e la successiva ci sono al massimo 3 salti.',
  minScore: 'Scarta le tappe sotto questo punteggio. I sistemi che attraversi per arrivarci possono essere più rischiosi: li vedi nella rotta.',
  wormholes: 'Thera e Turnur sono collegati a tutta la mappa da passaggi temporanei, segnalati dai volontari di EVE-Scout. Accorciano molto il viaggio, ma devi trovarli con le sonde e possono chiudersi mentre sei via.',
  returnTrip: 'Aggiunge la strada più sicura per tornare alla partenza e la conta nel confronto tra i giri. Usa solo i gate, perché un wormhole può chiudersi mentre esplori.',
  home: 'Calcola la strada più sicura verso casa, usando solo i gate. Con "Tienilo pronto" l\'app segue la tua posizione: se finisci fuori rotta, per esempio con un filamento, prepara subito il ritorno; se sei ancora vicino al giro, lo riprende. Cambia strada da sola se ne trova una molto più sicura. Per mandarla ogni volta nel gioco attiva anche "Invia da sola quando cambia", sotto la rotta.',
  tours: 'Il numero è la sicurezza media delle tappe. La fazione decide che bottino trovi. Il triangolo rosso avvisa che lungo il viaggio attraversi almeno un sistema sotto 50.',
  score: 'Si parte da 100 e si tolgono punti per ogni segnale di pericolo elencato sotto, comprese le kill fino a 3 salti di distanza: chi caccia si sposta. Da 75 in su è tranquillo, da 50 a 74 serve attenzione, sotto 50 è pericoloso. È una stima: in nullsec guarda sempre la local.',
  relic: 'Valore medio di un sito relic di questa fazione in nullsec, in milioni di ISK. Il singolo sito può valere molto di più o quasi niente.',
  camp: 'Gate camp: giocatori appostati a un gate per distruggere chi arriva. Lo sospettiamo quando almeno due navi muoiono allo stesso gate in due ore.',
  activity: 'Dati CCP, aggiornati una volta all\'ora. Salti: navi passate. Capsule: piloti uccisi anche dopo aver perso la nave. Molti NPC uccisi vuol dire che qualcuno vive lì.',
  pilots: 'CCP non pubblica questo dato, ma nel gioco si vede: apri la mappa stellare, scegli il colore "Average Pilots in Space (last 30min)", passa sul sistema e copia qui il numero. Il punteggio si aggiorna.',
  perch: 'Servono al ritorno, quando hai la stiva piena: l\'ultimo gate spesso è troppo lontano da tutto per controllarlo. CCP non mostra i tuoi segnalibri alle app: per questo metti tu la spunta, che resta salvata per i prossimi giri.',
  bubbles: 'Prima di andare a un gate in nullsec si controlla con lo scanner direzionale che non ci siano navi o bolle. Lo scanner arriva a 14,3 AU: oltre, non vedere niente non vuol dire libero. L\'app conosce le distanze, non se una bolla c\'è adesso.',
  autoSend: 'Ogni volta che scegli un giro, aggiungi una tappa o ricalcoli, la nuova rotta arriva subito nel gioco e sostituisce quella impostata lì. I salti li fai sempre tu.',
  interior: 'Il sistema visto dall\'alto, con la stella al centro: rombi per i gate, quadrati per le stazioni, cerchi per i pianeti. Le distanze sul disegno sono compresse, quelle in AU sono vere. Il rosso segna dove sono morte navi nelle 24 ore. In evidenza ciò che lo scanner direzionale vede dal punto scelto (14,3 AU). Se hai fatto il login, la mappa ti segue quando salti; CCP non comunica però il punto esatto in cui sei. In nullsec il tratteggio è la strada consigliata verso il gate.',
  route: 'I numeri arancioni sono le tappe da esplorare. Il percorso preferisce allungare pur di aggirare i sistemi pericolosi. Accanto trovi la casella per i piloti visti in gioco, la spunta "già esplorato" e la sicurezza. Senza login, passa su un sistema e premi la bandierina per dire "sono qui".',
  traffic: 'Salti e navi perse arrivano da CCP una volta all\'ora. Le kill in diretta arrivano invece da zKillboard, appena vengono registrate.',

  // Fit
  slots: 'I quattro numeri sono gli slot della nave: alti, medi, bassi e rig. Per esplorare contano i medi: ci vanno gli analyzer e il microwarpdrive.',
  skills: 'Le statistiche dipendono dalle skill del pilota. "Alpha al massimo" sono tutte quelle di un account gratuito, "Tutto a 5" il massimo possibile. "Le mie skill" compare dopo il login.',
  resources: 'I moduli consumano CPU e Power Grid, i rig consumano calibrazione. A sinistra della barra quanto usi, a destra quanto hai. Se un numero è rosso, il fit non si può montare.',
  speed: 'Con i moduli accesi, microwarpdrive compreso.',
  align: 'Tempo per girarsi ed entrare in warp. Più è basso, meno tempo hanno per bloccarti.',
  ehp: 'Danno che la nave regge prima di esplodere, contando scudo, armatura, struttura e resistenze.',
  signature: 'Quanto è grande la nave per i sensori. Più è bassa, più tempo serve per agganciarti. Il microwarpdrive acceso la aumenta molto.',
  capacitor: 'Energia per i moduli. Il tempo vale tenendo tutto acceso insieme: di solito il microwarpdrive si usa a tratti, quindi un valore basso non è un problema.',
  probes: 'Più è alta, più è facile trovare i siti con le sonde.',
  hacking: 'Il tuo virus nel minigioco. Coerenza: la sua vita. Forza: il danno di ogni colpo. Più sono alte, più è facile aprire i contenitori.',
  active: 'Decide se il modulo conta come acceso nelle statistiche. Nel gioco lo accendi tu.',
  hold: 'Oggetti che porti con te. Le sonde qui sono di scorta: quelle nel lanciatore sono già contate a parte.',
  cost: 'Somma dei prezzi di vendita più bassi in ogni hub, letti ora dal mercato. L\'asterisco segnala che lì manca qualcosa. "Multibuy" copia la lista: nel gioco incollala in Multibuy, nel mercato.',

  // Vendi
  accounting: 'Skill che riduce la tassa sulle vendite dell\'11% per livello. Con il login viene letta da sola.',
  lowsec: 'Aggiunge altri compratori, ma lungo la strada e fuori dalla stazione possono attaccarti.',
  selling: 'Guadagno vendendo subito a chi sta già comprando. "Da tenere": oggetti che lì nessuno compra, o solo a meno di metà del prezzo normale. Il numero colorato è il sistema più rischioso del viaggio. "Consigliato" bilancia guadagno, strada e rischio.',

  // Mercato
  hubs: '"Compri a" è l\'offerta più bassa di chi vende nella stazione principale. "Vendi a" è quanto ti paga subito chi compra. Tra i due c\'è sempre una differenza: se è grande, conviene mettere un ordine invece di vendere subito.',
  watch: 'Premi la stella su un oggetto per tenerlo qui. Vedi il prezzo più basso nell\'hub scelto e quanto è cambiata la media dell\'ultima settimana rispetto a quella prima. Si aggiorna ogni 5 minuti.',
  history: 'Linea: prezzo medio di ogni giorno in tutta la regione. Fascia chiara: dal più basso al più alto pagato quel giorno. CCP pubblica i dati una volta al giorno.',
  book: 'Ordini aperti nella stazione dell\'hub, raggruppati per prezzo. Quelli d\'acquisto comprendono chi compra da lontano ma accetta la consegna lì.',

  // Siti
  siteKinds: 'I siti Relic si aprono con il Relic Analyzer, i Data con il Data Analyzer. Il nome completo si vede solo quando la scansione arriva abbastanza in alto.',
} as const;

export type HelpKey = keyof typeof HELP;

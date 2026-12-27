/** Spiegazioni mostrate dai "?" dell'app. */
export const help = {
  // Tutte le pagine
  panels: 'Trascina una scheda dal titolo: le barre azzurre sono gli slot in cui inserirla, altrove resta libera e si aggancia ai bordi vicini. Per cambiare misura trascina lo spazio tra due schede, o i bordi di una libera; un doppio clic tra due schede rimette la misura automatica. Il trattino in alto a destra la nasconde, da qui la riaccendi. Ogni pagina ricorda la sua disposizione.',
  // Esplora
  start: 'Scrivi il nome di un sistema. Cliccando nel campo compaiono i luoghi che hai salvato: vale per ogni ricerca dell\'app.',
  places: 'Dai un nome ai sistemi in cui torni spesso, per esempio "Casa". Li vedi in oro sulla mappa e li scegli al volo come partenza, destinazione o posizione in Vendi.',
  maxJumps: 'Salti dalla partenza alla prima tappa in nullsec. Quelli tra una tappa e l\'altra sono in più.',
  stops: 'Quanti sistemi nullsec scansionare nel giro. Tra una tappa e la successiva ci sono al massimo 3 salti.',
  minScore: 'Scarta le tappe sotto questo punteggio. I sistemi che attraversi per arrivarci possono essere più rischiosi: li vedi nella rotta.',
  wormholes: 'Thera e Turnur sono collegati a tutta la mappa da passaggi temporanei, segnalati dai volontari di EVE-Scout. Accorciano molto il viaggio, ma devi trovarli con le sonde e possono chiudersi mentre sei via.',
  returnTrip: 'Aggiunge la strada più sicura per tornare alla partenza e la conta nel confronto tra i giri. Usa solo i gate, perché un wormhole può chiudersi mentre esplori.',
  visits: 'Serve a non ricevere sempre lo stesso giro. "Li segna l\'app" vuol dire che una tappa si ricorda quando ci arrivi, o quando premi la spunta nella rotta; ogni sistema nullsec si può segnare anche dalla sua scheda. I sistemi segnati si possono ancora attraversare, ma non sono tappe. La durata è una scelta tua: un sito svuotato ricompare di solito altrove, e nessuno sa dire quando in quel sistema ne nascerà un altro.',
  home: 'Calcola la strada più sicura verso casa, usando solo i gate. Con "Tienilo pronto" l\'app segue la tua posizione: se finisci fuori rotta, per esempio con un filamento, prepara subito il ritorno; se sei ancora vicino al giro, lo riprende. Cambia strada da sola se ne trova una molto più sicura. Per mandarla ogni volta nel gioco attiva anche "Invia da sola quando cambia", sotto la rotta.',
  tours: 'Il numero è la sicurezza media delle tappe. La fazione decide che bottino trovi. Il triangolo rosso avvisa che lungo il viaggio attraversi almeno un sistema sotto 50.',
  score: 'Si parte da 100 e si tolgono punti per ogni segnale di pericolo elencato sotto, comprese le kill fino a 3 salti di distanza: chi caccia si sposta. Tra gli NPC contano solo le incursioni Sansha. Se dei pirati NPC hanno appena ucciso qualcuno a un gate trovi un avviso, ma non toglie punti: di solito muore chi vola distratto, in navetta o in capsula. Da 75 in su è tranquillo, da 50 a 74 serve attenzione, sotto 50 è pericoloso. È una stima: in nullsec guarda sempre la local.',
  relic: 'Valore medio di un sito relic di questa fazione in nullsec, in milioni di ISK. Il singolo sito può valere molto di più o quasi niente.',
  camp: 'Gate camp: giocatori appostati a un gate per distruggere chi arriva. Lo sospettiamo quando almeno due navi muoiono allo stesso gate in due ore.',
  activity: 'Dati CCP, aggiornati una volta all\'ora. Salti: navi passate. Capsule: piloti uccisi anche dopo aver perso la nave. Molti NPC uccisi vuol dire che qualcuno vive lì.',
  pilots: 'CCP non pubblica questo dato, ma nel gioco si vede: apri la mappa stellare, scegli il colore "Average Pilots in Space (last 30min)", passa sul sistema e copia qui il numero. Il punteggio si aggiorna.',
  perch: 'Servono al ritorno, quando hai la stiva piena: l\'ultimo gate spesso è troppo lontano da tutto per controllarlo. CCP non mostra i tuoi segnalibri alle app: per questo metti tu la spunta, che resta salvata per i prossimi giri.',
  bubbles: 'Prima di andare a un gate in nullsec si controlla con lo scanner direzionale che non ci siano navi o bolle. Lo scanner arriva a 14,3 AU: oltre, non vedere niente non vuol dire libero. L\'app conosce le distanze, non se una bolla c\'è adesso.',
  autoSend: 'Ogni volta che scegli un giro, aggiungi una tappa o ricalcoli, la nuova rotta arriva subito nel gioco e cancella quella impostata lì, anche se l\'avevi messa a mano. La conferma viene chiesta solo quando attivi questa opzione. I salti li fai sempre tu.',
  autopilot: 'Decide dove il gioco riceve una destinazione sola, così l\'autopilota non si ferma a ogni salto. "Solo in highsec" finisce all\'ultimo sistema highsec, "fino al nullsec" all\'ultimo lowsec: da lì ogni sistema è un waypoint e guidi tu. Al ritorno vale lo stesso, al contrario. L\'autopilota va riacceso a mano a ogni tratto. La strada la sceglie EVE: tieni "Prefer Safer" nelle sue impostazioni. Se passa da altri sistemi, l\'app si adatta. I sistemi che hai scelto di evitare possono aggiungere una fermata. Con un carico di valore guida a mano: l\'autopilota ti lascia lontano dai gate. Se cambi questa scelta, vale dal prossimo invio.',
  interior: 'Il sistema visto dall\'alto, con la stella al centro: rombi per i gate, quadrati per le stazioni, cerchi per i pianeti. Le distanze sul disegno sono compresse, quelle in AU sono vere. Il rosso segna dove sono morte navi nelle 24 ore. In evidenza ciò che lo scanner direzionale vede dal punto scelto (14,3 AU). Se hai fatto il login, la mappa ti segue quando salti; CCP non comunica però il punto esatto in cui sei. In nullsec il tratteggio è la strada consigliata verso il gate.',
  route: 'I numeri arancioni sono le tappe da esplorare. In highsec va quasi per la via più corta, perché lì si muore di rado; da lowsec in poi preferisce allungare pur di aggirare i sistemi pericolosi. Il gioco non accetta due volte lo stesso sistema: un giro con ritorno viene inviato a tratti, e il successivo parte quando arrivi in fondo al primo. Accanto trovi la casella per i piloti visti in gioco, la spunta "già esplorato" e la sicurezza. Senza login, passa su un sistema e premi la bandierina per dire "sono qui".',
  owner: 'Alleanza di giocatori che controlla il sistema. Chi non ne fa parte di solito viene attaccato a vista, e gli abitanti si avvisano tra loro. Senza questa scritta il nullsec è controllato da NPC: può entrarci chiunque.',
  kills: 'Navi di giocatori distrutte da altri giocatori, prese da zKillboard. Compaiono solo le kill segnalate al sito, quindi ce ne possono essere altre. Cliccane una per vedere chi c\'era e con quali navi.',
  traffic: 'Salti e navi perse arrivano da CCP una volta all\'ora. Le kill in diretta arrivano invece da zKillboard, appena vengono registrate. "Diretta spenta" vuol dire che zKillboard non risponde o ci ha chiesto una pausa: l\'app riprova da sola, e i punteggi usano intanto le kill delle ultime 24 ore, aggiornate ogni ora.',

  // Fit
  presets: 'I preset sono copie salvate su questo PC: cambiano solo se li modifichi e premi Salva, o se rileggi quelli del gioco. "Dal gioco" prende i fit salvati nella finestra Fitting del personaggio, anche molto vecchi: non sono la nave che stai usando adesso, e potresti non averla più. La data dice quando sono stati salvati o letti qui, non quando li hai creati nel gioco.',
  pasteFit: 'Dal gioco: nella finestra Fitting (Alt+F) apri il browser con l\'icona della chiave inglese, poi premi la freccia verso l\'alto in basso a sinistra e scegli "Copy to Clipboard". Va bene anche il testo di un sito, se offre la copia in formato EFT: comincia con [Nave, Nome]. Poi premi "Incolla un fit", incolla con Ctrl+V e apri.',
  copyFit: 'Copia il fit come testo. Per portarlo nel gioco: nella finestra Fitting (Alt+F) apri il browser con l\'icona della chiave inglese, poi premi la freccia verso l\'alto in basso a sinistra. "Import from Clipboard" lo salva tra i tuoi fit, "Simulate from Clipboard" lo apre in simulazione. La posizione dei pulsanti può cambiare con gli aggiornamenti del gioco.',
  sendFit: 'Salva il fit direttamente sul tuo personaggio, senza copiare e incollare. Nel gioco lo trovi nella finestra Fitting (Alt+F): icona della chiave inglese, poi "Browse", accanto alla freccia in basso a sinistra. Non compra né monta niente.',
  slots: 'I quattro numeri sono gli slot della nave: alti, medi, bassi e rig. Per esplorare contano i medi: ci vanno gli analyzer e il microwarpdrive.',
  skills: 'Le statistiche dipendono dalle skill del pilota. "Alpha al massimo" sono tutte quelle di un account gratuito, "Tutto a 5" il massimo possibile. "Le mie skill" compare dopo il login.',
  resources: 'I moduli consumano CPU e Power Grid, i rig consumano calibrazione. A sinistra della barra quanto usi, a destra quanto hai. Se un numero è rosso, il fit non si può montare.',
  speed: 'Con i moduli accesi, microwarpdrive compreso.',
  warp: 'Quanto è veloce il viaggio dentro un sistema. Non cambia il numero di salti, ma nei sistemi grandi si sente. 1 AU è la distanza tra la Terra e il Sole.',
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
  cargo: 'Per la stiva: nel gioco aprila, clicca dentro, Ctrl+A e Ctrl+C. Va bene anche un hangar o un container, anche con centinaia di oggetti: ci mette circa mezzo minuto. Usa la vista a elenco o a dettagli: con le icone la copia può non funzionare. "Leggi dalla nave" usa invece i dati di CCP, che possono essere vecchi fino a un\'ora: se hai appena raccolto qualcosa, incolla.',
  accounting: 'Skill che riduce la tassa sulle vendite dell\'11% per livello: dal 7,5% senza skill al 3,4% circa a livello 5. Con il login viene letta da sola. Questa tassa si paga sempre, sia vendendo subito sia con un tuo ordine.',
  lowsec: 'Aggiunge altri compratori, ma lungo la strada e fuori dalla stazione possono attaccarti.',
  selling: '"Vendi subito" va a chi sta già comprando, un prezzo alla volta partendo dal più alto. Il gioco vende tutto al prezzo che scrivi tu: se lo abbassi per vendere più pezzi in un colpo, anche chi offriva di più paga il prezzo basso. Quindi nel gioco vendi prima i pezzi della prima riga al loro prezzo, poi passa alla successiva. "Tuo ordine" vuol dire metterli in vendita e aspettare un compratore. Quello che nessuno compra, o solo a meno di metà del prezzo normale, è da tenere. "Consigliato" bilancia guadagno, salti (500 mila ISK l\'uno) e rischio; in highsec il rischio non conta.',
  saleWait: 'A zero conta solo chi compra adesso: soldi certi. Più aspetti, più pezzi puoi mettere in vendita con un tuo ordine, a un prezzo di solito più alto. È una stima: usa gli scambi degli ultimi 14 giorni in tutta la regione e suppone che tu riesca a prenderne il 20%. Se qualcuno mette un prezzo più basso del tuo aspetterai di più, e cambiare prezzo costa un\'altra commissione. Gli ordini si stimano solo negli hub e per i 12 oggetti di maggior valore.',
  saleStops: 'Con un carico grande la richiesta migliore di un mercato può finire: conviene vendere il resto altrove invece che scendere di prezzo. Il giro diviso compare in cima, con le tappe in ordine, solo se il guadagno in più vale i salti in più, contati 500 mila ISK l\'uno: circa 30 milioni per ogni ora di viaggio.',
  broker: 'Commissione che paghi per mettere un tuo ordine: 3% senza skill, 0,3 punti in meno per livello, minimo 100 ISK. Vale nelle stazioni NPC e cala ancora se hai buone standing con chi le possiede, che qui non si contano. Se ritiri l\'ordine non ti torna indietro. Con il login la skill viene letta da sola.',
  precious: 'In highsec la polizia (CONCORD) distrugge chi ti attacca, ma dopo: se il carico vale più delle navi perse, per qualcuno conviene lo stesso. La soglia di 100 milioni è indicativa: conta anche quanto è resistente la nave. Non usare il pilota automatico, che ti lascia fermo lontano dai gate.',

  // Mercato
  catalogue: 'Tutto ciò che si vende nel gioco, nelle stesse categorie del mercato di EVE. Puoi cercare più parole insieme, anche in un ordine diverso. Il prezzo accanto al nome è la media di tutta New Eden calcolata da CCP: serve per orientarsi, quello vero di ogni hub lo vedi aprendo l\'oggetto. Un trattino vuol dire che CCP non ha una media. Il filtro per livello esclude ciò che non ne ha uno, come molti SKIN e progetti. La stella segna gli oggetti che stai osservando.',
  hubs: '"Compri a" è l\'offerta più bassa di chi vende nella stazione principale. "Vendi a" è quanto offre il compratore migliore, ma solo per i pezzi che vuole lui: gli altri offrono meno. "Richiesti" somma i pezzi di tutti i compratori, anche a prezzi molto più bassi. Tra "Compri a" e "Vendi a" c\'è sempre una differenza: se è grande, può convenire mettere un ordine invece di vendere subito.',
  watch: 'Premi la stella su un oggetto per tenerlo qui. Vedi il prezzo più basso nell\'hub scelto e quanto è cambiata la media dell\'ultima settimana rispetto a quella prima. Si aggiorna ogni 5 minuti.',
  history: 'Linea: prezzo medio di ogni giorno in tutta la regione. Fascia chiara: dal più basso al più alto pagato quel giorno. CCP pubblica i dati una volta al giorno.',
  book: 'Ordini aperti nella stazione dell\'hub, raggruppati per prezzo. Quelli d\'acquisto comprendono chi compra da lontano ma accetta la consegna lì. Alcuni compratori chiedono una quantità minima, che qui non si vede. I dati di CCP possono avere fino a 5 minuti.',

  volume: 'Spazio che occupa un pezzo. Moltiplicalo per la quantità e confrontalo con la stiva della nave. Le navi qui hanno il volume montato: imballate ne occupano molto meno.',

  // Profilo
  character: 'Posizione ogni 10 secondi, nave, ISK e skill ogni 5 minuti; CCP può tenere alcuni dati più vecchi. "Scollega" cancella l\'accesso da questo PC. Per togliere anche il permesso dato all\'app, revocalo dal tuo account sul sito di EVE.',
  gameData: 'Mappa, navi e moduli vengono dai file pubblici di CCP e cambiano solo con le patch del gioco. Non c\'entrano con prezzi, kill e traffico, che si aggiornano da soli. Se dopo una patch manca una nave o una statistica non torna, aggiorna qui.',

  // Siti
  siteKinds: 'I siti Relic si aprono con il Relic Analyzer, i Data con il Data Analyzer. Il nome completo si vede solo quando la scansione arriva abbastanza in alto.',
};


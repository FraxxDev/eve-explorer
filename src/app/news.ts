/**
 * Novità mostrate una volta sola dopo un aggiornamento. A ogni pubblicazione che cambia qualcosa per chi usa
 * l'app aggiungi una voce in cima, con `id` più alto: senza, la scheda non si apre.
 */
import type { Language } from '../lib/i18n/index.ts';

/**
 * Comandi nuovi, segnati con un triangolo giallo (NewMark.svelte) finché l'utente non ci passa sopra col mouse.
 * Quando una novità è vecchia si toglie da qui, insieme al suo `<NewMark />`.
 */
export const MARKS = ['trip', 'legend', 'cart', 'fitCart', 'cargoRoads', 'overlay'] as const;
export type Mark = (typeof MARKS)[number];

export interface News {
  id: number;
  /** AAAA-MM-GG. */
  date: string;
  items: Record<Language, { title: string; text: string }[]>;
}

export const NEWS: News[] = [
  {
    id: 11,
    date: '2026-12-30',
    items: {
      it: [
        { title: 'Battaglie riconosciute', text: 'Quando in un sistema muoiono decine di navi di fila l\'app lo chiama battaglia di flotta o scontro, e nella scheda del sistema vedi quando, quante navi e ISK, a quale gate, chi ha perso di più e il collegamento al resoconto su zKillboard. Una battaglia finita non fa più sembrare pericolosissimi il sistema e i vicini per un giorno intero: misurato su 16 giorni di kill, pesa come poche kill sparse.' },
        { title: 'Battaglie vicino alla rotta', text: 'Una battaglia in corso sulla rotta o a 2 salti compare nella scheda della rotta e nell\'overlay sopra al gioco.' },
        { title: 'Allarmi', text: 'Kill sulla rotta, camp nei prossimi salti, battaglie vicine e sistemi pericolosi hanno ognuno un suono suo, più forte degli altri, che si sente anche con l\'app dietro al gioco.' },
        { title: 'Versione beta', text: 'L\'app è ancora in prova: lo ricorda un avviso a ogni apertura e la scritta in basso a destra.' },
        { title: 'Smartbomb, dictor e HIC sui gate', text: 'Dalle kill delle ultime due ore l\'app riconosce con cosa sono state catturate le vittime. Un gate dove si usano le smartbomb conta come un camp: prendono anche capsule e navi che vanno in warp subito. Dictor e HIC dicono che lì ci sono bolle: li vedi accanto al gate, nell\'interno del sistema e nel controllo del gate da prendere.' },
        { title: 'Mappa delle alleanze', text: 'In "Colora la mappa per" c\'è "Alleanze (nullsec)": ogni sistema ha il colore di chi lo controlla, e la legenda elenca le alleanze più grandi. Passando sopra un sistema vedi di chi è il territorio.' },
        { title: 'Split e prezzo tra giocatori', text: 'Nel Mercato ogni hub mostra lo split, la media tra chi compra e chi vende, con il divario tra i due prezzi; il calcolatore lo conta sui pezzi che hai. In Vendi la riga "Tra giocatori" dà il valore del bottino subito, a split e in vendita, una percentuale per i buyback e un riepilogo da copiare.' },
        { title: 'Leggi lo scanner direzionale', text: 'In Siti incolli i risultati del D-Scan e vedi le navi per classe, vicine o lontane, con in cima bolle, dictor, HIC, capital e navi che si occultano. Il testo resta sul tuo computer.' },
        { title: 'Sistemi wormhole', text: 'In Siti scrivi il nome di un sistema J, o fai il login e trovati in un wormhole: vedi la classe, quanto sono forti gli Sleeper e l\'effetto della stella con le percentuali vere. I siti Forgotten e Unsecured incollati dal Probe Scanner dicono quanto sono pericolosi in quella classe.' },
        { title: 'Siti utili', text: 'La Guida ha un elenco di strumenti della community, ognuno con una riga di spiegazione, e il promemoria di non dare mai la password di EVE a un sito esterno.' },
      ],
      en: [
        { title: 'Battles recognised', text: 'When dozens of ships die in a row in one system the app calls it a fleet battle or a fight, and the system card shows when, how many ships and ISK, at which gate, who lost the most and the link to the full report on zKillboard. A finished battle no longer makes the system and its neighbours look deadly for a whole day: measured over 16 days of kills, it weighs like a few scattered kills.' },
        { title: 'Battles near your route', text: 'A battle under way on your route or within 2 jumps shows in the route card and in the overlay on top of the game.' },
        { title: 'Alarms', text: 'Kills on your route, camps in the next jumps, nearby battles and dangerous systems each have their own sound, louder than the rest, that you hear even with the app behind the game.' },
        { title: 'Beta version', text: 'The app is still being tested: a notice at every start and the label in the bottom right remind you.' },
        { title: 'Smartbombs, dictors and HICs at gates', text: 'From the kills of the last two hours the app recognises what the victims were caught with. A gate where smartbombs are used counts as a camp: they also catch pods and ships that warp off instantly. Dictors and HICs mean bubbles: you see them next to the gate, inside the system and in the check of the gate you take.' },
        { title: 'Alliance map', text: '"Colour the map by" now has "Alliances (nullsec)": each system takes the colour of its owner, and the legend lists the largest alliances. Hover over a system to see whose territory it is.' },
        { title: 'Split and price between players', text: 'In the Market each hub shows the split, the midpoint between buyers and sellers, with the gap between the two prices; the calculator works it out for the pieces you have. In Sell the "Between players" row gives the value of your loot sold now, at split and listed, a percentage for buybacks and a summary to copy.' },
        { title: 'Read the directional scanner', text: 'In Sites you paste the D-Scan results and see the ships by class, near or far, with bubbles, dictors, HICs, capitals and cloaking ships on top. The text stays on your computer.' },
        { title: 'Wormhole systems', text: 'In Sites type the name of a J system, or log in while you are in a wormhole: you see its class, how strong the Sleepers are and the star effect with the real percentages. Forgotten and Unsecured sites pasted from the Probe Scanner tell how dangerous they are in that class.' },
        { title: 'Useful sites', text: 'The Guide has a list of community tools, each with one line of explanation, and the reminder never to give your EVE password to an outside site.' },
      ],
    },
  },
  {
    id: 10,
    date: '2026-12-28',
    items: {
      it: [
        { title: 'Overlay sopra al gioco', text: 'Il nuovo pulsante in alto apre una finestrella che resta sopra a EVE. Mostra il sistema in cui sei e il prossimo, con kill, capsule, salti e NPC dell\'ultima ora, la rotta come una fila di quadratini colorati, i salti rimasti, le kill appena avvenute sulla strada e i verdetti sui siti che incolli dal Probe Scanner. Con l\'icona delle schede scegli i blocchi, il loro ordine e fino a tre pagine affiancate. Passa col mouse su un numero per sapere cosa vuol dire. Funziona con Chrome, Edge, Brave, Opera e Firefox dalla 151, con EVE in finestra. Su Linux con Hyprland serve un comando nella sua configurazione: l\'overlay te lo propone da copiare.' },
      ],
      en: [
        { title: 'Overlay over the game', text: 'The new button at the top opens a small window that stays above EVE. It shows the system you are in and the next one, with kills, pods, jumps and NPCs of the last hour, the route as a row of coloured squares, the jumps left, kills that just happened on the way and verdicts on the sites you paste from the Probe Scanner. With the panels icon you choose the blocks, their order and up to three pages side by side. Hover over a number to see what it means. It works with Chrome, Edge, Brave, Opera and Firefox from 151, with EVE in a window. On Linux with Hyprland it needs a hook in its config: the overlay offers it for you to copy.' },
      ],
    },
  },
  {
    id: 9,
    date: '2026-12-28',
    items: {
      it: [
        { title: 'Nel gioco la stessa rotta dell\'app', text: 'Con l\'autopilota di EVE su "Prefer Shorter" il gioco poteva tagliare dal lowsec. Ora l\'app manda i waypoint che servono a tenerlo sulla strada scelta. Se hai già una rotta nel gioco, inviala di nuovo.' },
        { title: 'La stessa scelta di strada ovunque', text: '"Più sicura", "Più rapida" o la nuova "Solo highsec", con la sicurezza minima accanto. Una scelta vale per i viaggi a stiva vuota e sta in Viaggio; l\'altra per quelli con merce o bottino, e la trovi in Ritorno a casa, Vendi, Compra vicino e carrello.' },
        { title: 'Ritorno a casa più prudente', text: 'Quando torni a casa di solito hai nella stiva ciò che hai raccolto. Per questo la strada del ritorno ora fa più salti pur di aggirare i sistemi pericolosi, e l\'app avvisa se non può evitarli. Vale sempre, anche a stiva vuota. I giri sempre diversi non cambiano più la strada del ritorno.' },
        { title: 'Una strada più sicura mentre viaggi', text: 'Se all\'andata un sistema diventa pericoloso e c\'è un\'alternativa, la scheda Rotta te la propone con i salti in più: decidi tu con un clic. Al ritorno, con "Tienilo pronto", la rotta cambia da sola come prima.' },
        { title: 'Salti veri e controlli completi', text: 'Compra vicino e carrello contano i salti della strada che farai davvero. Vendi controlla le kill di tutte le strade prima di confrontare i mercati.' },
      ],
      en: [
        { title: 'The same route in game and app', text: 'With the EVE autopilot on "Prefer Shorter" the game could cut through lowsec. The app now sends the waypoints needed to keep it on the chosen path. If you already have a route in the game, send it again.' },
        { title: 'The same path choice everywhere', text: '"Safer", "Faster" or the new "Highsec only", with the minimum safety next to them. One choice is for trips with an empty hold and sits in Trip; the other is for trips with goods or loot, and you find it in Return home, Sell, Buy nearby and the cart.' },
        { title: 'A more careful way home', text: 'On the way home your hold usually carries what you collected. So the way back now takes more jumps to get around dangerous systems, and the app warns you when it cannot avoid them. This always applies, even with an empty hold. Always-different tours no longer change the way back.' },
        { title: 'A safer path while you travel', text: 'If a system turns dangerous on the way out and there is an alternative, the Route panel suggests it with the extra jumps: you decide with one click. On the way back, with "Keep it ready", the route changes by itself as before.' },
        { title: 'Real jumps and full checks', text: 'Buy nearby and the cart count the jumps of the path you will really take. Sell checks the kills on every path before comparing markets.' },
      ],
    },
  },
  {
    id: 8,
    date: '2026-12-28',
    items: {
      it: [
        { title: 'Esplora più ordinata', text: 'La scheda Viaggio raccoglie partenza, destinazione e strada più sicura o più rapida, valide per ogni viaggio. I giri in nullsec hanno una scheda loro, che puoi chiudere.' },
        { title: 'Dal Fit al carrello', text: 'Nella scheda Costo del Fit un clic mette nel carrello nave, moduli, rig, droni, cariche e stiva.' },
        { title: 'Il carrello conta anche la strada', text: 'Una fermata in più compare solo se il risparmio vale i salti. Scegli tu quanto, e vedi i salti di ogni piano accanto al prezzo.' },
      ],
      en: [
        { title: 'A tidier Explore', text: 'The Trip panel holds start, destination and safer or faster path, valid for every journey. Nullsec tours have a panel of their own, which you can fold.' },
        { title: 'From Fit to cart', text: 'In the Cost panel of Fit, one click puts ship, modules, rigs, drones, charges and cargo in the cart.' },
        { title: 'The cart counts the travel too', text: 'One more stop appears only if the savings are worth the jumps. You choose how much, and see the jumps of each plan next to the price.' },
      ],
    },
  },
  {
    id: 7,
    date: '2026-12-28',
    items: {
      it: [{ title: 'Carrello della spesa', text: 'Nel Mercato metti insieme tutto ciò che ti serve, anche incollando un elenco: l\'app trova dove comprarlo in una, due o tre fermate, prepara la rotta e copia la lista per Multibuy.' }],
      en: [{ title: 'Shopping cart', text: 'In the Market, collect everything you need, or paste a list: the app finds where to buy it in one, two or three stops, prepares the route and copies the list for Multibuy.' }],
    },
  },
  {
    id: 6,
    date: '2026-12-28',
    items: {
      it: [
        { title: 'Strada più sicura o più rapida', text: 'Scegli tu nella scheda Viaggio di Esplora: giri proposti e rotta attiva si ricalcolano subito.' },
        { title: '"Rotta qui" parte da dove dici tu', text: 'Usa sempre la Partenza che hai impostato, anche se c\'è già un\'altra rotta.' },
        { title: 'Scheda del sistema sempre in vista', text: 'Quando clicchi un sistema sulla mappa, la sua scheda passa davanti a quella della rotta.' },
        { title: 'Triangolo giallo sulle novità', text: 'Segna i comandi nuovi e sparisce quando ci passi sopra col mouse. Lo trovi anche nella legenda, che ora si apre dal pulsante "Legenda" sopra la mappa.' },
      ],
      en: [
        { title: 'Safer or faster path', text: 'Choose in the Trip panel of Explore: suggested tours and the active route are recalculated at once.' },
        { title: '"Route here" starts where you say', text: 'It always uses the Start you have set, even if there is already another route.' },
        { title: 'System panel always in view', text: 'When you click a system on the map, its panel comes in front of the route.' },
        { title: 'Yellow triangle on new features', text: 'It marks new controls and goes away when you move the mouse over it. It is in the legend too, which now opens from the "Legend" button above the map.' },
      ],
    },
  },
  {
    id: 5,
    date: '2026-12-28',
    items: {
      it: [{ title: 'Suoni da terminale', text: 'Suoni brevi e bassi su benvenuto, click e avvisi. Si spengono dall\'altoparlante in alto.' }],
      en: [{ title: 'Terminal sounds', text: 'Short, quiet sounds on the welcome, clicks and notices. The speaker icon at the top turns them off.' }],
    },
  },
  {
    id: 4,
    date: '2026-12-28',
    items: {
      it: [
        { title: 'Giri sempre diversi', text: 'Ogni ricerca propone zone nuove, tra quelle abbastanza sicure, e considera molte regioni che prima restavano fuori. Se preferisci sempre i giri col punteggio più alto, spegni l\'opzione in Giri in nullsec.' },
        { title: 'Più sistemi per giro', text: 'I giri passano da più sistemi nullsec diversi e, se è altrettanto sicuro, tornano da un\'altra strada. Accanto a ogni giro vedi quanti sono.' },
        { title: 'Salti nel Mercato', text: 'Accanto a ogni hub e agli ordini aperti trovi quanti salti ci sono da dove sei.' },
      ],
      en: [
        { title: 'Different tours every time', text: 'Each search suggests new areas among the ones that are safe enough, and looks at many regions that used to be left out. If you would rather always see the highest scores, turn the option off in the tour planner.' },
        { title: 'More systems per tour', text: 'Tours go through more different nullsec systems and, when it is just as safe, come back by another road. Next to each tour you see how many there are.' },
        { title: 'Jumps in the Market', text: 'Next to each hub and to the open orders you see how many jumps away it is.' },
      ],
    },
  },
  {
    id: 3,
    date: '2026-12-28',
    items: {
      it: [
        { title: 'Compra vicino', text: 'Nel Mercato: chi vende un oggetto entro i salti che scegli, con il totale per i pezzi che ti servono e la rotta pronta.' },
        { title: 'Apri nel gioco', text: 'L\'icona dello schermo accanto agli oggetti apre il mercato vero di EVE. Compare con il personaggio collegato.' },
        { title: 'Hangar', text: 'Cosa possiedi, dove si trova e quanto vale, anche dentro navi e contenitori. Da lì lo porti in Vendi.' },
        { title: 'Portafoglio', text: 'Entrate e uscite per origine, i tuoi ordini con l\'avviso se qualcuno ti ha superato, acquisti e vendite.' },
      ],
      en: [
        { title: 'Buy nearby', text: 'In the Market: who sells an item within the jumps you choose, with the total for the units you need and the route ready.' },
        { title: 'Open in game', text: 'The screen icon next to items opens the real EVE market. It shows up once your character is connected.' },
        { title: 'Hangar', text: 'What you own, where it is and what it is worth, including what is inside ships and containers. From there you can take it to Sell.' },
        { title: 'Wallet', text: 'Income and expenses by source, your orders with a warning when somebody beats them, purchases and sales.' },
      ],
    },
  },
  {
    id: 2,
    date: '2026-12-28',
    items: {
      it: [
        { title: 'Tempeste sulla mappa', text: 'Vedi dove sono e che effetti hanno. In quelle elettriche il cloak non funziona: i giri le aggirano, ma puoi anche cercarle per i siti relic in più.' },
        { title: 'Pianeti', text: 'Nella nuova sezione Produzione: progetta una colonia, confronta i prodotti, trova i pianeti adatti e segui le scadenze dei tuoi estrattori.' },
        { title: 'Industria e mining', text: 'Materiali, costi e guadagno di ogni progetto, i tuoi lavori in corso e quanto vale ogni minerale per m³.' },
        { title: 'Skill', text: 'Cosa ti manca per una nave o un fit, quanto ci vuole, un piano da copiare nel gioco e un avviso quando la coda sta per finire.' },
        { title: 'Sei qui', text: 'Sopra la rotta vedi sempre il sistema in cui ti trovi, oltre al prossimo salto.' },
        { title: 'Permessi nuovi', text: 'Per vedere colonie, lavori, registro di mining e coda delle skill serve un nuovo login. Il Profilo ti guida: aggiungi prima i permessi sul portale di CCP.' },
      ],
      en: [
        { title: 'Storms on the map', text: 'See where they are and what they do. Cloaks do not work in electric ones: trips go around them, but you can also seek them for the extra relic sites.' },
        { title: 'Planets', text: 'In the new Production section: plan a colony, compare products, find suitable planets and follow when your extractors end.' },
        { title: 'Industry and mining', text: 'Materials, costs and profit of every blueprint, your running jobs and what each ore is worth per m³.' },
        { title: 'Skills', text: 'What you are missing for a ship or a fit, how long it takes, a plan to copy into the game and a notice when your queue is about to end.' },
        { title: 'You are here', text: 'Above the route you always see the system you are in, next to the next jump.' },
        { title: 'New permissions', text: 'To see colonies, jobs, mining log and skill queue you need to sign in again. Profile guides you: add the permissions on the CCP portal first.' },
      ],
    },
  },
  {
    id: 1,
    date: '2026-12-27',
    items: {
      it: [
        { title: 'Autopilota', text: 'In highsec il gioco riceve una destinazione sola e non si ferma più a ogni salto. Sotto la rotta scegli fin dove usarlo.' },
        { title: 'Sistemi già visitati', text: 'I giri nuovi non ripropongono le tappe in cui sei stato da poco. In «Giri in nullsec» scegli per quanto tempo.' },
        { title: 'Vendi', text: 'I risultati restano quando cambi sezione, un avviso segnala se sono vecchi e leggi perché dividere il carico non conviene.' },
        { title: 'Inglese', text: 'L\'app è anche in inglese: scegli la lingua nella barra in alto.' },
        { title: 'Kill in diretta', text: 'Corretto un errore che portava zKillboard a bloccarle.' },
      ],
      en: [
        { title: 'Autopilot', text: 'In highsec the game gets a single destination and no longer stops at every jump. Choose how far to use it below the route.' },
        { title: 'Visited systems', text: 'New trips skip the stops you visited recently. Choose for how long in "Nullsec tours".' },
        { title: 'Sell', text: 'Results stay when you switch section, a notice tells you when they are old, and you can read why splitting your cargo is not worth it.' },
        { title: 'English', text: 'The app now speaks English too: pick the language in the top bar.' },
        { title: 'Live kills', text: 'Fixed an error that made zKillboard block them.' },
      ],
    },
  },
];

/** Tutto ciò che è uscito dopo l'ultima novità chiusa, senza limiti: chi salta degli aggiornamenti non perde niente. */
export const unseen = (news: News[], seen: number): News[] => news.filter((n) => n.id > seen);

/** Testo della guida al nullsec. `**…**` evidenzia. I fatti vengono dalle fonti in fondo: se cambi un numero, ricontrollalo lì. */
export interface Chapter {
  title: string;
  intro: string;
  steps: string[];
  drawing?: 'safe' | 'bubble';
  note?: string;
}

export const CHAPTERS: Chapter[] = [
  {
    title: 'Prima di entrare',
    intro: 'Si prepara una volta, in un sistema tranquillo.',
    steps: [
      'Stacca la **local** dalle altre chat e tienila sempre in vista: è il primo avviso che è arrivato qualcuno.',
      'Nello **scanner direzionale** scegli un filtro che mostri navi, sonde e bolle («Mobile Warp Disruptor»). Un filtro con le sole navi nasconde proprio ciò che ti serve vedere.',
      'Imposta 360° e la portata massima, 14,3 AU. Il tasto V ripete lo scan.',
      'Porta solo ciò che puoi permetterti di perdere.',
    ],
  },
  {
    title: 'Il primo sistema nullsec',
    intro: 'Appena passato il gate prepari l\'uscita, quando la stiva è ancora vuota.',
    steps: [
      'Non muoverti: per **60 secondi** sei invisibile e invulnerabile. Il tuo nome però compare già in local. Guarda la local, cosa c\'è attorno e fai uno scan.',
      'C\'è un gate camp? Di solito conviene tornare al gate e saltare indietro.',
      'Se è libero, accendi il microwarpdrive e allontanati **oltre 500 km**, lontano da pianeti e altri gate. Salva il punto con Ctrl+B: «Uscita 500 km».',
      'Warpa verso un pianeta e, mentre viaggi, salva un secondo punto **entro 14 AU** dal gate: «Uscita scan». Da lì al ritorno lo controlli senza farti vedere al gate, e intanto ci lanci le sonde.',
    ],
  },
  {
    title: 'Safe spot e sonde',
    intro: 'Si fa in ogni sistema in cui ti fermi a cercare siti.',
    drawing: 'safe',
    steps: [
      'Warpa a un pianeta qualsiasi, a 70 km. Cambia ogni tanto distanza: 20, 30, 70.',
      'Appena parti premi Ctrl+B e scrivi il nome. Conferma **a metà del viaggio**: il punto si salva dove sei quando confermi.',
      'Controlla sulla mappa del sistema: i **cerchi bianchi** sono le orbite dei pianeti. Se il punto cade nello spazio vuoto tra due cerchi va bene, ma conta che sia lontano dai pianeti e dalle stazioni, non dagli anelli: sono solo linee disegnate.',
      'Torna su quel punto, meglio a 10 km o più che a 0: se qualcuno lo trova, non ti atterra addosso. Lancia le sonde e, se hai un cloak, occultati. Altrimenti resta in movimento verso il sole, pronto a warpare.',
      'Centra le sonde su un pianeta con raggio 4 AU, analizza, poi riduci il raggio e ricentra finché il sito è al 100%.',
      'Tieni la local visibile sopra la mappa e ripeti spesso lo scan. Se compaiono **Combat Scanner Probe**, stanno cercando una nave: vai via.',
    ],
    note: 'Un safe spot rende difficile raggiungerti, non impossibile. Chi è entro 14,3 AU vede la tua nave sullo scanner, e un pilota esperto può trovare un punto a metà strada anche senza sonde. Per uno più sicuro, parti da un safe spot, warpa altrove e salva un nuovo punto a metà: non sarà più in linea tra due pianeti.',
  },
  {
    title: 'Prima di ogni gate',
    intro: 'La regola: non andare dritto da un gate all\'altro senza aver guardato.',
    steps: [
      'Il gate è **entro 14,3 AU**? Fai lo scan da dove sei. La mappa interna, in Esplora, ti dice la distanza.',
      'È più lontano? Lo scan vuoto non vuol dire libero. Warpa prima al **pianeta più vicino al gate**, a 70 km, e controlla da lì.',
      'Restringi l\'angolo a 5° o 15° e punta il gate: così sai che ciò che vedi è proprio lì.',
      'Nessuna nave e nessuna bolla? Warpa subito a 0 e salta. Se c\'è qualcosa, aspetta o cambia strada.',
      'Se in local ci sei solo tu, puoi andare dritto per fare prima. Il rischio è basso, non zero: qualcuno può entrare mentre sei in warp.',
    ],
    note: 'Lo scanner non mostra le navi occultate né i Combat Recon. Se la local non è vuota, un gate che sembra libero può non esserlo.',
  },
  {
    title: 'Come funzionano le bolle',
    intro: 'Una bolla impedisce il warp a chi è dentro. Esistono solo in nullsec, nei wormhole e a Pochven.',
    drawing: 'bubble',
    steps: [
      'Il warp è una linea retta. Se la linea, anche prolungata **oltre** il gate, incontra una bolla entro 500 km dall\'arrivo, finisci sul bordo della bolla.',
      'Per questo le mettono in linea con l\'altro gate, da dove arrivano quasi tutti. Partendo da un pianeta la tua linea è un\'altra.',
      'Conta solo la bolla già attiva **quando parti**. Perciò lo scan si fa subito prima del warp.',
      'Una bolla proprio sul gate ti prende da qualsiasi direzione: in quel caso cambia uscita.',
    ],
  },
  {
    title: 'Tornare con il bottino',
    intro: 'L\'ultimo gate del nullsec è il punto più rischioso: spesso nessun altro gate è abbastanza vicino per controllarlo.',
    steps: [
      'Nell\'ultimo sistema warpa a «Uscita scan» e punta lo scanner sul gate.',
      'Libero? Warpa a 0 e salta.',
      'Vedi qualcosa? Warpa a **«Uscita 500 km»** e guarda di persona. Da lì arrivi di lato ed eviti le bolle messe in linea.',
      'In lowsec le bolle non ci sono, ma i gate camp sì: tieni d\'occhio la local fino all\'highsec.',
    ],
  },
  {
    title: 'Entrare con un filamento Needlejack',
    intro: 'Ti porta in un sistema nullsec a caso. Eviti il viaggio di andata, ma arrivi senza aver preparato l\'uscita.',
    steps: [
      'Compra un **Noise-5**, che porta dove c\'è poca attività, e magari uno di scorta. Evita i Signal: portano dove c\'è gente. Per il ritorno prendi anche un Internal-5 «Pochven» e un Glorification-1 «Devana», che basta per una nave.',
      'Per attivarlo serve una flotta, anche con te solo, e la sicurezza della nave su giallo. Devi essere a **oltre 1000 km** da gate, stazioni e strutture: va bene vicino a un pianeta. Tornato in highsec, rimetti la sicurezza su verde.',
      'Arrivi vicino a un pianeta a caso, non a un gate. Guarda la local, warpa via e crea subito un safe spot.',
      'Per **15 minuti** non puoi usare un altro filamento, e se esci dal gioco la nave resta nello spazio. Intanto esplora come nei capitoli 3 e 4.',
      '**Uscire dai gate:** il primo highsec è di solito a 17 salti, uno su dieci supera i 30. In Esplora, «Ritorno a casa» calcola la strada da dove sei.',
      '**Uscire da Pochven:** aspetta la fine dei 15 minuti in un safe spot e usa l\'Internal. A Pochven fai un altro safe spot, aspetta altri 15 minuti e usa il Glorification: esci in un lowsec o highsec a caso. Resta fermo accanto alla traccia finché non salti.',
    ],
    note: 'Qui il punto a 500 km non c\'è, perché si crea entrando da un gate. Pesa all\'uscita: 23 dei 35 gate che escono dal nullsec non si vedono da nessun pianeta. Scegli un\'uscita dove hai già i tuoi punti o che si vede da un pianeta (lo dice la mappa interna), oppure passa da Pochven. La traccia del filamento è visibile e si può raggiungere: attivalo lontano da tutto e con la local tranquilla.',
  },
];

export const SOURCES: [string, string][] = [
  ['Video di FragFroGG, da 53:08', 'https://www.youtube.com/watch?v=KBfEDv-R1Ic&t=3188s'],
  ['Scanner direzionale', 'https://wiki.eveuniversity.org/Directional_scanning'],
  ['Segnalibri e safe spot', 'https://wiki.eveuniversity.org/Bookmarks'],
  ['Safe spot non allineati (Learning to EVE)', 'https://learningtoeve.wordpress.com/2017/12/06/tip-create-unaligned-safe-spots/'],
  ['Salvare un punto durante il warp (Learning to EVE)', 'https://learningtoeve.wordpress.com/2017/12/04/tip-save-bookmarks-in-warp/'],
  ['Bolle', 'https://wiki.eveuniversity.org/Tackling'],
  ['Gate camp', 'https://wiki.eveuniversity.org/Gate_camps'],
  ['Occultamento', 'https://wiki.eveuniversity.org/Cloaking'],
  ['Needlejack', 'https://wiki.eveuniversity.org/Needlejack_filaments'],
  ['Filamenti', 'https://wiki.eveuniversity.org/Filament'],
  ['Pochven', 'https://wiki.eveuniversity.org/Pochven'],
];

/**
 * Novità mostrate una volta sola dopo un aggiornamento. A ogni pubblicazione che cambia qualcosa per chi usa
 * l'app aggiungi una voce in cima, con `id` più alto: senza, la scheda non si apre.
 */
import type { Language } from '../lib/i18n/index.ts';

export interface News {
  id: number;
  /** AAAA-MM-GG. */
  date: string;
  items: Record<Language, { title: string; text: string }[]>;
}

export const NEWS: News[] = [
  {
    id: 1,
    date: '2026-12-27',
    items: {
      it: [
        { title: 'Autopilota', text: 'In highsec il gioco riceve una destinazione sola e non si ferma più a ogni salto. Sotto la rotta scegli fin dove usarlo.' },
        { title: 'Sistemi già visitati', text: 'I giri nuovi non ripropongono le tappe in cui sei stato da poco. In «Pianifica il giro» scegli per quanto tempo.' },
        { title: 'Vendi', text: 'I risultati restano quando cambi sezione, un avviso segnala se sono vecchi e leggi perché dividere il carico non conviene.' },
        { title: 'Inglese', text: 'L\'app è anche in inglese: scegli la lingua nella barra in alto.' },
        { title: 'Kill in diretta', text: 'Corretto un errore che portava zKillboard a bloccarle.' },
      ],
      en: [
        { title: 'Autopilot', text: 'In highsec the game gets a single destination and no longer stops at every jump. Choose how far to use it below the route.' },
        { title: 'Visited systems', text: 'New trips skip the stops you visited recently. Choose for how long in "Plan a trip".' },
        { title: 'Sell', text: 'Results stay when you switch section, a notice tells you when they are old, and you can read why splitting your cargo is not worth it.' },
        { title: 'English', text: 'The app now speaks English too: pick the language in the top bar.' },
        { title: 'Live kills', text: 'Fixed an error that made zKillboard block them.' },
      ],
    },
  },
];

/** Più aggiornamenti saltati insieme: si mostrano solo gli ultimi. */
const SHOWN = 3;

export const unseen = (news: News[], seen: number): News[] => news.filter((n) => n.id > seen).slice(0, SHOWN);

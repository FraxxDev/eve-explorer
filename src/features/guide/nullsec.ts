/**
 * Struttura della guida al nullsec; i testi sono in lib/i18n. I fatti vengono dalle fonti in fondo: se cambi un numero, ricontrollalo lì.
 */
import { t } from '../../lib/i18n/index.ts';

export interface Chapter {
  title: string;
  intro: string;
  steps: string[];
  drawing?: 'safe' | 'bubble';
  note?: string;
}

export const CHAPTERS: Chapter[] = [
  t.guide.prepare,
  t.guide.firstSystem,
  { ...t.guide.safeSpot, drawing: 'safe' },
  t.guide.gates,
  { ...t.guide.bubbles, drawing: 'bubble' },
  t.guide.loot,
  t.guide.needlejack,
];

export const SOURCES: [string, string][] = [
  [t.guide.sources.video, 'https://www.youtube.com/watch?v=KBfEDv-R1Ic&t=3188s'],
  [t.guide.sources.dscan, 'https://wiki.eveuniversity.org/Directional_scanning'],
  [t.guide.sources.bookmarks, 'https://wiki.eveuniversity.org/Bookmarks'],
  [t.guide.sources.unaligned, 'https://learningtoeve.wordpress.com/2017/12/06/tip-create-unaligned-safe-spots/'],
  [t.guide.sources.warpBookmarks, 'https://learningtoeve.wordpress.com/2017/12/04/tip-save-bookmarks-in-warp/'],
  [t.guide.sources.bubbles, 'https://wiki.eveuniversity.org/Tackling'],
  [t.guide.sources.camps, 'https://wiki.eveuniversity.org/Gate_camps'],
  [t.guide.sources.cloaking, 'https://wiki.eveuniversity.org/Cloaking'],
  [t.guide.sources.needlejack, 'https://wiki.eveuniversity.org/Needlejack_filaments'],
  [t.guide.sources.filaments, 'https://wiki.eveuniversity.org/Filament'],
  [t.guide.sources.pochven, 'https://wiki.eveuniversity.org/Pochven'],
];

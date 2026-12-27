/**
 * Testi dell'app nella lingua scelta. `useLanguage` va chiamata prima di caricare il resto dell'app
 * (src/main.ts), così `t` si può usare ovunque; per cambiare lingua la pagina si ricarica.
 * Nuova lingua: una cartella come `en/` e una voce in LANGUAGES.
 */
import { en } from './en/index.ts';
import { it } from './it/index.ts';

export type Texts = typeof it;
export type HelpKey = keyof Texts['help'];
export type Language = 'it' | 'en';

export const LANGUAGES: Record<Language, { name: string; locale: string; texts: Texts }> = {
  it: { name: 'Italiano', locale: 'it-IT', texts: it },
  en: { name: 'English', locale: 'en-GB', texts: en },
};

export let language: Language = 'it';
export let locale = LANGUAGES.it.locale;
export let t: Texts = it;

export function useLanguage(chosen: Language): void {
  language = chosen;
  ({ locale, texts: t } = LANGUAGES[chosen]);
}

const known = (code: unknown): code is Language => typeof code === 'string' && code in LANGUAGES;

/** Lingua da usare: quella scelta; per chi usava l'app prima che si potesse scegliere, l'italiano; altrimenti quella del browser. */
export function pickLanguage(saved: { language?: string } | undefined, browser: readonly string[]): Language {
  if (known(saved?.language)) return saved.language;
  if (saved) return 'it';
  return browser.map((code) => code.slice(0, 2).toLowerCase()).find(known) ?? 'en';
}

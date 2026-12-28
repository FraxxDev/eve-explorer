import { mount } from 'svelte';
import './styles/index.css';
import { db } from './lib/db.ts';
import { pickLanguage, useLanguage } from './lib/i18n/index.ts';
import { enableSound } from './lib/ui/sound.ts';

const saved = await db.get<{ language?: string; sounds?: boolean }>('settings', 'main').catch(() => undefined);
const language = pickLanguage(saved, navigator.languages);
useLanguage(language);
document.documentElement.lang = language;
// Subito, perché il benvenuto suona prima che le preferenze siano caricate.
enableSound(saved?.sounds !== false);
// Dopo la scelta della lingua: molti file leggono i testi appena caricati.
const { default: App } = await import('./app/App.svelte');
mount(App, { target: document.getElementById('app')! });

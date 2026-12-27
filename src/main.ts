import { mount } from 'svelte';
import './styles/index.css';
import { db } from './lib/db.ts';
import { pickLanguage, useLanguage } from './lib/i18n/index.ts';

const saved = await db.get<{ language?: string }>('settings', 'main').catch(() => undefined);
const language = pickLanguage(saved, navigator.languages);
useLanguage(language);
document.documentElement.lang = language;
// Dopo la scelta della lingua: molti file leggono i testi appena caricati.
const { default: App } = await import('./app/App.svelte');
mount(App, { target: document.getElementById('app')! });

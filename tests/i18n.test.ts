import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { en } from '../src/lib/i18n/en/index.ts';
import { pickLanguage } from '../src/lib/i18n/index.ts';
import { it } from '../src/lib/i18n/it/index.ts';

const SRC = new URL('../src/', import.meta.url);
/** Parole comuni in italiano che non sono anche inglesi, nomi di codice o termini del gioco. */
const ITALIAN = /[àèéìòù]|\b(il|lo|gli|della|delle|del|dei|di|che|non|una|un|con|sono|nel|nella|dal|dalla|questo|questa|scegli|cerca|nessun|nessuna|nessuno|salti|rotta|sistema|sistemi|prezzo|carico|scheda|chiudi|salva|togli|vendi|compra|quando|adesso|ancora)\b/i;

function* entries(texts: object, path = ''): Generator<[string, unknown]> {
  for (const [key, value] of Object.entries(texts)) {
    if (value && typeof value === 'object') yield* entries(value, `${path}${key}.`);
    else yield [path + key, value];
  }
}

test('lingua: quella scelta, poi italiano per chi c\'era già, poi il browser', () => {
  assert.equal(pickLanguage({ language: 'en' }, ['it-IT']), 'en');
  assert.equal(pickLanguage({}, ['en-US']), 'it');
  assert.equal(pickLanguage(undefined, ['it-IT', 'en-US']), 'it');
  assert.equal(pickLanguage(undefined, ['de-DE', 'en-US']), 'en');
  assert.equal(pickLanguage(undefined, ['de-DE']), 'en');
  assert.equal(pickLanguage({ language: 'xx' }, ['en-US']), 'it');
});

test('inglese: stesse voci dell\'italiano, nessuna vuota o rimasta in italiano', () => {
  const english = new Map(entries(en));
  const italian = [...entries(it)];
  assert.deepEqual([...english.keys()].sort(), italian.map(([key]) => key).sort());
  for (const [key, value] of english) {
    const text = typeof value === 'function' ? value.toString() : String(value);
    assert.ok(text.trim() || italian.some(([k, v]) => k === key && v === value), `${key}: vuoto`);
    assert.doesNotMatch(text, ITALIAN, key);
  }
});

test('nessun testo italiano fuori dai file delle lingue', () => {
  const left: string[] = [];
  for (const name of readdirSync(SRC, { recursive: true, encoding: 'utf8' })) {
    const file = name.replaceAll('\\', '/');
    // Le novità hanno le due lingue nello stesso file.
    if (!/\.(ts|svelte)$/.test(file) || file.startsWith('lib/i18n/') || file === 'app/news.ts') continue;
    const code = readFileSync(new URL(file, SRC), 'utf8')
      .replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/g, (comment) => comment.replace(/[^\n]/g, ''))
      .replace(/(^|\s)\/\/.*$/gm, '');
    code.split('\n').forEach((line, i) => ITALIAN.test(line) && left.push(`${file}:${i + 1} ${line.trim().slice(0, 120)}`));
  }
  assert.deepEqual(left, []);
});

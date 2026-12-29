import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPage, BLOCKS, DEFAULT_OVERLAY, FRESH_KILL, jumpsLeft, killsAhead, MAX_PAGES, move, moveTo, reconcile, removePage, shownPages, toggle } from '../src/lib/domain/overlay.ts';
import type { Kill } from '../src/lib/domain/risk.ts';

const kill = (id: number, minutesAgo: number, npc = false): Kill => ({ id, time: 100 * 60_000 - minutesAgo * 60_000, systemId: 0, victimShip: 1, attackers: 1, locationId: 0, value: 0, npc });
const NOW = 100 * 60_000;
/** Tutti i blocchi in una pagina, nell'ordine di BLOCKS. */
const ONE = { pages: [[...BLOCKS]], hidden: [], compact: false };

test('overlay: le scelte salvate si adattano ai blocchi che esistono', () => {
  assert.deepEqual(reconcile(undefined), DEFAULT_OVERLAY);
  assert.equal(DEFAULT_OVERLAY.pages.flat().length, BLOCKS.length);
  // La pagina unica di partenza delle prime versioni, mai toccata, diventa le due pagine nuove.
  assert.deepEqual(reconcile({ order: ['next', 'ahead', 'jumps', 'alerts', 'actions', 'sites'], hidden: [], compact: true }), { ...DEFAULT_OVERLAY, compact: true });
  assert.deepEqual(reconcile({ pages: [[...BLOCKS]], hidden: [] }), DEFAULT_OVERLAY);
  assert.deepEqual(reconcile({ pages: [[...BLOCKS].reverse()], hidden: [] }).pages, [[...BLOCKS].reverse()]);
  // Dalla versione con una pagina sola, cambiata dall'utente: il blocco nuovo va in fondo.
  const old = reconcile({ order: ['sites', 'gone', 'next', 'sites'], hidden: ['jumps', 'gone' as never], compact: true });
  assert.deepEqual(old.pages, [['sites', 'next', 'here', 'ahead', 'alerts', 'actions']]);
  assert.deepEqual(old.hidden, ['jumps']);
  assert.equal(old.compact, true);
  // Un blocco in due pagine resta nella prima; le pagine in più si perdono.
  const twice = reconcile({ pages: [['next'], ['next', 'here'], [], ['sites']], hidden: [] });
  assert.deepEqual(twice.pages.map((p) => p.length), [6, 1, 0]);
  assert.deepEqual(twice.pages[1], ['here']);
  assert.equal(reconcile({ pages: [] }).pages[0].length, BLOCKS.length);
});

test('overlay: si spostano, si spengono e si riaccendono', () => {
  const up = move(ONE, 'jumps', -1);
  assert.deepEqual(up.pages[0].slice(0, 4), ['here', 'next', 'jumps', 'ahead']);
  assert.equal(move(ONE, 'here', -1), ONE);
  assert.equal(move(ONE, 'sites', 1), ONE);
  const off = toggle(up, 'ahead');
  assert.deepEqual(off.hidden, ['ahead']);
  assert.ok(!off.pages[0].includes('ahead'));
  assert.deepEqual(toggle(off, 'ahead').pages[0].at(-1), 'ahead');
});

test('overlay: pagine affiancate', () => {
  let layout = addPage(ONE);
  assert.equal(layout.pages.length, 2);
  for (let i = 0; i < 5; i++) layout = addPage(layout);
  assert.equal(layout.pages.length, MAX_PAGES);
  layout = moveTo(moveTo(layout, 'next', 1), 'ahead', 1);
  assert.deepEqual(layout.pages[1], ['next', 'ahead']);
  assert.deepEqual(shownPages(layout).length, 2);
  // Un blocco spento portato in una pagina si riaccende.
  layout = moveTo(toggle(layout, 'sites'), 'sites', 2);
  assert.deepEqual([layout.pages[2], layout.hidden], [['sites'], []]);
  assert.equal(moveTo(layout, 'sites', 5), layout);
  // Togliendo una pagina i blocchi passano a quella prima; togliendo la prima, all'inizio della seconda.
  assert.deepEqual(removePage(layout, 2).pages[1], ['next', 'ahead', 'sites']);
  assert.deepEqual(removePage(layout, 0).pages[0].slice(0, 3), ['here', 'jumps', 'alerts']);
  assert.equal(removePage(ONE, 0), ONE);
});

test('overlay: kill recenti sulla rotta, dalla più vicina', () => {
  const kills: Record<number, Kill[]> = { 5: [kill(1, 20), kill(2, 3)], 7: [kill(3, 1, true), kill(4, 10)], 9: [kill(5, 1)] };
  const found = killsAhead([5, 6, 7, 8, 5], (s) => kills[s] ?? [], NOW);
  assert.deepEqual(found.map((k) => [k.kill.id, k.distance]), [[2, 0], [4, 2]]);
  assert.equal(killsAhead([5], (s) => kills[s] ?? [], NOW, 25 * 60_000).length, 2);
  assert.ok(FRESH_KILL > 0);
});

test('overlay: salti alla fine e alla prossima tappa', () => {
  assert.deepEqual(jumpsLeft([1, 2, 3, 4, 5], [3, 5], new Set()), { total: 4, stop: { system: 3, jumps: 2 } });
  assert.deepEqual(jumpsLeft([1, 2, 3, 4, 5], [3, 5], new Set([3])), { total: 4 });
  assert.deepEqual(jumpsLeft([1, 2, 3], [1], new Set()), { total: 2 });
  assert.deepEqual(jumpsLeft([], [], new Set()), { total: 0 });
});

test('overlay: il comando per Hyprland del README è quello dell\'app', async () => {
  const { readFileSync } = await import('node:fs');
  const { hyprlandHook } = await import('../src/features/overlay/hyprland.ts');
  const { it } = await import('../src/lib/i18n/it/index.ts');
  const { en } = await import('../src/lib/i18n/en/index.ts');
  const readme = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  assert.ok(readme('README.it.md').includes(hyprlandHook(it.overlay.title, it.overlay.hyprland.comment)));
  assert.ok(readme('README.md').includes(hyprlandHook(en.overlay.title, en.overlay.hyprland.comment)));
  assert.equal(it.overlay.title, en.overlay.title);
});

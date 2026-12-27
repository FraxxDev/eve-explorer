import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Archive } from '../src/lib/domain/archive.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}.json`, import.meta.url), 'utf8'));
const data = { map: read('map'), market: read('market'), tree: read('tree'), fit: read('fit') };
const archive = new Archive();
archive.fill(data);

test('archivio: nomi, id e volumi degli oggetti', () => {
  const heron = archive.typeId('heron')!;
  assert.equal(heron, archive.typeId('HERON'), 'maiuscole e minuscole non contano');
  assert.equal(archive.typeName(heron), 'Heron');
  assert.ok(archive.typeVolume(heron) > 0);
  assert.equal(archive.item(heron)!.name, 'Heron');
  assert.equal(archive.items.length, data.market.length);
});

test('archivio: ogni oggetto si ritrova dal nome', () => {
  const lost = archive.items.filter((i) => archive.typeName(archive.typeId(i.name)!) !== i.name && archive.typeName(archive.typeId(i.name)!).toLowerCase() !== i.name.toLowerCase());
  assert.deepEqual(lost, []);
});

test('archivio: ciò che non esiste non rompe niente', () => {
  assert.equal(archive.typeName(-1), '#-1');
  assert.equal(archive.typeVolume(-1), 0);
  assert.equal(archive.typeId('nave inventata'), undefined);
  assert.equal(archive.item(-1), undefined);
});

test('archivio: skill, navi e moduli', () => {
  const [skill, name] = Object.entries(data.fit.skills as Record<number, string>)[0];
  assert.equal(archive.typeName(Number(skill)), name);
  assert.ok(archive.isShipGroup('Frigate') && !archive.isShipGroup('Tritanium'));
  assert.equal(archive.hulls.get(archive.typeId('Heron')!)!.name, 'Heron');
  assert.equal(archive.modules.size, data.fit.modules.length);
  assert.equal(archive.charges.size, data.fit.charges.length);
});

test('archivio: la mappa porta da un sistema all\'altro', () => {
  const { graph } = archive;
  // La mappa aggiunge Thera, che nei dati non c'è.
  for (const [id, name] of data.map.systems) assert.equal(graph.get(id)?.name, name);
  assert.ok(graph.find('Thera'));
  assert.equal(archive.build, data.map.build);
  const jita = graph.find('Jita')!;
  assert.equal(graph.get(jita.id), jita);
  assert.equal(graph.systems[jita.index], jita);
  assert.ok(graph.path(jita.index, graph.find('Amarr')!.index).length > 2);
});

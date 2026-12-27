/** Genera `public/data/interiors.json`. Uso: node scripts/build-interiors.ts <cartella-jsonl> (servono anche mapPlanets e npcStations) */
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { THERA } from '../src/lib/config.ts';
import type { Interiors } from '../src/lib/data/interiors.ts';

const source = process.argv[2];
if (!source) throw new Error('Indica la cartella con i file .jsonl di CCP');
const out = join(import.meta.dirname, '../public/data');
const AU = 149_597_870_700;

async function* rows(file: string): AsyncIterable<any> {
  for await (const line of createInterface({ input: createReadStream(join(source, `${file}.jsonl`)) })) if (line) yield JSON.parse(line);
}

const known = new Set<number>([THERA, ...JSON.parse(readFileSync(join(out, 'map.json'), 'utf8')).systems.map((s: number[]) => s[0])]);
const systems: Interiors = {};
const at = (id: number) => (systems[id] ??= { planets: [], gates: [], stations: [] });
const spot = (p: { x: number; y: number; z: number }) => [p.x, p.y, p.z].map((v) => Math.round((v / AU) * 100)) as [number, number, number];

const planetIndex = new Map<number, number>();
for await (const p of rows('mapPlanets')) {
  if (!known.has(p.solarSystemID)) continue;
  planetIndex.set(p._key, p.celestialIndex);
  at(p.solarSystemID).planets.push([p.celestialIndex, p.typeID, ...spot(p.position), p._key, Math.round(p.radius / 1000)]);
}
for await (const g of rows('mapStargates')) if (known.has(g.solarSystemID)) at(g.solarSystemID).gates.push([g._key, g.destination.solarSystemID, ...spot(g.position)]);
for await (const s of rows('npcStations')) if (known.has(s.solarSystemID)) at(s.solarSystemID).stations.push([s._key, s.celestialIndex ?? planetIndex.get(s.orbitID) ?? 0, ...spot(s.position)]);
for (const s of Object.values(systems)) s.planets.sort((a, b) => a[0] - b[0]);

const file = join(out, 'interiors.json');
writeFileSync(file, JSON.stringify(systems));
console.log(`${Object.keys(systems).length} sistemi, ${Math.round(statSync(file).size / 1024)} KB, senza dati: ${[...known].filter((id) => !systems[id]).length}`);

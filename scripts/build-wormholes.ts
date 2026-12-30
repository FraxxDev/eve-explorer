/**
 * Genera `public/data/wormholes.json`: classe ed effetto dei sistemi wormhole.
 * Uso: node scripts/build-wormholes.ts <cartella-jsonl> (servono _sde, mapSolarSystems, mapConstellations,
 * mapSecondarySuns, types, typeDogma, dogmaAttributes)
 */
import { createReadStream, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { convertWormholes, type WormholeFile } from '../src/lib/data/wormholes.ts';

const source = process.argv[2];
if (!source) throw new Error('Indica la cartella con i file .jsonl di CCP');
const file = join(import.meta.dirname, '../public/data/wormholes.json');

async function* rows(name: WormholeFile): AsyncIterable<any> {
  for await (const line of createInterface({ input: createReadStream(join(source, `${name}.jsonl`)) })) if (line) yield JSON.parse(line);
}

const { data, unknown } = await convertWormholes(rows);
writeFileSync(file, JSON.stringify(data));
const withEffect = data.systems.filter((s) => s[3]).length;
console.log(`build ${data.build}: ${data.systems.length} sistemi, ${withEffect} con un effetto, ${Object.keys(data.effects).length} effetti, ${Math.round(statSync(file).size / 1024)} KB`);
if (unknown.length) console.warn(`Attributi senza nome nell'app, non mostrati: ${unknown.join(', ')}`);

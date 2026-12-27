/** Genera `public/data/` dall'archivio CCP estratto. Uso: node scripts/build-data.ts <cartella-jsonl> */
import { copyFileSync, createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { convertAll, type RowReader } from '../src/lib/data/convert.ts';

const source = process.argv[2];
if (!source) throw new Error('Indica la cartella con i file .jsonl di CCP');
const out = join(import.meta.dirname, '../public/data');

const rows: RowReader = async function* (file) {
  for await (const line of createInterface({ input: createReadStream(join(source, `${file}.jsonl`)) })) {
    if (line) yield JSON.parse(line);
  }
};

const data = await convertAll(rows);
mkdirSync(out, { recursive: true });
for (const [name, value] of Object.entries(data)) writeFileSync(join(out, `${name}.json`), JSON.stringify(value));
copyFileSync(join(import.meta.dirname, '../node_modules/@eveshipfit/sde/dist/sde.dat'), join(out, 'sde.dat'));

console.log(`build ${data.map.build}: ${data.map.systems.length} sistemi, ${data.map.gates.length} gate, ${data.market.length} oggetti, ${data.fit.hulls.length} navi, ${data.fit.modules.length} moduli, ${data.fit.charges.length} cariche, ${data.production.blueprints.length} progetti, ${data.production.schematics.length} ricette, ${data.production.ores.length} minerali, ${Object.keys(data.training.skills).length} skill`);
for (const f of ['map.json', 'market.json', 'tree.json', 'fit.json', 'production.json', 'training.json', 'sde.dat']) console.log(f, Math.round(statSync(join(out, f)).size / 1024), 'KB');

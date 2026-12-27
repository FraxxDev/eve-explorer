/** Carica i dati di gioco: quelli aggiornati dall'utente oppure quelli inclusi nello zip. */
import { SDE_BASE } from '../config.ts';
import { db } from '../db.ts';
import type { UpdateMessage } from './update.worker.ts';
import type { GameData, ProductionData, SkillData } from './types.ts';
import { language, t } from '../i18n/index.ts';

const bundled = async (file: string) => {
  const response = await fetch(`./data/${file}`);
  if (!response.ok) throw new Error(t.data.missingFile(file));
  return response;
};

export async function loadGameData(): Promise<GameData> {
  const [saved, map] = await Promise.all([
    db.get<GameData>('gamedata', 'data'),
    bundled('map.json').then((r) => r.json()) as Promise<GameData['map']>,
  ]);
  if (saved?.tree && saved.map.build > map.build) return saved;
  const [market, tree, fit] = await Promise.all(['market.json', 'tree.json', 'fit.json'].map(async (f) => (await bundled(f)).json()));
  return { map, market, tree, fit };
}

/** Dati caricati la prima volta che servono: quelli aggiornati dall'utente, se più nuovi di quelli inclusi. */
function onDemand<T extends { build: number }>(name: string): () => Promise<T> {
  let loading: Promise<T> | undefined;
  return () => (loading ??= (async () => {
    const [saved, included] = await Promise.all([db.get<T>('gamedata', name), bundled(`${name}.json`).then((r) => r.json()) as Promise<T>]);
    return saved && saved.build > included.build ? saved : included;
  })().catch((error) => {
    loading = undefined;
    throw error;
  }));
}

/** Pianeti, progetti e minerali. */
export const loadProduction = onDemand<ProductionData>('production');
/** Tempi e requisiti delle skill. */
export const loadTraining = onDemand<SkillData>('training');

export async function loadEngineData(build: number): Promise<Uint8Array> {
  const saved = await db.get<{ build: number }>('gamedata', 'engine-info');
  if (saved?.build === build) return new Uint8Array((await db.get<ArrayBuffer>('gamedata', 'engine'))!);
  return new Uint8Array(await (await bundled('sde.dat')).arrayBuffer());
}

export interface LatestBuild {
  build: number;
  released: string;
}

export async function latestBuild(): Promise<LatestBuild> {
  const text = await (await fetch(`${SDE_BASE}/latest.jsonl`)).text();
  const row = JSON.parse(text.split('\n')[0]);
  return { build: row.buildNumber, released: row.releaseDate };
}

export function downloadUpdate(build: number, onProgress: (percent: number) => void): Promise<void> {
  const worker = new Worker(new URL('./update.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<void>((resolve, reject) => {
    worker.onerror = (e) => reject(new Error(e.message || t.data.updateStopped));
    worker.onmessage = async ({ data: message }: MessageEvent<UpdateMessage>) => {
      if (message.type === 'progress') return onProgress(message.percent);
      if (message.type === 'error') return reject(new Error(message.message));
      await db.set('gamedata', 'engine', message.engine);
      await db.set('gamedata', 'engine-info', { build });
      await db.set('gamedata', 'production', message.production);
      await db.set('gamedata', 'training', message.training);
      await db.set('gamedata', 'data', message.data);
      resolve();
    };
    worker.postMessage({ build, language });
  }).finally(() => worker.terminate());
}

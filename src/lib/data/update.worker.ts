/** Scarica e converte i nuovi dati di gioco senza bloccare l'interfaccia. */
import { FIT_DATA_MAJOR, FIT_DATA_PKG, SDE_BASE } from '../config.ts';
import { convertAll, SDE_FILES, type SdeFile } from './convert.ts';
import type { GameData, ProductionData, SkillData } from './types.ts';
import { fromTarball, jsonLines, RemoteZip } from './zip.ts';
import { t, useLanguage, type Language } from '../i18n/index.ts';

export type UpdateMessage =
  | { type: 'progress'; percent: number }
  | { type: 'done'; data: GameData; production: ProductionData; training: SkillData; engine: ArrayBuffer }
  | { type: 'error'; message: string };

const send = (message: UpdateMessage, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);

async function fetchEngineData(build: number): Promise<ArrayBuffer> {
  const { versions } = await (await fetch(FIT_DATA_PKG)).json();
  const matching = Object.keys(versions).filter((v) => v.startsWith(`${FIT_DATA_MAJOR}.${build}.`));
  if (!matching.length) throw new Error(t.data.fitDataNotReady);
  const response = await fetch(versions[matching.at(-1)!].dist.tarball);
  if (!response.ok || !response.body) throw new Error(t.data.fitDataFailed);
  return fromTarball(response.body, 'package/dist/sde.dat');
}

async function update(build: number): Promise<void> {
  const engine = await fetchEngineData(build);
  const zip = await RemoteZip.open(`${SDE_BASE}/eve-online-static-data-${build}-jsonl.zip`);
  const total = SDE_FILES.reduce((sum, f) => sum + (zip.entries.get(`${f}.jsonl`)?.compressedSize ?? 0), 0);
  let received = 0;
  let shown = -1;
  const onBytes = (count: number) => {
    received += count;
    const percent = Math.floor((received / total) * 100);
    if (percent !== shown) send({ type: 'progress', percent: (shown = percent) });
  };
  const { production, training, ...data } = await convertAll(async function* (file: SdeFile) {
    yield* jsonLines(await zip.stream(`${file}.jsonl`, onBytes));
  });
  send({ type: 'done', data, production, training, engine }, [engine]);
}

self.onmessage = (event: MessageEvent<{ build: number; language: Language }>) => {
  useLanguage(event.data.language);
  update(event.data.build).catch((error: Error) => send({ type: 'error', message: error.message }));
};

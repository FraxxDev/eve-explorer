/** Richieste HTTP con timeout e rispetto dei limiti dei servizi. */
import { t } from '../i18n/index.ts';

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, url: string) {
    super(t.data.httpError(status, new URL(url).host));
    this.status = status;
  }
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_WAIT = 30_000;
const TIMEOUT = 15_000;

export async function request(url: string, init: RequestInit = {}, retries = 2): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(TIMEOUT) });
    } catch {
      if (init.signal?.aborted) throw new Error(t.data.cancelled);
      if (attempt < Math.min(retries, 1)) continue;
      throw new Error(t.data.noAnswer(new URL(url).host));
    }
    if (response.ok) return response;
    if (attempt >= retries || !RETRYABLE.has(response.status)) throw new HttpError(response.status, url);
    const wait = Number(response.headers.get('Retry-After')) * 1000 || 1500 * 2 ** attempt;
    if (wait > MAX_WAIT) throw new HttpError(response.status, url);
    await sleep(wait);
  }
}

/** Esegue i lavori con un massimo di richieste contemporanee. */
export async function pool<T, R>(items: T[], size: number, job: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await job(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return results;
}

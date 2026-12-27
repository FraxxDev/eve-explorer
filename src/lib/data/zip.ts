/** Legge singoli file da uno ZIP remoto scaricando solo gli intervalli necessari. */

export interface ZipEntry {
  offset: number;
  compressedSize: number;
  method: number;
}

async function range(url: string, start: number, end: number): Promise<Response> {
  const response = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
  if (response.status !== 206) throw new Error(`Download parziale non disponibile (HTTP ${response.status})`);
  return response;
}

export class RemoteZip {
  readonly entries: Map<string, ZipEntry>;
  private readonly url: string;

  private constructor(url: string, entries: Map<string, ZipEntry>) {
    this.url = url;
    this.entries = entries;
  }

  static async open(url: string): Promise<RemoteZip> {
    const probe = await range(url, 0, 0);
    const size = Number(probe.headers.get('Content-Range')?.split('/')[1]);
    if (!size) throw new Error('Dimensione dell\'archivio sconosciuta');
    const tailStart = Math.max(0, size - 65_557);
    const tail = new DataView(await (await range(url, tailStart, size - 1)).arrayBuffer());
    let end = tail.byteLength - 22;
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('Archivio non valido');
    const directorySize = tail.getUint32(end + 12, true);
    const directoryStart = tail.getUint32(end + 16, true);
    const directory = await (await range(url, directoryStart, directoryStart + directorySize - 1)).arrayBuffer();
    return new RemoteZip(url, RemoteZip.parse(directory));
  }

  private static parse(buffer: ArrayBuffer): Map<string, ZipEntry> {
    const view = new DataView(buffer);
    const entries = new Map<string, ZipEntry>();
    for (let at = 0; at + 46 <= view.byteLength && view.getUint32(at, true) === 0x02014b50; ) {
      const nameLength = view.getUint16(at + 28, true);
      const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
      entries.set(name, {
        method: view.getUint16(at + 10, true),
        compressedSize: view.getUint32(at + 20, true),
        offset: view.getUint32(at + 42, true),
      });
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return entries;
  }

  /** Flusso decompresso di un file. `onBytes` riceve i byte scaricati. */
  async stream(name: string, onBytes?: (count: number) => void): Promise<ReadableStream<Uint8Array>> {
    const entry = this.entries.get(name);
    if (!entry) throw new Error(`${name} non è nell'archivio`);
    const header = new DataView(await (await range(this.url, entry.offset, entry.offset + 29)).arrayBuffer());
    const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    const body = (await range(this.url, start, start + entry.compressedSize - 1)).body!;
    const counted = body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        onBytes?.(chunk.byteLength);
        controller.enqueue(chunk);
      },
    }));
    return entry.method === 0 ? counted : counted.pipeThrough(new DecompressionStream('deflate-raw'));
  }
}

/** Interpreta un flusso JSONL riga per riga. */
export async function* jsonLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<any> {
  const reader = stream.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).getReader();
  let rest = '';
  for (;;) {
    const { value, done } = await reader.read();
    const parts = (rest + (value ?? '')).split('\n');
    rest = done ? '' : parts.pop()!;
    for (const line of parts) if (line) yield JSON.parse(line);
    if (done) return;
  }
}

/** Estrae un file da un archivio .tgz già scaricato. */
export async function fromTarball(body: ReadableStream<Uint8Array>, path: string): Promise<ArrayBuffer> {
  const plain = body.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>);
  const buffer = await new Response(plain as unknown as BodyInit).arrayBuffer();
  const text = (from: number, length: number) => new TextDecoder().decode(new Uint8Array(buffer, from, length)).replace(/\0.*$/s, '');
  for (let at = 0; at + 512 <= buffer.byteLength; ) {
    const name = text(at, 100);
    if (!name) break;
    const size = parseInt(text(at + 124, 12), 8);
    if (name === path) return buffer.slice(at + 512, at + 512 + size);
    at += 512 + Math.ceil(size / 512) * 512;
  }
  throw new Error(`${path} non trovato nel pacchetto`);
}

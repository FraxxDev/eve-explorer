/** Dati del Portafoglio, tenuti in memoria finché CCP non li rinnova. */
import { getJournal, getOrders, getTrades, type Access } from '../../lib/api/character.ts';
import { db } from '../../lib/db.ts';
import { mergeLedger, type Entry } from '../../lib/domain/wallet.ts';
import { remembered } from '../../lib/state/personal.svelte.ts';

const HOUR = 60 * 60_000;
const keyOf = (access: Access) => `ledger:${access.characterId}`;

export const loadOrders = remembered(20 * 60_000, getOrders);
export const loadTrades = remembered(HOUR, getTrades);

/** Movimenti conservati in questo browser: CCP ne tiene solo 30 giorni. */
export const loadLedger = remembered(HOUR, async (access): Promise<Entry[]> => {
  const saved = (await db.get<Entry[]>('cache', keyOf(access))) ?? [];
  const all = mergeLedger(saved, await getJournal(access));
  await db.set('cache', keyOf(access), all);
  return all;
});

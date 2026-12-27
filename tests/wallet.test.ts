import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '../src/lib/domain/market.ts';
import { beatenBy, categoryOf, mergeLedger, summarize, type Entry, type MyOrder } from '../src/lib/domain/wallet.ts';

const entry = (id: number, date: number, amount: number, type = 'market_transaction'): Entry => ({ id, date, amount, type });

test('categorie dei movimenti', () => {
  const cases = {
    market_transaction: 'market', market_escrow: 'escrow', transaction_tax: 'fees', brokers_fee: 'fees', bounty_prizes: 'bounties', npc_bounty_security_tax: 'bounties',
    agent_mission_reward: 'missions', contract_price: 'contracts', contract_brokers_fee: 'contracts', planetary_export_tax: 'planets', industry_job_tax: 'industry', manufacturing: 'industry',
    insurance: 'insurance', player_donation: 'transfers', jump_clone_activation_fee: 'travel', skill_purchase: 'skills', qualcosa_di_nuovo: 'other',
  };
  for (const [type, category] of Object.entries(cases)) assert.equal(categoryOf(type), category, type);
});

test('archivio: nessun doppione e i vecchi restano', () => {
  const merged = mergeLedger([entry(1, 10, 5), entry(2, 20, 5)], [entry(2, 20, 5), entry(3, 30, 5)]);
  assert.deepEqual(merged.map((e) => e.id), [3, 2, 1]);
});

test('entrate e uscite del periodo', () => {
  const s = summarize([entry(1, 1, 1000), entry(2, 10, 300), entry(3, 11, -100), entry(4, 12, -20, 'brokers_fee')], 10);
  assert.deepEqual([s.income, s.expenses], [300, 120]);
  assert.deepEqual(s.rows, [{ category: 'market', income: 300, expenses: 100 }, { category: 'fees', income: 0, expenses: 20 }]);
});

test('ordine superato solo nella stessa stazione e nel verso giusto', () => {
  const mine: MyOrder = { id: 1, type: 34, buy: false, price: 10, left: 1, total: 1, station: 1, region: 1, ends: 0, escrow: 0 };
  const other = (price: number, station = 1): Order => ({ price, station, volume: 1, minVolume: 1, systemId: 1, range: 'region' });
  assert.equal(beatenBy(mine, [other(10), other(12), other(5, 2)]), undefined);
  assert.equal(beatenBy(mine, [other(9), other(8)]), 8);
  assert.equal(beatenBy(mine, [other(9), other(8)], [mine, { ...mine, id: 2, price: 8 }]), 9, 'un proprio ordine non è un rivale');
  assert.equal(beatenBy({ ...mine, buy: true }, [other(9), other(11), other(12)]), 12);
});

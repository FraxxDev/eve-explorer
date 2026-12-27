import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildCatalogue, byName, groupsAbove, nameMatcher, visibleRows, type CatalogueItem, type GroupRow } from '../src/lib/domain/catalogue.ts';
import { bandOf, displaySecurity, StarGraph } from '../src/lib/domain/graph.ts';
import { afterMove, firstLeg, worthSwitching } from '../src/lib/domain/homing.ts';
import { acceptsAt, averageOver, isLowball, levels, parseCargo, salesTax, weeklyChange, type Order } from '../src/lib/domain/market.ts';
import { arrange, distanceAu, findLookout, type Spot } from '../src/lib/domain/orbit.ts';
import { planTours, travelCost } from '../src/lib/domain/planner.ts';
import { ambushes, assess, hasPirates, isCamped, killHeat, spreadHeat, type Kill, type RiskInput } from '../src/lib/domain/risk.ts';
import { brokerFee, groupsOf, listingFrom, orderings, planSale, type Offer } from '../src/lib/domain/selling.ts';
import { classifySite, parseSignatures } from '../src/lib/domain/sites.ts';

const graph = new StarGraph(JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')));
const at = (name: string) => graph.find(name)!.index;
const NOW = 1_800_000_000_000;
const kill = (over: Partial<Kill> = {}): Kill => ({ id: 1, time: NOW - 60_000, systemId: 1, victimShip: 587, attackers: 3, locationId: 50000001, value: 1, npc: false, ...over });
const calm: RiskInput = { band: 'null', activity: { jumps: 0, shipKills: 0, podKills: 0, npcKills: 0 }, kills: [], killsLoaded: true, gates: 3, playerSov: false, incursion: false, now: NOW };

test('sicurezza arrotondata come nel gioco', () => {
  assert.equal(displaySecurity(0.02), 0.1);
  assert.equal(bandOf(0.45), 'high');
  assert.equal(bandOf(0.44), 'low');
  assert.equal(bandOf(-0.3), 'null');
});

test('percorsi: Jita-Perimeter adiacenti, esclusioni rispettate', () => {
  assert.equal(graph.path(at('Jita'), at('Perimeter')).length, 2);
  const free = graph.path(at('Jita'), at('Amarr'));
  assert.ok(free.length > 5);
  const blocked = free[3];
  const detour = graph.path(at('Jita'), at('Amarr'), { costOf: (i) => (i === blocked ? Infinity : 1) });
  assert.ok(!detour.includes(blocked) && detour.length >= free.length);
});

test('i wormhole accorciano la rotta', () => {
  const from = at('Jita');
  const to = graph.systems.find((s) => s.region === 'Stain')!.index;
  const normal = graph.path(from, to).length;
  const thera = at('Thera');
  const hole = (a: number, b: number) => ({ from: a, to: b, signature: '', hoursLeft: 5, maxShip: '' });
  assert.equal(graph.path(from, to, { wormholes: [hole(from, thera), hole(thera, to)] }).length, 3);
  assert.ok(normal > 3);
});

test('rischio: calmo, kill recenti, camp e piloti manuali', () => {
  assert.equal(assess(calm).score, 100);
  const hot = assess({ ...calm, kills: [kill(), kill({ id: 2 })] });
  assert.ok(hot.campSuspected && hot.level === 'danger');
  assert.ok(assess({ ...calm, band: 'high', kills: [kill(), kill({ id: 2 })] }).score > hot.score);
  assert.equal(isCamped([kill({ npc: true }), kill({ npc: true })], NOW), false);
  assert.ok(assess({ ...calm, pilots: 3 }).score < 70);
  assert.ok(assess({ ...calm, kills: [kill({ time: NOW - 20 * 3_600_000 })] }).score > 95);
});

test('rischio NPC: i pirati ai gate sono un avviso, non togliono punti', () => {
  const HOUR = 3_600_000;
  const pirate = (over: Partial<Kill> = {}) => kill({ npc: true, pirates: true, ...over });
  assert.ok(hasPirates([{ corporation_id: 1000162 }]), 'Sansha indicati solo dalla corporazione');
  assert.ok(hasPirates([{ faction_id: 500010 }]), 'Guristas indicati dalla fazione');
  assert.ok(!hasPirates([{ faction_id: 500001 }, { corporation_id: 1000125 }, {}]), 'torretta Caldari e CONCORD');

  const warned = (kills: Kill[]) => assess({ ...calm, kills }).reasons.some((r) => r.text.includes('pirati NPC'));
  const ten = Array.from({ length: 10 }, (_, id) => pirate({ id }));
  assert.equal(assess({ ...calm, kills: ten }).score, 100, 'dieci piloti distratti non abbassano il punteggio');
  assert.ok(warned(ten), 'ma l\'avviso c\'è');
  assert.ok(!warned([pirate({ time: NOW - 9 * HOUR })]), 'dopo 8 ore sparisce');
  assert.ok(!warned([pirate({ locationId: 40000001 })]), 'lontano dai gate non si segnala');
  assert.ok(!warned([kill({ npc: true })]), 'NPC non pirati');
  assert.equal(ambushes([pirate(), kill(), pirate({ time: NOW - 9 * HOUR })], NOW).length, 1);
  assert.ok(!isCamped([pirate(), pirate({ id: 2 })], NOW), 'un camp è fatto da giocatori');
});

test('rischio NPC: le incursioni si aggirano fuori dall\'highsec', () => {
  assert.equal(assess({ ...calm, incursion: true }).level, 'danger');
  assert.equal(assess({ ...calm, incursion: true, band: 'high' }).score, 70);
  const from = at('Jita');
  const target = graph.systems.find((s) => s.region === 'Syndicate' && s.band === 'null')!.index;
  const road = (occupied: Set<number>) => graph.path(from, target, {
    costOf: (i) => travelCost(assess({ ...calm, band: graph.systems[i].band, incursion: occupied.has(i) }).score, graph.systems[i].band),
  });
  const usual = road(new Set());
  const avoidable = usual.slice(1, -1).filter((i) => graph.systems[i].band !== 'high' && graph.path(from, target, { costOf: (n) => (n === i ? Infinity : 1) }).length <= usual.length + 5);
  assert.ok(avoidable.length > 0);
  for (const i of avoidable) assert.ok(!road(new Set([i])).includes(i), `passa ancora da ${graph.systems[i].name}`);
});

test('il pianificatore rispetta limiti ed esclusioni', () => {
  const options = { start: at('Jita'), maxJumps: 25, stops: 6, minScore: 60, avoid: new Set<number>(), wormholes: [] };
  const tours = planTours(graph, () => 90, options);
  assert.equal(tours.length, 3);
  for (const t of tours) {
    assert.ok(t.travelJumps <= 25);
    assert.equal(t.path[0], options.start);
    assert.equal(new Set(t.stops).size, t.stops.length);
    assert.ok(t.stops.every((i) => graph.systems[i].band === 'null' && t.path.includes(i)));
    for (let i = 1; i < t.path.length; i++) assert.ok(graph.neighbours[t.path[i - 1]].includes(t.path[i]));
  }
  const avoid = new Set([tours[0].entry]);
  assert.ok(planTours(graph, () => 90, { ...options, avoid }).every((t) => !t.path.includes(tours[0].entry)));
  assert.equal(planTours(graph, () => 10, options).length, 0);
});

test('le kill vicine abbassano il punteggio, sempre meno con la distanza', () => {
  const hot = at('Jita');
  const near = spreadHeat(graph, new Map([[hot, killHeat([kill()], calm.activity, NOW)]]));
  const ring = (hops: number) => graph.systems.find((s) => graph.path(hot, s.index).length === hops + 1)!.index;
  const scores = [1, 2, 3, 4].map((hops) => assess({ ...calm, nearby: near.get(ring(hops)) }).score);
  assert.ok(scores[0] < scores[1] && scores[1] < scores[2] && scores[2] < scores[3]);
  assert.equal(scores[3], 100);
  assert.equal(near.has(hot), false);
});

test('il ritorno parte dall\'ultima tappa, usa solo i gate e aggira i pericoli', () => {
  const start = at('Jita');
  const options = { start, maxJumps: 25, stops: 4, minScore: 60, avoid: new Set<number>(), wormholes: [], returnTrip: true };
  const [tour] = planTours(graph, () => 90, options);
  assert.equal(tour.path.at(-1), start);
  assert.equal(tour.path.at(-1 - tour.returnJumps), tour.stops.at(-1));
  const back = tour.path.slice(-tour.returnJumps, -1);
  const blocked = back[Math.floor(back.length / 2)];
  const safer = planTours(graph, (i) => (i === blocked ? 5 : 90), options);
  assert.ok(safer.every((t) => !t.path.includes(blocked)));
  const far = graph.systems.find((s) => s.region === 'Stain')!.index;
  const hole = { from: start, to: far, signature: '', hoursLeft: 5, maxShip: '' };
  for (const t of planTours(graph, () => 90, { ...options, wormholes: [hole] })) {
    const home = t.path.slice(-1 - t.returnJumps);
    for (let i = 1; i < home.length; i++) assert.ok(graph.neighbours[home[i - 1]].includes(home[i]));
  }
});

test('mercato: raggio, tasse, trappole', () => {
  const order = (o: Partial<Order>): Order => ({ price: 10, volume: 5, minVolume: 1, station: 1, systemId: 1, range: 'station', ...o });
  assert.equal(acceptsAt(order({ range: '5', station: 9, systemId: 9 }), 1, 1, () => 5), true);
  assert.equal(acceptsAt(order({ range: '5', station: 9, systemId: 9 }), 1, 1, () => 6), false);
  assert.ok(Math.abs(salesTax(5) - 0.03375) < 1e-9);
  assert.ok(isLowball(564_000, 428_000_000));
});

test('cargo incollato dal gioco', () => {
  const ids: Record<string, number> = { 'Logic Circuit': 1, 'Heron': 2, 'Zero Point Condensate': 3 };
  const { lines, skipped } = parseCargo('Logic Circuit\t1.234\tSalvage\nHeron\nZero Point Condensate x 10\nLogic Circuit\t6\nBoh\t3', (n) => ids[n]);
  assert.deepEqual(lines.map((l) => [l.typeId, l.quantity]), [[1, 1240], [2, 1], [3, 10]]);
  assert.deepEqual(skipped.unknown, ['Boh']);
});

test('elenco del gioco: distingue ciò che non si può vendere e perché', () => {
  const ids: Record<string, number> = { 'Miner I': 1, 'Algos Blueprint': 2, 'Tritanium': 3 };
  const row = (name: string, quantity: string, group: string) => [name, quantity, group, '', '', '5 m3', '1,00 ISK'].join('\t');
  const text = [
    row('Tritanium', '30.000', 'Mineral'), row('Miner I', '', 'Mining Laser'), row('Miner I', '2', 'Mining Laser'),
    row('Algos Blueprint', '', 'Destroyer Blueprint'), row('Algos Blueprint', '1', 'Destroyer Blueprint'),
    row('Nave di prova', '', 'Cruiser'), row('Radioactive Waste', '10', 'Radioactive'), row('Radioactive Waste', '3', 'Radioactive'),
  ].join('\r\n');
  const { lines, skipped, assembled, rows } = parseCargo(text, (n) => ids[n], (g) => g === 'Cruiser');
  assert.deepEqual(lines.map((l) => [l.typeId, l.quantity]), [[3, 30_000], [1, 3], [2, 1]]);
  assert.deepEqual(skipped, { blueprint: ['Algos Blueprint'], ship: ['Nave di prova'], offmarket: ['Radioactive Waste'], unknown: [] });
  assert.deepEqual(assembled, ['Miner I']);
  assert.equal(rows, 8);
});

test('interno del sistema: nessun oggetto sovrapposto o fuori dal disegno', () => {
  const interiors = JSON.parse(readFileSync(new URL('../public/data/interiors.json', import.meta.url), 'utf8'));
  assert.equal(distanceAu([0, 0, 0], [300, 0, 400]), 5);
  for (const s of graph.systems) {
    const { planets, gates, stations } = interiors[s.id];
    assert.deepEqual(new Set(gates.map((g: number[]) => graph.get(g[1])?.index)), new Set(graph.neighbours[s.index]), s.name);
    const spots: Spot[] = [...planets, ...gates, ...stations.slice(0, 4)].map((o: number[]) => o.slice(2) as unknown as Spot);
    const placed = arrange(spots, 200, 20);
    for (const [i, a] of placed.entries()) {
      assert.ok(Math.hypot(a.x, a.y) < 201, s.name);
      for (const b of placed.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 9, s.name);
    }
  }
});

test('controllo di un gate: il pianeta più vicino, solo se lo scanner arriva', () => {
  const [far, near] = [{ spot: [0, 0, 0] as Spot }, { spot: [4000, 0, 0] as Spot }];
  assert.equal(findLookout([far, near], [4010, 0, 0]), near);
  assert.equal(findLookout([far], [4010, 0, 0]), undefined);
  assert.equal(findLookout([], [0, 0, 0]), undefined);
});

test('cambio di sistema: segue la rotta, la riprende da vicino, altrimenti torna a casa', () => {
  const move = { remaining: [1, 2, 3], stops: [3], here: 9, following: true, safe: false, hopsTo: () => -1 };
  assert.equal(afterMove({ ...move, here: 2 }), 'keep');
  assert.equal(afterMove({ ...move, hopsTo: (i) => (i === 2 ? 4 : -1) }), 'rejoin');
  assert.equal(afterMove(move), 'home');
  // Senza tappe rimaste non c'è un giro da riprendere.
  assert.equal(afterMove({ ...move, stops: [], hopsTo: () => 1 }), 'home');
  // Un giro pianificato da un altro punto e mai iniziato non viene sostituito.
  assert.equal(afterMove({ ...move, following: false }), 'keep');
  assert.equal(afterMove({ ...move, remaining: [], following: false }), 'home');
  assert.equal(afterMove({ ...move, remaining: [], following: false, safe: true }), 'keep');
  assert.equal(afterMove({ ...move, remaining: [3], safe: true }), 'keep');
  assert.ok(worthSwitching(100, 70) && !worthSwitching(100, 95));
});

test('waypoint: mai due volte lo stesso sistema nello stesso invio', () => {
  assert.deepEqual(firstLeg([1, 2, 3, 4, 3, 2, 1]), [2, 3, 4]);
  assert.deepEqual(firstLeg([4, 3, 2, 1]), [3, 2, 1]);
  assert.deepEqual(firstLeg([1, 2, 1]), [2]);
  assert.deepEqual(firstLeg([1]), []);
});

test('costo del viaggio: in highsec il pericolo pesa pochissimo', () => {
  assert.equal(travelCost(100, 'low'), 1);
  assert.ok(travelCost(0, 'high') < 3 && travelCost(0, 'low') > 40);
});

test('siti riconosciuti dal nome', () => {
  assert.equal(classifySite('Ruined Sansha Crystal Quarry').verdict, 'go');
  assert.equal(classifySite('Central Guristas Survey Site').verdict, 'go');
  assert.equal(classifySite('Superior Sleeper Cache').verdict, 'avoid');
  assert.equal(classifySite('Standard Covert Research Facility').verdict, 'avoid');
  assert.equal(classifySite('Forgotten Perimeter Coronation Platform').verdict, 'avoid');
  assert.equal(classifySite('Detected Ruined Angel Monument Site').verdict, 'care');
  assert.equal(classifySite('Sansha Hideaway').verdict, 'unknown');
  const [sig] = parseSignatures('ABC-123\tCosmic Signature\tRelic Site\tRuined Sansha Monument Site\t100,0%\t5 AU');
  assert.equal(sig.id, 'ABC-123');
  assert.equal(sig.info?.verdict, 'go');
});

test('mercato: livelli di prezzo, medie e variazione settimanale', () => {
  const order = (price: number, volume: number): Order => ({ price, volume, minVolume: 1, station: 1, systemId: 1, range: 'station' });
  const orders = [order(5, 1), order(3, 2), order(5, 4)];
  assert.deepEqual(levels(orders, 'sell'), [{ price: 3, volume: 2 }, { price: 5, volume: 5 }]);
  assert.equal(levels(orders, 'buy')[0].price, 5);
  const days = Array.from({ length: 14 }, (_, i) => ({ day: i * 86_400_000, average: i < 7 ? 100 : 110, highest: 0, lowest: 0, volume: 10 }));
  assert.equal(averageOver(days, 7), 110);
  assert.ok(Math.abs(weeklyChange(days)! - 0.1) < 1e-9);
  assert.equal(weeklyChange(days.slice(0, 5)), undefined);
  assert.equal(averageOver([], 7), undefined);
});

test('catalogo: categorie come nel gioco, filtri e rami vuoti tolti', () => {
  const groups: GroupRow[] = [[1, 'Ships', 0], [2, 'Frigates', 1], [3, 'Skills', 0]];
  const items: CatalogueItem[] = [{ id: 10, name: 'Heron', group: 2, meta: 1 }, { id: 11, name: 'Buzzard', group: 2, meta: 2 }, { id: 12, name: 'Hacking', group: 3 }];
  const all = buildCatalogue(groups, items);
  assert.deepEqual(all.map((b) => [b.name, b.total]), [['Ships', 2], ['Skills', 1]]);
  assert.deepEqual(all[0].children[0].items.map((i) => i.name), ['Buzzard', 'Heron']);
  assert.deepEqual(buildCatalogue(groups, items, (i) => i.meta === 2).map((b) => b.total), [1]);
  assert.deepEqual(visibleRows(all, (id) => id < 3).map((r) => r.key), ['g1', 'g2', 'i11', 'i10', 'g3']);
  assert.deepEqual(groupsAbove(groups, 2), [2, 1]);
  assert.ok(nameMatcher('probe core')('Core Scanner Probe I') && !nameMatcher('probe combat')('Core Scanner Probe I'));
  assert.ok(byName({ id: 1, name: 'Rig 2', group: 1 }, { id: 2, name: 'Rig 10', group: 1 }) < 0);
});

test('catalogo reale: ogni oggetto del mercato ha la sua categoria', () => {
  const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}.json`, import.meta.url), 'utf8'));
  const market: [number, string, number, number][] = read('market');
  const total = buildCatalogue(read('tree'), market.map(([id, name, , group]) => ({ id, name, group }))).reduce((sum, b) => sum + b.total, 0);
  assert.equal(total, market.length);
});

const buyOrder = (price: number, volume: number, minVolume = 1): Order => ({ price, volume, minVolume, station: 1, systemId: 1, range: 'station' });

test('vendita: prima chi offre di più, il resto al prezzo successivo', () => {
  const fees = { tax: 0.075, broker: brokerFee(0) };
  const offer: Offer = { market: 'rens', buyers: [buyOrder(8000, 1e6), buyOrder(12000, 249_000)] };
  const now = planSale(300_000, [offer], fees, 0);
  assert.deepEqual(now.steps.map((s) => [s.price, s.amount]), [[12000, 249_000], [8000, 51_000]]);
  assert.ok(Math.abs(now.net - (249_000 * 12000 + 51_000 * 8000) * 0.925) < 1);
  // Un ordine a 10000 rende più di chi offre 8000, ma meno di chi offre 12000.
  const listed = planSale(300_000, [{ ...offer, listing: { price: 10_000, daily: 10_000 } }], fees, 3);
  assert.deepEqual(listed.steps.map((s) => [s.how, s.amount]), [['now', 249_000], ['order', 30_000], ['now', 21_000]]);
  assert.equal(listed.steps[1].days, 3);
  assert.ok(Math.abs(listed.steps[1].net - 30_000 * 10_000 * 0.895) < 1);
});

test('vendita: commissione minima, quantità minime e ordini validi in più stazioni', () => {
  const fees = { tax: 0.075, broker: brokerFee(5) };
  assert.ok(Math.abs(fees.broker - 0.015) < 1e-9);
  assert.equal(planSale(1, [{ market: 'a', buyers: [buyOrder(50, 1)], listing: { price: 60, daily: 9 } }], fees, 1).steps[0].how, 'now');
  assert.equal(planSale(3, [{ market: 'a', buyers: [buyOrder(50, 100, 10)] }], fees, 0).sold, 0);
  const shared = buyOrder(50, 5);
  assert.equal(planSale(10, [{ market: 'a', buyers: [shared] }, { market: 'b', buyers: [shared] }], fees, 0).sold, 5);
});

test('ordine di vendita: prezzo e richiesta dagli ultimi giorni', () => {
  const day = (ago: number, highest: number, volume: number) => ({ day: NOW - ago * 86_400_000, average: highest, highest, lowest: 1, volume });
  const history = [day(300, 9999, 1e9), day(3, 100, 700), day(2, 500, 700), day(1, 110, 0), day(4, 90, 0), day(5, 95, 1400)];
  assert.deepEqual(listingFrom(history, undefined, NOW), { price: 100, daily: 40 });
  assert.equal(listingFrom(history, 80, NOW)!.price, 80);
  assert.equal(listingFrom([day(300, 10, 10)], 80, NOW), undefined);
  assert.equal(groupsOf([1, 2, 3], 2).length, 6);
  assert.equal(orderings([1, 2, 3]).length, 6);
});

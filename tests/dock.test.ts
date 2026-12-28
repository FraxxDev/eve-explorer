import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contain, float, GAP, insert, moveDivider, reconcile, resetDivider, resizeFloat, share, slotNear, snapMove, solve, take, type DockColumn, type DockLayout, type DockView, type PanelRules } from '../src/lib/domain/dock.ts';

const RULES: Record<string, PanelRules> = { prezzi: { fit: true } };
const COLUMNS: DockColumn[] = [{ width: 300, panels: [{ id: 'catalogo' }, { id: 'osservati' }] }, { panels: [{ id: 'prezzi' }, { id: 'grafico' }] }, { width: 360, panels: [{ id: 'calcolo' }] }];
const start = (): DockLayout => ({ columns: COLUMNS, floats: {}, hidden: [] });
const view = (over: Partial<DockView> = {}): DockView => ({ width: 1300, height: 700, rules: (id) => RULES[id] ?? {}, natural: () => 200, present: () => true, ...over });
const isFit = (id: string) => !!RULES[id]?.fit;

test('schede: lo spazio si divide senza buchi né sovrapposizioni', () => {
  const { panels, height } = solve(start(), view());
  assert.deepEqual(panels.get('catalogo'), { x: 0, y: 0, w: 300, h: 346 });
  assert.deepEqual(panels.get('prezzi'), { x: 308, y: 0, w: 624, h: 200 });
  assert.deepEqual(panels.get('grafico'), { x: 308, y: 208, w: 624, h: 492 });
  assert.deepEqual(panels.get('calcolo'), { x: 940, y: 0, w: 360, h: 700 });
  assert.equal(height, 700);
});

test('schede: se lo spazio manca si stringono, poi la pagina scorre', () => {
  assert.deepEqual(share([{ size: 300, min: 220, grow: 1 }, { min: 320, grow: 1 }, { size: 360, min: 220, grow: 1 }], 860, true).map(Math.round), [256, 320, 284]);
  assert.equal(solve(start(), view({ height: 200 })).height, 120 + GAP + 120);
  // Senza nessuno che si adatta, la più grande riempie.
  assert.deepEqual(share([{ size: 100, min: 50, grow: 1 }, { size: 200, min: 50, grow: 1 }], 500, true), [100, 400]);
  assert.deepEqual(share([{ size: 100, min: 50, grow: 1 }], 500, false), [100]);
});

test('schede: una nascosta lascia il posto alle altre', () => {
  const { panels } = solve(start(), view({ present: (id) => id !== 'calcolo' && id !== 'osservati' }));
  assert.equal(panels.get('grafico')!.w, 992);
  assert.equal(panels.get('catalogo')!.h, 700);
});

test('schede: ogni slot rimette la scheda dove indica', () => {
  const base = take(start(), 'calcolo');
  assert.equal(base.columns.length, 2);
  const solved = solve(base, view());
  const between = slotNear(solved, 150, 350)!;
  assert.deepEqual(between, { column: 0, index: 1 });
  assert.deepEqual(insert(base, 'calcolo', between, 360).columns[0].panels.map((p) => p.id), ['catalogo', 'calcolo', 'osservati']);
  const edge = slotNear(solved, 1295, 300)!;
  assert.deepEqual(insert(base, 'calcolo', edge, 360).columns, COLUMNS);
  assert.equal(slotNear(solved, 800, 480), undefined);
});

test('schede: gli slot saltano le schede assenti senza perderle', () => {
  const base = take(start(), 'calcolo');
  const solved = solve(base, view({ present: (id) => id !== 'catalogo' }));
  assert.deepEqual(insert(base, 'calcolo', slotNear(solved, 150, 2)!, 360).columns[0].panels.map((p) => p.id), ['catalogo', 'calcolo', 'osservati']);
});

test('schede: i bordi cambiano le misure e il doppio clic le azzera', () => {
  const { dividers } = solve(start(), view());
  const [side] = dividers.filter((d) => d.column === undefined);
  const wider = moveDivider(start(), side, 50, isFit);
  assert.deepEqual(wider.columns.map((c) => c.width), [350, undefined, 360]);
  assert.equal(moveDivider(start(), side, -500, isFit).columns[0].width, 220);
  assert.deepEqual(resetDivider(wider, side, COLUMNS).columns.map((c) => c.width), [300, undefined, 360]);
  const row = dividers.find((d) => d.column === 1)!;
  const taller = moveDivider(start(), row, 60, isFit);
  assert.deepEqual(taller.columns[1].panels, [{ id: 'prezzi', height: 260 }, { id: 'grafico' }]);
  assert.equal(solve(taller, view()).panels.get('grafico')!.h, 432);
  assert.deepEqual(resetDivider(taller, row, COLUMNS).columns, COLUMNS);
});

test('schede: la colonna trasparente tiene le sue schede in basso', () => {
  const columns: DockColumn[] = [{ width: 300, panels: [{ id: 'giro' }] }, { hole: true, top: 40, panels: [{ id: 'prezzi' }] }];
  const layout: DockLayout = { columns, floats: {}, hidden: [] };
  const solved = solve(layout, view());
  assert.deepEqual(solved.panels.get('prezzi'), { x: 308, y: 500, w: 992, h: 200 });
  assert.deepEqual(solved.hole, { x: 308, y: 0, w: 992, h: 700 });
  assert.equal(solve(take(layout, 'prezzi'), view()).hole!.w, 992);
});

test('schede libere: si agganciano ai bordi vicini e restano nella pagina', () => {
  const other = [{ x: 100, y: 100, w: 200, h: 200 }];
  assert.deepEqual(snapMove({ x: 312, y: 96, w: 300, h: 200 }, other, 1300, 700), { x: 308, y: 100, w: 300, h: 200 });
  assert.deepEqual(snapMove({ x: 700, y: 400, w: 300, h: 200 }, other, 1300, 700), { x: 700, y: 400, w: 300, h: 200 });
  assert.deepEqual(contain({ x: 1200, y: -50, w: 300, h: 900 }, 1300, 700), { x: 1000, y: 0, w: 300, h: 700 });
  assert.deepEqual(resizeFloat({ x: 400, y: 100, w: 300, h: 150 }, 'se', 20, 46, other, 1300, 700), { x: 400, y: 100, w: 320, h: 200 });
  assert.deepEqual(resizeFloat({ x: 400, y: 100, w: 300, h: 150 }, 'w', -88, 30, other, 1300, 700), { x: 308, y: 100, w: 392, h: 150 });
  assert.equal(resizeFloat({ x: 400, y: 100, w: 300, h: 150 }, 'w', 500, 0, other, 1300, 700).w, 240);
});

test('schede: una disposizione salvata sopravvive agli aggiornamenti', () => {
  const saved = float({ ...start(), hidden: ['osservati', 'vecchia'] }, 'calcolo', { x: 1, y: 2, w: 300, h: 300 });
  saved.columns = [{ panels: [{ id: 'grafico' }, { id: 'vecchia' }] }, { width: 300, panels: [{ id: 'catalogo' }] }];
  const now = reconcile(saved, COLUMNS);
  assert.deepEqual(now.columns.map((c) => c.panels.map((p) => p.id)), [['prezzi', 'grafico'], ['catalogo', 'osservati']]);
  assert.deepEqual([Object.keys(now.floats), now.hidden], [['calcolo'], ['osservati']]);
  assert.deepEqual(reconcile({ x: [1, 2] } as never, COLUMNS), start());
  assert.deepEqual(reconcile(undefined, COLUMNS), start());
  const older: DockLayout = { columns: [{ width: 300, panels: [{ id: 'osservati' }] }, { panels: [{ id: 'prezzi' }] }, { width: 360, panels: [{ id: 'calcolo' }] }], floats: {}, hidden: [] };
  assert.deepEqual(reconcile(older, COLUMNS).columns.map((c) => c.panels.map((p) => p.id)), [['catalogo', 'osservati'], ['prezzi', 'grafico'], ['calcolo']], 'una scheda nuova entra al suo posto');
});

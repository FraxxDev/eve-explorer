/** Fit in modifica e preset salvati nel browser. */
import type { Fit, FitItem, Slot, State } from '@eveshipfit/dogma-engine';
import { EXPLORER_HULLS, CORVETTE_HULLS } from '../../lib/config.ts';
import type { SlotKind } from '../../lib/data/types.ts';
import { db } from '../../lib/db.ts';
import { defaultFit, MWD_NAMES } from '../../lib/fitting/default-fit.ts';
import { cheapest } from '../../lib/fitting/pricing.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { notify } from '../../lib/state/notices.svelte.ts';
import { settings } from '../../lib/state/settings.svelte.ts';
import { t } from '../../lib/i18n/index.ts';

export interface Preset {
  id: string;
  fit: Fit;
  /** Quando è stato salvato qui o letto dal gioco. */
  updated: number;
  /** Identificativo nel gioco, se viene da lì e non è stato modificato. */
  gameId?: number;
}

export interface SlotRef {
  kind: SlotKind;
  index: number;
}

const FIRST_HULL = EXPLORER_HULLS[0];
const RECOMMENDED = new Set([...EXPLORER_HULLS, ...CORVETTE_HULLS]);
const isRack = (slot: Slot): slot is { type: SlotKind; index: number } => ['high', 'medium', 'low', 'rig'].includes(slot.type);

class Editor {
  fit = $state.raw<Fit>({ ship: { type_id: FIRST_HULL }, items: [] });
  presets = $state.raw<Preset[]>([]);
  /** Preset aperto, se il fit ne ha uno. */
  presetId = $state('');
  dirty = $state(false);
  slot = $state<SlotRef | undefined>();

  hull = $derived(game.hulls.get(this.fit.ship.type_id)!);
  cargo = $derived(this.fit.items.filter((i) => i.slot.type === 'cargo'));
  private loaded = false;
  private mwd = MWD_NAMES[0];

  async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    this.presets = sorted(await db.all<Preset>('fits'));
    const preferred = this.presets.find((p) => p.id === settings.defaultFit);
    if (preferred) this.open(preferred);
    else this.newFit(FIRST_HULL);
    await this.useCheapestMwd();
  }

  /** Nuovo fit: quello da exploration per le navi consigliate, vuoto per le altre. */
  newFit(hullId: number): void {
    const hull = game.hulls.get(hullId);
    if (!hull) return;
    this.replace(RECOMMENDED.has(hullId) ? defaultFit(hull, game.typeId, this.mwd) : { name: t.fit.newName(hull.name), ship: { type_id: hullId }, items: [] });
  }

  replace(fit: Fit): void {
    if (!game.hulls.has(fit.ship.type_id)) return notify(t.fit.unsupportedShip, 'warn');
    this.fit = fit;
    this.presetId = '';
    this.slot = undefined;
    this.dirty = false;
  }

  itemAt(kind: SlotKind, index: number): FitItem | undefined {
    return this.fit.items.find((i) => isRack(i.slot) && i.slot.type === kind && i.slot.index === index);
  }

  /** Monta un modulo nello slot indicato o nel primo libero. */
  addModule(typeId: number, target?: SlotRef): void {
    const module = game.modules.get(typeId);
    if (!module) return;
    const kind = module.slot;
    if (target && target.kind !== kind) return notify(t.fit.wrongSlot, 'warn');
    const index = target?.index ?? this.firstFree(kind);
    if (index === undefined) return notify(t.fit.noFreeSlot, 'warn');
    const passive = kind === 'low' || kind === 'rig';
    this.change([...this.without({ kind, index }), { type_id: typeId, slot: { type: kind, index }, state: passive ? 'online' : 'active' }]);
    this.slot = { kind, index };
  }

  removeSlot(ref: SlotRef): void {
    this.change(this.without(ref));
  }

  move(from: SlotRef, to: SlotRef): void {
    if (from.kind !== to.kind || from.index === to.index) return;
    this.change(this.fit.items.map((i) => {
      if (!isRack(i.slot) || i.slot.type !== from.kind) return i;
      if (i.slot.index === from.index) return { ...i, slot: { type: from.kind, index: to.index } };
      if (i.slot.index === to.index) return { ...i, slot: { type: from.kind, index: from.index } };
      return i;
    }));
    this.slot = to;
  }

  setCharge(ref: SlotRef, typeId: number | undefined): void {
    this.patch(ref, { charge: typeId ? { type_id: typeId } : undefined });
  }

  setState(ref: SlotRef, state: State): void {
    this.patch(ref, { state });
  }

  setCargo(typeId: number, quantity: number): void {
    const others = this.fit.items.filter((i) => i.slot.type !== 'cargo' || i.type_id !== typeId);
    this.change(quantity > 0 ? [...others, { type_id: typeId, slot: { type: 'cargo' }, quantity, state: 'offline' }] : others);
  }

  rename(name: string): void {
    this.fit = { ...this.fit, name: name.trim() || this.hull.name };
    this.dirty = true;
  }

  // --- Preset --------------------------------------------------------------

  open(preset: Preset): void {
    this.replace(preset.fit);
    this.presetId = preset.id;
  }

  async save(asNew = false): Promise<void> {
    const id = asNew || !this.presetId ? crypto.randomUUID() : this.presetId;
    if (asNew && this.presetId) this.fit = { ...this.fit, name: t.fit.copyName(this.fit.name!) };
    await this.store({ id, fit: this.fit, updated: Date.now() });
    this.presetId = id;
    this.dirty = false;
    notify(t.fit.presetSaved(this.fit.name!), 'good');
  }

  /** Copia un fit salvato nel gioco, aggiornando quello già importato. */
  async importFromGame(fit: Fit, gameId: number): Promise<void> {
    const same = (p: Preset) => p.gameId === undefined && JSON.stringify(p.fit) === JSON.stringify(fit);
    const known = this.presets.find((p) => p.gameId === gameId) ?? this.presets.find(same);
    await this.store({ id: known?.id ?? crypto.randomUUID(), fit, updated: Date.now(), gameId });
  }

  async remove(preset: Preset): Promise<void> {
    await db.delete('fits', preset.id);
    this.presets = this.presets.filter((p) => p.id !== preset.id);
    if (this.presetId === preset.id) this.presetId = '';
    if (settings.defaultFit === preset.id) settings.defaultFit = '';
  }

  private async store(preset: Preset): Promise<void> {
    await db.set('fits', preset.id, preset);
    this.presets = sorted([...this.presets.filter((p) => p.id !== preset.id), preset]);
  }

  private async useCheapestMwd(): Promise<void> {
    const ids = MWD_NAMES.flatMap((n) => game.typeId(n) ?? []);
    const best = await cheapest(ids).catch(() => undefined);
    if (best === undefined) return;
    this.mwd = game.typeName(best);
    const untouched = !this.presetId && !this.dirty && this.fit.items.some((i) => ids.includes(i.type_id));
    if (untouched) this.newFit(this.fit.ship.type_id);
  }

  private firstFree(kind: SlotKind): number | undefined {
    for (let i = 0; i < this.hull.slots[kind]; i++) if (!this.itemAt(kind, i)) return i;
    return undefined;
  }

  private without({ kind, index }: SlotRef): FitItem[] {
    return this.fit.items.filter((i) => !(isRack(i.slot) && i.slot.type === kind && i.slot.index === index));
  }

  private patch({ kind, index }: SlotRef, changes: Partial<FitItem>): void {
    this.change(this.fit.items.map((i) => (isRack(i.slot) && i.slot.type === kind && i.slot.index === index ? { ...i, ...changes } : i)));
  }

  private change(items: FitItem[]): void {
    this.fit = { ...this.fit, items };
    this.dirty = true;
  }
}

const sorted = (presets: Preset[]) => presets.sort((a, b) => (a.fit.name ?? '').localeCompare(b.fit.name ?? ''));

export const editor = new Editor();

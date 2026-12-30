/** Informazioni in tempo reale sui sistemi e punteggio di rischio. */
import { incursionSystems, playerSovereignty, systemActivity } from '../api/esi.ts';
import { hubConnections, stormReports } from '../api/evescout.ts';
import { followLiveKills, regionKills } from '../api/zkill.ts';
import { FIGHT_KILLS, fightsIn, type Fight } from '../domain/battles.ts';
import type { StarSystem, Wormhole } from '../domain/graph.ts';
import { assess, gearOf, killHeat, spreadHeat, type Activity, type Kill, type Nearby, type Risk } from '../domain/risk.ts';
import { holdings, type Holding } from '../domain/sovereignty.ts';
import { electricAreas, stormAreas, type StormEffect, type StormStrength } from '../domain/storms.ts';
import { game } from './game.svelte.ts';

const DAY = 86_400_000;
const QUIET: Activity = { jumps: 0, shipKills: 0, podKills: 0, npcKills: 0 };

class Intel {
  /** Cresce a ogni aggiornamento: chi legge i rischi dipende da questo valore. */
  version = $state(0);
  updated = $state(0);
  live = $state(false);
  pilots = $state<Record<number, number>>({});
  wormholes = $state.raw<Wormhole[]>([]);
  /** Tempeste che toccano ogni sistema, per indice. */
  storms = $state.raw<ReadonlyMap<number, StormEffect[]>>(new Map());
  /** Sistemi in cui il cloak non funziona. */
  electric = $state.raw<ReadonlyMap<number, StormStrength>>(new Map());
  /** Falso finché EVE-Scout non ha risposto almeno una volta: nessuna tempesta non vuol dire che non ce ne siano. */
  stormsKnown = $state(false);

  private activity: Record<number, Activity> = {};
  private owners: Record<number, number> = {};
  private incursions = new Set<number>();
  private kills = new Map<number, Map<number, Kill>>();
  private loadedRegions = new Set<number>();
  private risks = new Map<number, Risk>();
  private near?: Map<number, Nearby>;
  private fighting?: Map<number, Fight>;
  private listeners = new Set<(kill: Kill) => void>();

  async refresh(): Promise<void> {
    // Per conto suo: se EVE-Scout tarda o non risponde, traffico e kill arrivano lo stesso.
    const storms = this.refreshStorms();
    const [activity, owners, incursions] = await Promise.all([
      systemActivity(),
      playerSovereignty().catch(() => this.owners),
      incursionSystems().catch(() => [...this.incursions]),
    ]);
    this.activity = activity.systems;
    this.updated = activity.updated;
    this.owners = owners;
    this.incursions = new Set(incursions);
    this.changed();
    await storms;
  }

  /** Se la lettura non riesce restano le tempeste dell'ultima volta. */
  private async refreshStorms(): Promise<void> {
    const reports = await stormReports().catch(() => undefined);
    if (!reports) return;
    this.storms = stormAreas(game.graph, reports);
    this.electric = electricAreas(this.storms);
    this.stormsKnown = true;
    this.changed();
  }

  async refreshWormholes(): Promise<void> {
    const { graph } = game;
    this.wormholes = (await hubConnections()).flatMap((c): Wormhole[] => {
      const from = graph.get(c.systemId);
      const to = graph.get(c.hubId);
      return from && to ? [{ from: from.index, to: to.index, signature: c.signature, hoursLeft: c.hoursLeft, maxShip: c.maxShip }] : [];
    });
  }

  hasRegion = (id: number): boolean => this.loadedRegions.has(id);

  async loadRegion(id: number): Promise<void> {
    const kills = await regionKills(id);
    this.loadedRegions.add(id);
    kills.forEach((k) => this.store(k));
    this.changed();
  }

  /** Attiva il feed live; restituisce la funzione per spegnerlo. */
  startLive(): () => void {
    const controller = new AbortController();
    void followLiveKills((kill) => {
      this.store(kill);
      this.changed();
      if (!kill.npc) this.listeners.forEach((l) => l(kill));
    }, (live) => (this.live = live), controller.signal);
    return () => {
      controller.abort();
      this.live = false;
    };
  }

  onKill(listener: (kill: Kill) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setPilots(systemId: number, count: number | undefined): void {
    if (count === undefined) delete this.pilots[systemId];
    else this.pilots[systemId] = count;
    this.changed();
  }

  activityOf = (id: number): Activity => this.activity[id] ?? QUIET;
  ownerOf = (id: number): number | undefined => this.owners[id];
  /** Alleanze dalla più grande; vuoto finché CCP non ha risposto. */
  holdings = (): Holding[] => (void this.version, holdings(this.owners));
  killsIn = (id: number): Kill[] => [...(this.kills.get(id)?.values() ?? [])].sort((a, b) => b.time - a.time);

  riskOf(system: StarSystem): Risk {
    void this.version;
    let risk = this.risks.get(system.index);
    if (!risk) {
      risk = assess({
        band: system.band,
        activity: this.activityOf(system.id), kills: this.killsIn(system.id), killsLoaded: this.loadedRegions.has(system.regionId),
        gates: game.graph.neighbours[system.index].length, playerSov: system.id in this.owners, nearby: this.nearbyHeat().get(system.index),
        incursion: this.incursions.has(system.id), noCloak: this.electric.has(system.index), blind: system.regionId >= 11_000_000, pilots: this.pilots[system.id], now: Date.now(),
      });
      this.risks.set(system.index, risk);
    }
    return risk;
  }

  scoreOf = (index: number): number => this.riskOf(game.graph.systems[index]).score;

  /** Scontri in corso, per indice di sistema. */
  fightsNow(): ReadonlyMap<number, Fight> {
    void this.version;
    if (!this.fighting && game.graph) {
      const now = Date.now();
      this.fighting = new Map();
      for (const [id, list] of this.kills) {
        if (list.size < FIGHT_KILLS) continue;
        const system = game.graph.get(id);
        const [fight] = fightsIn(this.killsIn(id), now);
        if (system && fight?.ongoing) this.fighting.set(system.index, fight);
      }
    }
    return this.fighting ?? new Map();
  }

  /** Pericolo dai sistemi vicini, calcolato una volta per aggiornamento. */
  private nearbyHeat(): Map<number, Nearby> {
    if (!this.near) {
      const sources = new Map<number, Nearby>();
      const now = Date.now();
      for (const id of new Set([...Object.keys(this.activity).map(Number), ...this.kills.keys()])) {
        const system = game.graph.get(id);
        if (system) sources.set(system.index, killHeat(this.killsIn(id), this.activityOf(id), now));
      }
      this.near = spreadHeat(game.graph, sources);
    }
    return this.near;
  }

  private store(kill: Kill): void {
    if (Date.now() - kill.time > DAY) return;
    let list = this.kills.get(kill.systemId);
    if (!list) this.kills.set(kill.systemId, (list = new Map()));
    list.set(kill.id, kill.kit ? { ...kill, gear: gearOf(kill.kit, this.groupOf) } : kill);
  }

  /** Gruppo di una nave o di un modulo, come "Interdictor" o "Smart Bomb". */
  private groupOf = (type: number): string | undefined => game.hulls.get(type)?.group ?? game.modules.get(type)?.group;

  private changed(): void {
    this.risks.clear();
    this.near = undefined;
    this.fighting = undefined;
    this.version++;
  }
}

export const intel = new Intel();

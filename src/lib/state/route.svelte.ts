/** Rotta attiva, proposte del pianificatore e avanzamento. */
import { planTours, travelCost, type Tour } from '../domain/planner.ts';
import { game } from './game.svelte.ts';
import { intel } from './intel.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { settings } from './settings.svelte.ts';

/** Quante volte ripianificare: ogni proposta va confermata con le kill di tutte le regioni che attraversa. */
const REFINEMENTS = 10;
const MAX_REGIONS = 10;

class Route {
  path = $state.raw<number[]>([]);
  stops = $state.raw<number[]>([]);
  /** Posizione attuale lungo `path`. */
  progress = $state(0);
  done = $state.raw<ReadonlySet<number>>(new Set());
  tours = $state.raw<Tour[]>([]);
  selected = $state(-1);
  /** Dove tornare a fine giro, se il ritorno è compreso. */
  home = $state<number | undefined>();
  /** Punto di `path` in cui inizia il ritorno. */
  turn = $state(Infinity);
  planning = $state(false);
  status = $state('');

  remaining = $derived(this.path.slice(this.progress));
  next = $derived<number | undefined>(this.path[this.progress + 1]);

  async plan(): Promise<void> {
    const start = game.graph.get(settings.startSystem);
    if (!start || this.planning) return;
    this.planning = true;
    try {
      this.status = 'Leggo il traffico dell\'ultima ora…';
      await intel.refresh();
      if (settings.useWormholes) await intel.refreshWormholes();
      this.show(this.compute(start.index));
      const failed = new Set<number>();
      for (let round = 0; round < REFINEMENTS; round++) {
        const missing = this.regionsToCheck(this.tours).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
        if (!missing.length) break;
        this.status = `Controllo le kill delle 24 ore in ${missing.length} regioni…`;
        await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
        this.show(this.compute(start.index));
      }
      if (failed.size) notify(`zKillboard non risponde per ${failed.size} regioni: lì il punteggio usa solo i dati dell'ultima ora`, 'warn');
      if (!this.tours.length) {
        notify('Nessun giro con questi limiti: aumenta i salti o abbassa la sicurezza minima', 'warn');
      }
    } catch (error) {
      notifyError(error, 'Pianificazione');
    } finally {
      this.planning = false;
      this.status = '';
    }
  }

  private show(tours: Tour[]): void {
    this.tours = tours;
    if (tours.length) this.select(0);
    else this.clear();
  }

  select(i: number): void {
    const tour = this.tours[i];
    if (!tour) return;
    this.selected = i;
    this.home = tour.returnJumps ? tour.path[0] : undefined;
    this.set(tour.path, tour.stops, tour.path.length - 1 - tour.returnJumps);
  }

  /** Rotta manuale verso un sistema, pesata sul rischio. */
  goTo(index: number, from = this.position()): void {
    const path = from === undefined ? [] : game.graph.path(from, index, this.search());
    if (!path.length) return notify('Sistema non raggiungibile con le esclusioni attuali', 'warn');
    this.selected = -1;
    this.home = undefined;
    this.set(path, [index]);
  }

  /** Aggiunge una tappa in coda alla rotta attuale, prima dell'eventuale ritorno. */
  extend(index: number): void {
    const last = this.path.at(-1);
    if (last === undefined) return this.goTo(index);
    if (this.home !== undefined) {
      this.stops = [...this.stops, index];
      return this.reroute();
    }
    const leg = game.graph.path(last, index, this.search());
    if (leg.length < 2) return notify('Sistema non raggiungibile', 'warn');
    this.path = [...this.path, ...leg.slice(1)];
    this.stops = [...this.stops, index];
    this.selected = -1;
  }

  /** Ricalcola il resto della rotta mantenendo le tappe non ancora visitate. */
  reroute(): void {
    const here = this.path[this.progress];
    if (here === undefined) return;
    const left = this.stops.filter((s) => !this.done.has(s) && !settings.avoid.includes(game.graph.systems[s].id));
    let path = [here];
    const kept: number[] = [];
    for (const stop of left) {
      const leg = game.graph.path(path.at(-1)!, stop, this.search());
      if (!leg.length) continue;
      path = [...path, ...leg.slice(1)];
      kept.push(stop);
    }
    const outward = path.length - 1;
    if (this.home !== undefined) path = [...path, ...game.graph.path(path.at(-1)!, this.home, { ...this.search(), wormholes: [] }).slice(1)];
    this.set(path, kept, this.home === undefined ? undefined : outward);
  }

  /** Aggiorna l'avanzamento quando il pilota entra in un sistema. */
  arrive(index: number): void {
    const ahead = this.path.indexOf(index, this.progress);
    const at = ahead >= 0 ? ahead : this.path.indexOf(index);
    if (at < 0) return;
    this.progress = at;
  }

  toggleDone(index: number): void {
    const next = new Set(this.done);
    if (!next.delete(index)) next.add(index);
    this.done = next;
  }

  clear(): void {
    this.home = undefined;
    this.set([], []);
    this.selected = -1;
  }

  private set(path: number[], stops: number[], turn = Infinity): void {
    this.turn = turn;
    this.path = path;
    this.stops = stops;
    this.progress = 0;
    this.done = new Set();
  }

  private position(): number | undefined {
    return this.path[this.progress] ?? game.graph.get(settings.startSystem)?.index;
  }

  private avoided(): Set<number> {
    return new Set(settings.avoid.flatMap((id) => game.graph.get(id)?.index ?? []));
  }

  private search() {
    const avoid = this.avoided();
    return {
      costOf: (i: number) => (avoid.has(i) ? Infinity : travelCost(intel.scoreOf(i))),
      wormholes: settings.useWormholes ? intel.wormholes : [],
    };
  }

  private compute(start: number): Tour[] {
    return planTours(game.graph, intel.scoreOf, {
      start, maxJumps: settings.maxJumps, stops: settings.stops, minScore: settings.minScore,
      avoid: this.avoided(), wormholes: settings.useWormholes ? intel.wormholes : [],
      returnTrip: settings.returnTrip,
    });
  }

  private regionsToCheck(tours: Tour[]): number[] {
    const { systems } = game.graph;
    return [...new Set(tours.flatMap((t) => t.path.map((i) => systems[i])).filter((s) => s.regionId < 11_000_000).map((s) => s.regionId))];
  }
}

export const route = new Route();

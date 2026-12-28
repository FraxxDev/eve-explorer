/** Rotta attiva, proposte del pianificatore e avanzamento. */
import { t } from '../i18n/index.ts';
import { afterMove, autopilotGoal, gameCost, joinedBy, worthSwitching, type LegOptions } from '../domain/homing.ts';
import { planTours, repave, roadCost, stormCost, type PlannerOptions, type RoadStyle, type StormChoice, type Tour, type Variety } from '../domain/planner.ts';
import { game } from './game.svelte.ts';
import { intel } from './intel.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { settings } from './settings.svelte.ts';
import { forgetVisit, markVisited, visitedIndexes } from './visits.ts';

/** Quante volte ripianificare: ogni proposta va confermata con le kill di tutte le regioni che attraversa. */
const REFINEMENTS = 10;
const MAX_REGIONS = 10;
const HOME_REFINEMENTS = 4;
/** Ricerche ricordate per non riproporre le stesse zone. */
const SEEN_SEARCHES = 8;
/** Oltre questa distanza un sistema non è più "vicino" alla rotta. */
const NEARBY = 5;
/** Peso in più di ogni salto verso casa: a rischio quasi uguale vince la strada più corta. */
const HOME_JUMP = 0.25;

class Route {
  path = $state.raw<number[]>([]);
  /** Rotta decisa dall'app o dall'utente: resta la stessa quando l'autopilota del gioco passa da un'altra strada. */
  trip = $state.raw<number[]>([]);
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
  /** L'attesa in corso è la ricerca di un giro, non il controllo di una rotta. */
  touring = $state(false);
  status = $state('');

  /** Numero dell'ultima verifica avviata: solo quella chiude l'attesa. */
  private verifying = 0;

  remaining = $derived(this.path.slice(this.progress));
  next = $derived<number | undefined>(this.path[this.progress + 1]);

  async plan(): Promise<void> {
    const start = game.graph.get(settings.startSystem);
    if (!start || this.planning) return;
    this.planning = this.touring = true;
    const variety = settings.varyTours ? { seed: Math.floor(Math.random() * 2 ** 31), seen: settings.seenTours } : undefined;
    try {
      this.status = t.route.readingTraffic;
      await intel.refresh();
      if (settings.useWormholes) await intel.refreshWormholes();
      this.show(this.compute(start.index, variety));
      const failed = new Set<number>();
      for (let round = 0; round < REFINEMENTS; round++) {
        const missing = this.regionsToCheck(this.tours).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
        if (!missing.length) break;
        this.status = t.route.checkingRegions(missing.length);
        await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
        this.show(this.compute(start.index, variety));
      }
      if (variety && this.tours.length) settings.seenTours = [this.tours.map(({ region, gate, first }) => ({ region, gate, first })), ...settings.seenTours].slice(0, SEEN_SEARCHES);
      if (failed.size) notify(t.route.failedRegions(failed.size), 'warn');
      if (!this.tours.length) {
        notify(t.route.noTours(visitedIndexes().size > 0), 'warn');
      }
    } catch (error) {
      notifyError(error, t.route.planning);
    } finally {
      this.planning = this.touring = false;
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

  /** Rotta manuale verso un sistema. Parte sempre dalla Partenza scelta, anche se c'è già un'altra rotta. */
  goTo(index: number, from = game.graph.get(settings.startSystem)?.index): void {
    if (from === index) return notify(t.route.sameStart(game.graph.systems[index].name));
    const path = from === undefined ? [] : game.graph.path(from, index, this.search());
    if (!path.length) return notify(t.route.unreachableAvoid, 'warn');
    this.selected = -1;
    this.home = undefined;
    this.set(path, [index]);
    void this.verify();
  }

  /** Aggiunge una tappa in coda alla rotta attuale, prima dell'eventuale ritorno. */
  extend(index: number): void {
    const last = this.path.at(-1);
    if (last === undefined) return this.goTo(index);
    if (this.home !== undefined) {
      this.stops = [...this.stops, index];
      return this.recheck();
    }
    const leg = game.graph.path(last, index, this.search());
    if (leg.length < 2) return notify(t.route.unreachable, 'warn');
    this.path = this.trip = [...this.path, ...leg.slice(1)];
    this.stops = [...this.stops, index];
    this.selected = -1;
    void this.verify();
  }

  /** Cambia tipo di strada e ricalcola subito i giri proposti e la rotta attiva, con le stesse tappe. */
  changeRoads(roads: RoadStyle): void {
    if (roads === settings.roads) return;
    settings.roads = roads;
    const options = this.options(this.path[0] ?? 0);
    this.tours = this.tours.map((tour) => repave(game.graph, intel.scoreOf, options, tour) ?? tour);
    if (!this.path.length) return;
    // Un giro già iniziato riparte da dove sei, senza le tappe passate.
    if (this.selected >= 0 && !this.progress && !this.done.size) {
      this.select(this.selected);
      void this.verify();
    } else this.recheck();
  }

  /** Ricalcola con i rischi attuali. */
  recheck(): void {
    this.reroute();
    void this.verify();
  }

  /**
   * Scarica le kill delle 24 ore lungo la rotta e la ricalcola: con i soli dati dell'ultima ora
   * un gate camp sembra meno pericoloso di quanto è.
   */
  private async verify(): Promise<void> {
    const failed = new Set<number>();
    const run = ++this.verifying;
    this.planning = true;
    try {
      for (let round = 0; round < HOME_REFINEMENTS; round++) {
        const { path, trip } = this;
        const missing = this.regionsOf(path).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
        if (!missing.length) break;
        this.status = t.route.checkingRoute;
        await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
        // Nel frattempo la rotta può essere cambiata.
        if (this.path !== path) return;
        this.reroute();
        if (this.path.length === path.length && this.path.every((s, i) => s === path[i])) [this.path, this.trip] = [path, trip];
      }
      if (failed.size) notify(t.route.failedRegions(failed.size), 'warn');
    } finally {
      if (run === this.verifying) {
        this.planning = false;
        this.status = '';
      }
    }
  }

  /** Tappe non ancora superate; una appena aggiunta non è ancora sulla rotta. */
  private get ahead(): number[] {
    return this.stops.filter((s) => {
      const at = this.path.indexOf(s);
      return at < 0 || at >= this.progress;
    });
  }

  /** Ricalcola il resto della rotta mantenendo le tappe non ancora visitate. */
  reroute(here = this.path[this.progress], stops = this.ahead): void {
    if (here === undefined) return;
    const left = stops.filter((s) => !this.done.has(s) && !settings.avoid.includes(game.graph.systems[s].id));
    let path = [here];
    const kept: number[] = [];
    for (const stop of left) {
      const leg = game.graph.path(path.at(-1)!, stop, this.search());
      if (!leg.length) continue;
      path = [...path, ...leg.slice(1)];
      kept.push(stop);
    }
    const outward = path.length - 1;
    if (this.home !== undefined) path = [...path, ...this.pathHome(path.at(-1)!, this.home).slice(1)];
    this.set(path, kept, this.home === undefined ? undefined : outward);
  }

  /** Aggiorna l'avanzamento quando il pilota entra in un sistema. */
  arrive(index: number): void {
    const ahead = this.path.indexOf(index, this.progress);
    const at = ahead >= 0 ? ahead : this.path.indexOf(index);
    if (at >= 0) this.moveTo(at);
  }

  /** Porta l'avanzamento a un punto della rotta; se è una tappa la ricorda come visitata. */
  moveTo(at: number): void {
    this.progress = at;
    if (settings.visitMode === 'auto' && this.stops.includes(this.path[at])) markVisited(game.graph.systems[this.path[at]].id);
  }

  /** Quali tratti lasciare all'autopilota; undefined se l'utente vuole un waypoint per sistema. */
  get auto(): LegOptions | undefined {
    if (settings.autopilot === 'none') return undefined;
    return { joined: joinedBy(game.graph, settings.autopilot), stops: new Set(this.stops.filter((s) => !this.done.has(s))) };
  }

  /**
   * Con l'autopilota la strada verso la destinazione la sceglie il gioco: se passa da un'altra parte, la rotta
   * si adatta e la destinazione resta quella. Falso se non è questo il caso.
   */
  private detour(here: number, previous?: number): boolean {
    const { auto, remaining, progress } = this;
    if (!auto || previous === undefined || remaining.includes(here) || !this.path.includes(previous)) return false;
    const goal = autopilotGoal(remaining, auto);
    if (!goal) return false;
    const way = game.graph.path(here, remaining[goal], { costOf: gameCost(game.graph, settings.autopilot) });
    if (!way.length) return false;
    const before = this.path.slice(0, progress + 1);
    this.turn += way.length - goal;
    this.path = [...before, ...way, ...remaining.slice(goal + 1)];
    this.progress = before.length;
    return true;
  }

  /** Reagisce a un cambio di sistema: segue la rotta, la riprende o prepara il ritorno. */
  follow(here: number, previous?: number): void {
    this.arrive(here);
    if (this.detour(here, previous) || !settings.autoHome) return;
    const near = game.graph.explore(here, { maxHops: NEARBY });
    const stops = this.stops.filter((s) => !this.done.has(s) && this.remaining.includes(s));
    const next = afterMove({
      remaining: this.remaining, stops, here, following: previous !== undefined && this.path.includes(previous),
      safe: game.graph.systems[here].band === 'high', hopsTo: (i) => near.hops[i],
    });
    if (next === 'rejoin') {
      this.reroute(here, stops);
      notify(t.route.offRoute);
    } else if (next === 'home') void this.goHome(here);
    else this.review();
  }

  /** Strada più sicura verso casa da `from`, controllando le kill delle regioni che attraversa. */
  async goHome(from: number): Promise<void> {
    const home = game.graph.get(settings.homeSystem);
    if (!home || this.planning) return;
    if (from === home.index) return notify(t.route.alreadyHome(home.name));
    const failed = new Set<number>();
    this.planning = true;
    try {
      for (let round = 0; round < HOME_REFINEMENTS; round++) {
        const path = this.pathHome(from, home.index);
        if (!path.length) return notify(t.route.noWayHome, 'warn');
        this.selected = -1;
        this.home = home.index;
        this.set(path, [], 0);
        const missing = this.regionsOf(path).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
        if (!missing.length) break;
        this.status = t.route.checkingHome(home.name);
        await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
        // Nel frattempo la rotta può essere cambiata, o il pilota può aver saltato.
        if (this.path !== path) return;
        from = path[this.progress];
      }
      const jumps = this.remaining.length - 1;
      const shortest = game.graph.path(from, home.index).length - 1;
      notify(t.route.returnHome(home.name, jumps, settings.roads === 'fast' ? jumps : shortest), 'good');
      if (failed.size) notify(t.route.failedRegions(failed.size), 'warn');
    } finally {
      this.planning = false;
      this.status = '';
    }
  }

  /** Sulla via del ritorno passa a una strada nettamente più sicura, se nel frattempo ce n'è una. */
  review(): void {
    const here = this.path[this.progress];
    if (!settings.autoHome || settings.roads === 'fast' || this.planning || this.home === undefined || here === undefined || this.progress < this.turn) return;
    // Fino a casa guida l'autopilota: la strada la decide il gioco, e reinviarla lo fermerebbe soltanto.
    if (this.auto && autopilotGoal(this.remaining, this.auto) === this.remaining.length - 1) return;
    const path = this.pathHome(here, this.home);
    const costOf = this.homeCost;
    const cost = (p: number[]) => p.slice(1).reduce((sum, i) => sum + costOf(i), 0);
    if (!path.length || !worthSwitching(cost(this.remaining), cost(path))) return;
    this.set(path, [], 0);
    notify(t.route.saferWay, 'warn');
  }

  toggleDone(index: number): void {
    const next = new Set(this.done);
    const { id } = game.graph.systems[index];
    if (next.delete(index)) forgetVisit(id);
    else {
      next.add(index);
      markVisited(id);
    }
    this.done = next;
  }

  clear(): void {
    this.home = undefined;
    this.set([], []);
    this.selected = -1;
  }

  private set(path: number[], stops: number[], turn = Infinity): void {
    this.turn = turn;
    this.path = this.trip = path;
    this.stops = stops;
    this.progress = 0;
    this.done = new Set();
  }

  /** Solo gate: un wormhole può chiudersi mentre esplori. */
  private pathHome(from: number, home: number): number[] {
    return game.graph.path(from, home, { costOf: this.homeCost });
  }

  private get homeCost(): (index: number) => number {
    const { costOf } = this.search();
    return (i) => costOf(i) + HOME_JUMP;
  }

  avoided(): Set<number> {
    return new Set(settings.avoid.flatMap((id) => game.graph.get(id)?.index ?? []));
  }

  private get storms(): StormChoice {
    return { mode: settings.electricStorms, electric: intel.electric };
  }

  private search() {
    const { storms } = this;
    const avoid = this.avoided();
    return {
      costOf: (i: number) => (avoid.has(i) ? Infinity : roadCost(settings.roads, intel.scoreOf(i), game.graph.systems[i].band, stormCost(storms, i))),
      wormholes: settings.useWormholes ? intel.wormholes : [],
    };
  }

  private compute(start: number, variety?: Variety): Tour[] {
    return planTours(game.graph, intel.scoreOf, { ...this.options(start), variety });
  }

  private options(start: number): PlannerOptions {
    return {
      start, maxJumps: settings.maxJumps, stops: settings.stops, minScore: settings.minScore,
      avoid: this.avoided(), skip: visitedIndexes(), wormholes: settings.useWormholes ? intel.wormholes : [],
      returnTrip: settings.returnTrip, storms: this.storms, roads: settings.roads,
    };
  }

  private regionsToCheck(tours: Tour[]): number[] {
    return this.regionsOf(tours.flatMap((t) => t.path));
  }

  private regionsOf(path: number[]): number[] {
    const { systems } = game.graph;
    return [...new Set(path.map((i) => systems[i]).filter((s) => s.regionId < 11_000_000).map((s) => s.regionId))];
  }
}

export const route = new Route();

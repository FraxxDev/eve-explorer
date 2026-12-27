/** Rotta attiva, proposte del pianificatore e avanzamento. */
import { afterMove, worthSwitching } from '../domain/homing.ts';
import { planTours, travelCost, type Tour } from '../domain/planner.ts';
import { game } from './game.svelte.ts';
import { intel } from './intel.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { settings } from './settings.svelte.ts';

/** Quante volte ripianificare: ogni proposta va confermata con le kill di tutte le regioni che attraversa. */
const REFINEMENTS = 10;
const MAX_REGIONS = 10;
const HOME_REFINEMENTS = 4;
/** Oltre questa distanza un sistema non è più "vicino" alla rotta. */
const NEARBY = 5;
/** Peso in più di ogni salto verso casa: a rischio quasi uguale vince la strada più corta. */
const HOME_JUMP = 0.25;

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

  /** Numero dell'ultima verifica avviata: solo quella chiude l'attesa. */
  private verifying = 0;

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
    if (leg.length < 2) return notify('Sistema non raggiungibile', 'warn');
    this.path = [...this.path, ...leg.slice(1)];
    this.stops = [...this.stops, index];
    this.selected = -1;
    void this.verify();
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
        const { path } = this;
        const missing = this.regionsOf(path).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
        if (!missing.length) break;
        this.status = 'Controllo le kill lungo la rotta…';
        await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
        // Nel frattempo la rotta può essere cambiata.
        if (this.path !== path) return;
        this.reroute();
        if (this.path.length === path.length && this.path.every((s, i) => s === path[i])) this.path = path;
      }
      if (failed.size) notify(`zKillboard non risponde per ${failed.size} regioni: lì il punteggio usa solo i dati dell'ultima ora`, 'warn');
    } finally {
      if (run === this.verifying) {
        this.planning = false;
        this.status = '';
      }
    }
  }

  /** Ricalcola il resto della rotta mantenendo le tappe non ancora visitate. */
  reroute(here = this.path[this.progress], stops = this.stops): void {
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
    if (at < 0) return;
    this.progress = at;
  }

  /** Reagisce a un cambio di sistema: segue la rotta, la riprende o prepara il ritorno. */
  follow(here: number, previous?: number): void {
    this.arrive(here);
    if (!settings.autoHome) return;
    const near = game.graph.explore(here, { maxHops: NEARBY });
    const stops = this.stops.filter((s) => !this.done.has(s) && this.remaining.includes(s));
    const next = afterMove({
      remaining: this.remaining, stops, here, following: previous !== undefined && this.path.includes(previous),
      safe: game.graph.systems[here].band === 'high', hopsTo: (i) => near.hops[i],
    });
    if (next === 'rejoin') {
      this.reroute(here, stops);
      notify('Sei fuori rotta: giro ricalcolato da qui');
    } else if (next === 'home') void this.goHome(here);
    else this.review();
  }

  /** Strada più sicura verso casa da `from`, controllando le kill delle regioni che attraversa. */
  async goHome(from: number): Promise<void> {
    const home = game.graph.get(settings.homeSystem);
    if (!home || this.planning) return;
    if (from === home.index) return notify(`Sei già a ${home.name}`);
    const failed = new Set<number>();
    this.planning = true;
    try {
      for (let round = 0; round < HOME_REFINEMENTS; round++) {
        const path = this.pathHome(from, home.index);
        if (!path.length) return notify('Da qui nessun gate porta a casa: serve un wormhole o un filamento', 'warn');
        this.selected = -1;
        this.home = home.index;
        this.set(path, [], 0);
        const missing = this.regionsOf(path).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
        if (!missing.length) break;
        this.status = `Controllo le kill verso ${home.name}…`;
        await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
        // Nel frattempo la rotta può essere cambiata, o il pilota può aver saltato.
        if (this.path !== path) return;
        from = path[this.progress];
      }
      const jumps = this.remaining.length - 1;
      const shortest = game.graph.path(from, home.index).length - 1;
      notify(`Ritorno a ${home.name}: ${jumps} salti${shortest < jumps ? `. La strada più breve ne ha ${shortest}, ma è più rischiosa` : ''}`, 'good');
      if (failed.size) notify(`zKillboard non risponde per ${failed.size} regioni: lì il punteggio usa solo i dati dell'ultima ora`, 'warn');
    } finally {
      this.planning = false;
      this.status = '';
    }
  }

  /** Sulla via del ritorno passa a una strada nettamente più sicura, se nel frattempo ce n'è una. */
  review(): void {
    const here = this.path[this.progress];
    if (!settings.autoHome || this.planning || this.home === undefined || here === undefined || this.progress < this.turn) return;
    const path = this.pathHome(here, this.home);
    const costOf = this.homeCost;
    const cost = (p: number[]) => p.slice(1).reduce((sum, i) => sum + costOf(i), 0);
    if (!path.length || !worthSwitching(cost(this.remaining), cost(path))) return;
    this.set(path, [], 0);
    notify('Ritorno cambiato: ora c\'è una strada più sicura', 'warn');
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

  /** Solo gate: un wormhole può chiudersi mentre esplori. */
  private pathHome(from: number, home: number): number[] {
    return game.graph.path(from, home, { costOf: this.homeCost });
  }

  private get homeCost(): (index: number) => number {
    const { costOf } = this.search();
    return (i) => costOf(i) + HOME_JUMP;
  }

  private avoided(): Set<number> {
    return new Set(settings.avoid.flatMap((id) => game.graph.get(id)?.index ?? []));
  }

  private search() {
    const avoid = this.avoided();
    return {
      costOf: (i: number) => (avoid.has(i) ? Infinity : travelCost(intel.scoreOf(i), game.graph.systems[i].band)),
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
    return this.regionsOf(tours.flatMap((t) => t.path));
  }

  private regionsOf(path: number[]): number[] {
    const { systems } = game.graph;
    return [...new Set(path.map((i) => systems[i]).filter((s) => s.regionId < 11_000_000).map((s) => s.regionId))];
  }
}

export const route = new Route();

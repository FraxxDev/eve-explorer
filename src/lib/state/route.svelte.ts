/** Rotta attiva, proposte del pianificatore e avanzamento. */
import { t } from '../i18n/index.ts';
import { fightsNear } from '../domain/battles.ts';
import { afterMove, autopilotGoal, gameCost, joinedBy, type LegOptions } from '../domain/homing.ts';
import { planTours, repave, stormCost, type PlannerOptions, type Tour, type Variety } from '../domain/planner.ts';
import { DANGER_SCORE, isBelow, isDeadly, roadCost, worthSwitching, type RoadRules, type RoadState } from '../domain/roads.ts';
import { game } from './game.svelte.ts';
import { intel } from './intel.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { avoided, regionsOf, rulesOf, saveRules, storms, waysFrom, type Load, type RoadChange } from './roads.ts';
import { settings } from './settings.svelte.ts';
import { forgetVisit, markVisited, visitedIndexes } from './visits.ts';

/** Quante volte ripianificare al massimo: ogni strada va confermata con le kill di tutte le regioni che attraversa. */
const REFINEMENTS = 10;
const MAX_REGIONS = 10;
/** Ricerche ricordate per non riproporre le stesse zone. */
const SEEN_SEARCHES = 8;
/** Oltre questa distanza un sistema non è più "vicino" alla rotta. */
const NEARBY = 5;
/** Salti davanti in cui cercare un camp. */
const CAMP_AHEAD = 4;

/** Strada migliore trovata durante l'andata: la rotta cambia solo se l'utente accetta. */
export interface Proposal {
  path: number[];
  stops: number[];
  turn: number;
  /** Salti in più rispetto a quelli che restano; negativo se sono meno. */
  extra: number;
  /** Il peggior sistema che si evita, se si evita un pericolo. */
  avoids?: number;
}

/** Ritorno da preparare appena finisce il controllo in corso. */
interface Waiting {
  from: number;
  /** Chiesto col pulsante: si prepara comunque. Altrimenti solo se serve ancora. */
  asked: boolean;
}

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
  /** Cosa si trasporta all'andata: decide quale scelta di strada vale. Il ritorno a casa è sempre un viaggio con carico. */
  load = $state<Load>('empty');
  proposal = $state.raw<Proposal | undefined>();
  waiting = $state.raw<Waiting | undefined>();
  /** Con "solo highsec" non ci si arriva: l'utente può passare a "più sicura" e riprovare. */
  refused = $state.raw<{ load: Load; to: number; again: () => void } | undefined>();
  /** L'attesa in corso è la ricerca di un giro, non il controllo di una rotta. */
  touring = $state(false);
  status = $state('');

  /** Numero dell'ultima verifica avviata: solo quella chiude l'attesa. */
  private verifying = 0;
  /** Finita la verifica, dire se la rotta passa da sistemi pericolosi: solo per una rotta appena chiesta. */
  private announce = false;
  /** Ultima proposta rifiutata. */
  private declined?: { stops: number[]; avoids?: number };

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
      this.resume();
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
    this.dropWaiting();
    this.selected = i;
    this.load = 'empty';
    this.home = tour.returnJumps ? tour.path[0] : undefined;
    this.set(tour.path, tour.stops, tour.path.length - 1 - tour.returnJumps);
  }

  /** Rotta manuale verso un sistema. Parte sempre dalla Partenza scelta, anche se c'è già un'altra rotta. */
  goTo(index: number, from = game.graph.get(settings.startSystem)?.index, load: Load = 'empty'): void {
    if (from === index) return notify(t.route.sameStart(game.graph.systems[index].name));
    const path = from === undefined ? [] : waysFrom(from, load).path(index);
    if (!path.length) return this.refuse(load, index, () => this.goTo(index, from, load), t.route.unreachableAvoid);
    this.waiting = undefined;
    this.load = load;
    this.announce = true;
    this.selected = -1;
    this.home = undefined;
    this.set(path, [index]);
    void this.verify();
  }

  /** Nessuna strada: con "solo highsec" la scelta di cambiarla resta all'utente. */
  private refuse(load: Load, to: number, again: () => void, otherwise: string): void {
    const { systems } = game.graph;
    if (rulesOf(load).style !== 'high') return notify(otherwise, 'warn');
    this.refused = { load, to, again };
    notify(t.route.noHighRoad(systems[to].name), 'warn');
  }

  /** Passa a "più sicura" e riprova la rotta rifiutata. */
  retrySafer(): void {
    const { refused } = this;
    if (!refused) return;
    this.refused = undefined;
    this.changeRoads(refused.load, { style: 'safe' });
    refused.again();
  }

  /** Aggiunge una tappa in coda alla rotta attuale, prima dell'eventuale ritorno. */
  extend(index: number): void {
    const last = this.path.at(-1);
    if (last === undefined) return this.goTo(index);
    if (this.home !== undefined) {
      this.stops = [...this.stops, index];
      return this.recheck();
    }
    if (last === index) return notify(t.route.unreachable, 'warn');
    const leg = waysFrom(last, this.load).path(index);
    if (leg.length < 2) return this.refuse(this.load, index, () => this.extend(index), t.route.unreachable);
    this.proposal = this.refused = undefined;
    this.announce = true;
    this.path = this.trip = [...this.path, ...leg.slice(1)];
    this.stops = [...this.stops, index];
    this.selected = -1;
    void this.verify();
  }

  /** Cambia la scelta di strada e ricalcola subito giri proposti e rotta attiva, se la usano, con le stesse tappe. */
  changeRoads(load: Load, change: RoadChange): void {
    const before = rulesOf(load);
    saveRules(load, change);
    const now = rulesOf(load);
    if (before.style === now.style && before.minScore === now.minScore) return;
    const options = this.options(this.path[0] ?? 0);
    this.tours = this.tours.map((tour) => repave(game.graph, intel.scoreOf, options, tour) ?? tour);
    if (!this.path.length || (load !== this.load && this.home === undefined)) return;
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
      for (let round = 0; round < REFINEMENTS; round++) {
        const { path, trip } = this;
        const missing = regionsOf(path).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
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
        if (this.announce) this.warnDangers();
        this.announce = false;
        this.resume();
      }
    }
  }

  /** Regole che valgono per un punto della rotta: dopo l'ultima tappa si torna a casa. */
  private rulesAt = (at: number): RoadRules => rulesOf(this.home !== undefined && at > this.turn ? 'cargo' : this.load);

  /** Regole del tratto che si sta percorrendo. */
  rules = $derived(this.rulesAt(this.progress + 1));

  /** Punteggio sotto cui segnalare un sistema: la soglia scelta, se la strada ne ha una. */
  limit = $derived(this.rules.style === 'safe' ? this.rules.minScore : DANGER_SCORE);

  /** Sistemi sotto la soglia ancora da attraversare, dal peggiore. Quello in cui sei non conta: ci sei già. */
  dangers = $derived.by(() => [...new Set(this.remaining.slice(1).filter((i, k) => {
    const { style, minScore } = this.rulesAt(this.progress + 1 + k);
    return isBelow(style === 'safe' ? minScore : DANGER_SCORE, intel.scoreOf(i), game.graph.systems[i].band);
  }))].sort((a, b) => intel.scoreOf(a) - intel.scoreOf(b)));

  /** Sistemi dei prossimi salti dove si sospetta un camp, dal più vicino. */
  camps = $derived(this.remaining.slice(1, 1 + CAMP_AHEAD).filter((i) => intel.riskOf(game.graph.systems[i]).campSuspected));

  /** Scontri in corso sulla rotta ancora da fare o a 2 salti, dal più vicino. */
  fights = $derived(game.graph ? fightsNear(this.remaining, intel.fightsNow(), game.graph.neighbours) : []);

  private warnDangers(): void {
    // La meta l'ha scelta l'utente: non dipende dalla strada.
    const goals = new Set([...this.stops, this.path[this.path.length - 1]]);
    const worst = this.dangers.find((i) => !goals.has(i));
    if (worst === undefined) return;
    const { name } = game.graph.systems[worst];
    const text = this.rules.style === 'safe' ? t.route.belowLimit(this.limit, name, intel.scoreOf(worst)) : t.route.dangersAhead(this.dangers.length, name, intel.scoreOf(worst));
    notify(text, 'warn', 'danger');
  }

  /** Tappe non ancora superate; una appena aggiunta non è ancora sulla rotta. */
  private get ahead(): number[] {
    return this.stops.filter((s) => {
      const at = this.path.indexOf(s);
      return at < 0 || at >= this.progress;
    });
  }

  /** Strada da un punto per le tappe date e l'eventuale ritorno; `turn` è dove inizia il ritorno. */
  private build(here: number, stops: number[]): { path: number[]; stops: number[]; turn: number } {
    const left = stops.filter((s) => !this.done.has(s) && !settings.avoid.includes(game.graph.systems[s].id));
    let path = [here];
    const kept: number[] = [];
    for (const stop of left) {
      const leg = waysFrom(path.at(-1)!, this.load).path(stop);
      if (!leg.length) continue;
      path = [...path, ...leg.slice(1)];
      kept.push(stop);
    }
    const outward = path.length - 1;
    if (this.home === undefined) return { path, stops: kept, turn: Infinity };
    return { path: [...path, ...this.pathHome(path.at(-1)!, this.home).slice(1)], stops: kept, turn: outward };
  }

  /** Ricalcola il resto della rotta mantenendo le tappe non ancora visitate. */
  reroute(here = this.path[this.progress], stops = this.ahead): void {
    if (here === undefined) return;
    const { path, stops: kept, turn } = this.build(here, stops);
    this.set(path, kept, turn);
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
    if (this.waiting) this.waiting = { ...this.waiting, from: here };
    if (this.detour(here, previous)) return;
    const next = settings.autoHome ? this.nextStep(here, previous !== undefined && this.path.includes(previous)) : 'keep';
    if (next === 'rejoin') this.rejoin(here);
    else if (next === 'home') {
      // Chi sta cercando un giro sta già scegliendo dove andare.
      if (!this.touring) void this.goHome(here, false);
    } else this.review();
  }

  private nextStep(here: number, following: boolean): ReturnType<typeof afterMove> {
    const near = game.graph.explore(here, { maxHops: NEARBY });
    const stops = this.stops.filter((s) => !this.done.has(s) && this.remaining.includes(s));
    return afterMove({ remaining: this.remaining, stops, here, following, safe: game.graph.systems[here].band === 'high', hopsTo: (i) => near.hops[i] });
  }

  private rejoin(here: number): void {
    this.reroute(here, this.stops.filter((s) => !this.done.has(s) && this.remaining.includes(s)));
    notify(t.route.offRoute);
    void this.verify();
  }

  /** Riprende il ritorno rimasto in attesa, guardando dove si trova adesso il pilota. */
  private resume(): void {
    const { waiting } = this;
    if (!waiting || this.planning) return;
    this.waiting = undefined;
    const next = waiting.asked ? 'home' : settings.autoHome ? this.nextStep(waiting.from, true) : 'keep';
    if (next === 'home') void this.goHome(waiting.from, waiting.asked);
    else if (next === 'rejoin') this.rejoin(waiting.from);
  }

  /** Una rotta scelta dall'utente vale più di un ritorno in attesa, a meno che non l'abbia chiesto lui. */
  private dropWaiting(): void {
    if (!this.waiting?.asked) this.waiting = undefined;
  }

  /** Strada verso casa da `from`, controllando le kill delle regioni che attraversa. Se l'app è occupata aspetta il suo turno. */
  async goHome(from: number, asked = true): Promise<void> {
    const home = game.graph.get(settings.homeSystem);
    if (!home) return;
    if (this.planning) {
      this.waiting = { from, asked: asked || !!this.waiting?.asked };
      return;
    }
    if (from === home.index) return notify(t.route.alreadyHome(home.name));
    const failed = new Set<number>();
    this.planning = true;
    try {
      for (let round = 0; round < REFINEMENTS; round++) {
        const path = this.pathHome(from, home.index);
        if (!path.length) return this.refuse('cargo', home.index, () => void this.goHome(from), t.route.noWayHome);
        this.selected = -1;
        this.home = home.index;
        this.set(path, [], 0);
        const missing = regionsOf(path).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
        if (!missing.length) break;
        this.status = t.route.checkingHome(home.name);
        await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
        // Nel frattempo la rotta può essere cambiata, o il pilota può aver saltato.
        if (this.path !== path) return;
        from = path[this.progress];
      }
      const jumps = this.remaining.length - 1;
      const shortest = game.graph.path(from, home.index).length - 1;
      notify(t.route.returnHome(home.name, jumps, rulesOf('cargo').style === 'safe' ? shortest : jumps), 'good');
      this.warnDangers();
      if (failed.size) notify(t.route.failedRegions(failed.size), 'warn');
    } finally {
      this.planning = false;
      this.status = '';
      this.resume();
    }
  }

  /**
   * Cerca una strada nettamente più sicura per ciò che resta. Al ritorno, con "Tienilo pronto", la prende da sola;
   * all'andata la propone soltanto.
   */
  review(): void {
    const here = this.path[this.progress];
    if (this.planning || here === undefined || this.remaining.length < 2 || this.rules.style !== 'safe') return void (this.proposal = undefined);
    // Fin dove guida l'autopilota la strada la decide il gioco, e reinviarla lo fermerebbe soltanto.
    if (this.auto && autopilotGoal(this.remaining, this.auto) === this.remaining.length - 1) return;
    const returning = this.home !== undefined && this.progress >= this.turn;
    if (!returning || !settings.autoHome) return void this.suggest();
    const path = this.pathHome(here, this.home!);
    if (!path.length || !worthSwitching(this.stateOf(this.remaining, 0), this.stateOf(path, 0))) return;
    this.set(path, [], 0);
    notify(t.route.saferWay, 'warn');
    // Può passare da regioni mai controllate, che senza le kill delle 24 ore sembrano più tranquille di quanto sono.
    void this.verify();
  }

  /** Costo e sistemi sotto la soglia di una strada; da `turn` in poi è un ritorno. Le mete scelte dall'utente non contano. */
  private stateOf(path: number[], turn: number): RoadState {
    const { systems } = game.graph;
    const [out, back] = [rulesOf(this.load), rulesOf('cargo')];
    const goals = new Set([...this.stops, path[path.length - 1]]);
    const choice = storms();
    return path.slice(1).reduce((sum, i, k) => {
      const rules = this.home !== undefined && k + 1 > turn ? back : out;
      const [score, { band }] = [intel.scoreOf(i), systems[i]];
      return {
        cost: sum.cost + roadCost(rules, score, band, stormCost(choice, i)),
        below: sum.below + (rules.style === 'safe' && !goals.has(i) && isBelow(rules.minScore, score, band) ? 1 : 0),
        deadly: sum.deadly + (!goals.has(i) && isDeadly(score, band) ? 1 : 0),
      };
    }, { cost: 0, below: 0, deadly: 0 });
  }

  /** Propone una strada migliore solo dopo averne controllato le kill, senza toccare la rotta attiva. */
  private async suggest(): Promise<void> {
    const { path } = this;
    const failed = new Set<number>();
    for (let round = 0; round < REFINEMENTS; round++) {
      const { remaining } = this;
      const other = this.build(remaining[0], this.ahead);
      const complete = other.stops.length === this.ahead.filter((s) => !this.done.has(s)).length && (this.home === undefined || other.path.at(-1) === this.home);
      if (!complete || !worthSwitching(this.stateOf(remaining, this.turn - this.progress), this.stateOf(other.path, other.turn))) return void (this.proposal = undefined);
      const missing = regionsOf(other.path).filter((r) => !intel.hasRegion(r) && !failed.has(r)).slice(0, MAX_REGIONS);
      if (!missing.length) {
        const kept = new Set(other.path);
        const avoids = this.dangers.find((i) => !kept.has(i));
        if (this.declined?.stops === this.stops && this.declined.avoids === avoids) return void (this.proposal = undefined);
        if (!this.proposal) notify(t.route.saferFound, 'warn');
        this.proposal = { ...other, extra: other.path.length - remaining.length, avoids };
        return;
      }
      await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
      if (this.path !== path || this.planning) return;
    }
  }

  /** L'utente tiene la rotta che ha: la stessa proposta non torna, una che evita un altro pericolo sì. */
  declineProposal(): void {
    this.declined = { stops: this.stops, avoids: this.proposal?.avoids };
    this.proposal = undefined;
  }

  /** L'utente accetta la strada proposta. */
  acceptProposal(): void {
    const { proposal } = this;
    if (!proposal) return;
    this.set(proposal.path, proposal.stops, proposal.turn);
    void this.verify();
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
    this.dropWaiting();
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
    this.proposal = this.refused = undefined;
  }

  private pathHome(from: number, home: number): number[] {
    return waysFrom(from, 'cargo').path(home);
  }

  private compute(start: number, variety?: Variety): Tour[] {
    return planTours(game.graph, intel.scoreOf, { ...this.options(start), variety });
  }

  private options(start: number): PlannerOptions {
    return {
      start, maxJumps: settings.maxJumps, stops: settings.stops, minScore: settings.minScore,
      avoid: avoided(), skip: visitedIndexes(), wormholes: settings.useWormholes ? intel.wormholes : [],
      returnTrip: settings.returnTrip, storms: storms(), roads: rulesOf('empty'), homeRoads: rulesOf('cargo'),
    };
  }

  private regionsToCheck(tours: Tour[]): number[] {
    return regionsOf(tours.flatMap((t) => t.path));
  }
}

export const route = new Route();

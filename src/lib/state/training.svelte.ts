/** Skill del personaggio: livelli, coda e avvisi. Una volta avviato, il controllo continua in tutte le sezioni. */
import { untrack } from 'svelte';
import { getSkillQueue, getTraining, type Training as Sheet } from '../api/character.ts';
import { loadTraining } from '../data/static.ts';
import type { SkillData } from '../data/types.ts';
import { applyQueue, BASE_ATTRIBUTES, guessAlpha, type Queued } from '../domain/skills.ts';
import { t } from '../i18n/index.ts';
import { game } from './game.svelte.ts';
import { notify } from './notices.svelte.ts';
import { explain } from './personal.svelte.ts';
import { pilot } from './pilot.svelte.ts';
import { settings } from './settings.svelte.ts';

const REFRESH = 5 * 60_000 + 5000;
const TICK = 20_000;
/** Quanto prima avvisare che la coda sta per finire. */
const SOON = 60 * 60_000;

const keyOf = (q: Queued): string => `${q.skill}:${q.level}`;

class Training {
  data = $state.raw<SkillData | undefined>();
  private sheet = $state.raw<Sheet | undefined>();
  queue = $state.raw<Queued[] | undefined>();
  failure = $state('');
  now = $state(Date.now());
  who = $derived(pilot.can('esi-skills.read_skills.v1') ? pilot.session?.characterId : undefined);
  /** Il permesso della coda è più recente: può mancare anche a chi ha fatto il login. */
  canQueue = $derived(pilot.can('esi-skills.read_skillqueue.v1'));

  known = $derived(applyQueue(this.sheet?.known ?? {}, this.queue ?? [], this.now));
  attributes = $derived(this.sheet?.attributes ?? BASE_ATTRIBUTES);
  points = $derived(this.sheet && this.sheet.points + this.sheet.free);
  free = $derived(this.sheet?.free ?? 0);
  /** Vero se si leggono i dati del personaggio, falso se si parte da zero. */
  real = $derived(!!this.sheet);
  guess = $derived(this.data && this.sheet ? guessAlpha(this.data, this.queue ?? [], this.sheet.attributes, this.sheet.capped) : undefined);
  alpha = $derived(settings.skillClone === 'auto' ? this.guess ?? true : settings.skillClone === 'alpha');
  /** Ciò che la coda deve ancora finire. */
  waiting = $derived((this.queue ?? []).filter((q) => q.finish === undefined || q.finish > this.now));
  paused = $derived(this.waiting.length > 0 && this.waiting.every((q) => q.finish === undefined));
  ends = $derived(this.waiting.at(-1)?.finish);

  /** Livelli finiti di cui si è già detto. Assente finché non arriva la prima coda. */
  private told: Set<string> | undefined;
  /** Fine della coda per cui si è già avvisato. */
  private warned = 0;
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;
    $effect.root(() => {
      $effect(() => {
        void this.canQueue;
        this.sheet = this.queue = this.told = undefined;
        this.failure = '';
        if (this.who === undefined) return;
        untrack(() => void this.load());
        const refresh = setInterval(() => void this.load(), REFRESH);
        const tick = setInterval(() => this.check(), TICK);
        return () => { clearInterval(refresh); clearInterval(tick); };
      });
    });
  }

  load = async (): Promise<void> => {
    const { who } = this;
    if (who === undefined) return;
    try {
      const access = pilot.access!;
      const [sheet, queue, data] = await Promise.all([getTraining(access), this.canQueue ? getSkillQueue(access) : undefined, loadTraining()]);
      if (who !== this.who) return;
      [this.sheet, this.queue, this.data, this.failure] = [sheet, queue, data, ''];
      this.check();
    } catch (e) {
      if (who === this.who) this.failure = explain(e);
    }
  };

  private check(): void {
    this.now = Date.now();
    if (!this.queue) return;
    const finished = this.queue.filter((q) => q.finish !== undefined && q.finish <= this.now);
    if (this.told) {
      for (const q of finished) if (!this.told.has(keyOf(q))) notify(t.skills.queue.finished(game.typeName(q.skill), q.level), 'good');
    }
    this.told = new Set([...(this.told ?? []), ...finished.map(keyOf)]);

    const { ends } = this;
    if (ends && ends - this.now < SOON && this.warned !== ends) {
      this.warned = ends;
      notify(t.skills.queue.endsSoon, 'warn');
    }
  }
}

export const training = new Training();

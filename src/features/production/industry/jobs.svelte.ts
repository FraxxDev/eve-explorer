/** Lavori in corso del personaggio. Una volta avviato, il controllo continua anche nelle altre sezioni. */
import { untrack } from 'svelte';
import { getIndustryJobs, type IndustryJob } from '../../../lib/api/character.ts';
import { loadProduction } from '../../../lib/data/static.ts';
import type { ProductionData } from '../../../lib/data/types.ts';
import { isFinished } from '../../../lib/domain/industry.ts';
import { t } from '../../../lib/i18n/index.ts';
import { notify } from '../../../lib/state/notices.svelte.ts';
import { pilot } from '../../../lib/state/pilot.svelte.ts';
import { nameOf } from './names.ts';
import { explain } from '../../../lib/state/personal.svelte.ts';

/** CCP aggiorna i lavori ogni 5 minuti. */
const REFRESH = 5 * 60_000 + 5000;
const TICK = 10_000;

const ACTIVITIES: Record<number, string> = t.industry.activities;
export const activityName = (id: number): string => ACTIVITIES[id] ?? t.industry.otherActivity;
/** Ricerca e copie non hanno un prodotto: vale il progetto. */
export const subjectOf = (job: IndustryJob): number => job.product_type_id ?? job.blueprint_type_id;

class Jobs {
  list = $state.raw<IndustryJob[] | undefined>();
  failure = $state('');
  now = $state(Date.now());
  who = $derived(pilot.can('esi-industry.read_character_jobs.v1') ? pilot.session?.characterId : undefined);
  /** Lavori finiti di cui si sa già. Assente finché non arriva il primo elenco. */
  private known: Set<number> | undefined;
  private data: ProductionData | undefined;
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;
    $effect.root(() => {
      $effect(() => {
        this.list = this.known = undefined;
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
      const [list, data] = await Promise.all([getIndustryJobs(pilot.access!), loadProduction()]);
      if (who !== this.who) return;
      [this.list, this.data, this.failure] = [list, data, ''];
      this.check();
    } catch (e) {
      if (who === this.who) this.failure = explain(e);
    }
  };

  /** Avvisa una volta sola per ogni lavoro finito con l'app aperta. */
  private check(): void {
    this.now = Date.now();
    if (!this.list) return;
    const finished = this.list.filter((j) => isFinished(j, this.now));
    if (this.known) {
      for (const job of finished) {
        if (!this.known.has(job.job_id)) notify(t.industry.jobs.finished(activityName(job.activity_id), nameOf(this.data!, subjectOf(job))), 'good');
      }
    }
    this.known = new Set([...(this.known ?? []), ...finished.map((j) => j.job_id)]);
  }
}

export const jobs = new Jobs();

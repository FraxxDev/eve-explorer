<script lang="ts">
  import type { ProductionData } from '../../../lib/data/types.ts';
  import { isFinished, jobProgress, sortJobs } from '../../../lib/domain/industry.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { duration, int } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import TypeIcon from '../../../lib/ui/TypeIcon.svelte';
  import { openItem } from '../../market/market.svelte.ts';
  import NeedsAccess from '../../../lib/ui/NeedsAccess.svelte';
  import { activityName, jobs, subjectOf } from './jobs.svelte.ts';
  import { nameOf } from './names.ts';

  const { data }: { data: ProductionData } = $props();
  const sorted = $derived(jobs.list && sortJobs(jobs.list, jobs.now));
</script>

<section class="panel jobs">
  <header><h2 class="grow">{t.industry.panels.jobs} <Help about="industryJobs" /></h2>{#if sorted?.length}<span class="dim small">{int(sorted.length)}</span>{/if}</header>
  <div class="body flush list">
    {#if jobs.who === undefined}<NeedsAccess />
    {:else}
      {#if jobs.failure}<div class="note bad">{t.industry.unavailable(jobs.failure)} <button class="link" onclick={jobs.load}>{t.industry.retry}</button></div>{/if}
      {#each sorted ?? [] as job (job.job_id)}
        {const type = $derived(subjectOf(job))}
        {const done = $derived(isFinished(job, jobs.now))}
        <div class="item job">
          <TypeIcon id={type} name={nameOf(data, type)} size={28} />
          <div class="grow">
            <div class="row"><span class="grow ellipsis">{#if game.item(type)}<button class="link" onclick={() => openItem(type)}>{nameOf(data, type)}</button>{:else}{nameOf(data, type)}{/if}</span>
              <b class={['small', done ? 'good' : job.status === 'paused' ? 'warn' : 'bright']}>{done ? t.industry.jobs.ready : job.status === 'paused' ? t.industry.jobs.paused : duration(Date.parse(job.end_date) - jobs.now)}</b></div>
            <div class="dim small">{activityName(job.activity_id)} · {t.industry.runs(job.runs, int(job.runs))}</div>
            <progress class={{ done }} max="1" value={jobProgress(job, jobs.now)} aria-label={t.industry.jobs.progress}></progress>
          </div>
        </div>
      {:else}{#if !jobs.failure}<p class="empty">{sorted ? t.industry.jobs.none : t.industry.reading}</p>{/if}{/each}
    {/if}
  </div>
</section>

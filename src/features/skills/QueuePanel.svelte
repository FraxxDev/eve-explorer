<script lang="ts">
  /** La coda vera del personaggio e ciò che decide la velocità. */
  import { ALPHA_LIMIT } from '../../lib/domain/skills.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { training } from '../../lib/state/training.svelte.ts';
  import { duration, int } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import NeedsAccess from '../../lib/ui/NeedsAccess.svelte';

  const { attributes } = $derived(training);
</script>

<section class="panel queue">
  <header><h2 class="grow">{t.skills.panels.queue} <Help about="skillQueue" /></h2>{#if training.ends}<span class="dim small">{t.skills.queue.ends(duration(training.ends - training.now))}</span>{/if}</header>
  <div class="body flush">
    <div class="facts">
      <label class="field"><span>{t.skills.clone.label} <Help about="skillClone" /></span>
        <select class="input" bind:value={settings.skillClone}>
          <option value="auto">{t.skills.clone.auto(training.guess === undefined, settings.skillClone === 'auto' ? training.alpha : training.guess ?? true)}</option>
          <option value="alpha">Alpha</option><option value="omega">Omega</option>
        </select></label>
      {#if training.points !== undefined}<div class="field"><span>{t.skills.clone.points}</span><b class="bright">{int(training.points)}{#if training.free}<span class="dim small"> {t.skills.clone.free(int(training.free))}</span>{/if}</b></div>{/if}
    </div>
    <p class="dim small total">{training.real ? '' : t.skills.clone.assumed} {t.skills.clone.attributes(attributes)}</p>
    {#if training.alpha && training.points !== undefined && training.points >= ALPHA_LIMIT}<p class="note warn small">{t.skills.queue.full}</p>{/if}
    {#if training.failure}<div class="note bad">{t.skills.unavailable(training.failure)} <button class="link" onclick={training.load}>{t.skills.retry}</button></div>{/if}

    {#if training.who === undefined || !training.canQueue}<NeedsAccess />
    {:else if training.queue}
      {#if training.paused}<p class="note warn">{t.skills.queue.paused}</p>{/if}
      <div class="list">
        {#each training.waiting as q, i (`${q.skill}:${q.level}`)}
          {const running = $derived(q.start !== undefined && q.finish !== undefined && q.start <= training.now)}
          <div class="item"><div class="grow">
            <div class="row"><span class="grow ellipsis">{i + 1}. {game.typeName(q.skill)} <b class="bright">{q.level}</b></span>{#if q.finish}<span class={running ? 'bright' : 'dim'}>{duration(q.finish - training.now)}</span>{/if}</div>
            {#if running}<progress max="1" value={(training.now - q.start!) / (q.finish! - q.start!)} aria-label={t.skills.queue.progress}></progress>{/if}
          </div></div>
        {:else}<p class="note warn">{t.skills.queue.empty}</p>{/each}
      </div>
    {:else if !training.failure}<p class="empty">{t.skills.reading}</p>{/if}
  </div>
</section>

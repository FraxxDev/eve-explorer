<script lang="ts">
  /** Il piano: skill in ordine, con i tempi, da copiare nel gioco. */
  import type { SkillData } from '../../lib/data/types.ts';
  import { ALPHA_LIMIT, canSwap } from '../../lib/domain/skills.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { training } from '../../lib/state/training.svelte.ts';
  import { duration, int } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import { clearPlan, planSteps, removeStep, swapSteps } from './goal.svelte.ts';

  const { data }: { data: SkillData } = $props();
  let emptying = $state(false);
  const steps = $derived(planSteps(data));
  const queued = $derived(new Set(training.waiting.map((q) => `${q.skill}:${q.level}`)));
  const points = $derived(steps.reduce((sum, s) => sum + s.points, 0));
  const overLimit = $derived(training.alpha && training.points !== undefined && training.points + points > ALPHA_LIMIT);

  async function copy() {
    try {
      await navigator.clipboard.writeText(steps.map((s) => `${game.typeName(s.skill)} ${s.level}`).join('\n'));
      notify(t.skills.plan.copied, 'good');
    } catch (error) {
      notifyError(error, t.skills.plan.copy);
    }
  }
</script>

<section class="panel plan-list">
  <header>
    <h2 class="grow">{t.skills.panels.plan} <Help about="skillPlan" /></h2>
    {#if steps.length}
      <button class="btn quiet" onclick={copy}><Icon name="copy" size={15} />{t.skills.plan.copy}</button>
      <button class="btn icon quiet" title={t.skills.plan.clear} aria-label={t.skills.plan.clear} onclick={() => (emptying = true)}><Icon name="trash" size={15} /></button>
    {/if}
  </header>
  <div class="body flush list">
    {#if emptying && steps.length}
      <div class="note warn stack" role="alertdialog" aria-label={t.skills.plan.clear}><p>{t.skills.plan.confirm}</p>
        <div class="row"><button class="btn grow" onclick={() => (emptying = false)}>{t.skills.plan.keep}</button><button class="btn danger grow" onclick={() => { clearPlan(); emptying = false; }}>{t.skills.plan.clear}</button></div></div>
    {/if}
    {#if steps.length}
      <div class="total"><b>{duration(steps.at(-1)!.end)}</b><span class="dim small">{t.skills.levels(steps.length)} · {int(points)} SP · {training.alpha ? t.skills.atAlpha : t.skills.atOmega}</span></div>
      {#if steps.some((s) => s.omega)}<p class="note warn small">{t.skills.omegaNeeded}</p>{/if}
      {#if overLimit}<p class="note warn small">{t.skills.plan.limit}</p>{/if}
    {/if}
    {#each steps as step, i (`${step.skill}:${step.level}`)}
      <div class="item">
        <span class="grow ellipsis">{game.typeName(step.skill)} <b class="bright">{step.level}</b>{#if step.omega} <span class="tag">{t.skills.omega}</span>{/if}{#if queued.has(`${step.skill}:${step.level}`)} <span class="tag good">{t.skills.plan.queued}</span>{/if}</span>
        <span class="when"><span class="bright">{duration(step.time)}</span><br /><span class="dim small">{t.skills.plan.after(duration(step.end))}</span></span>
        <button class="btn icon quiet" title={t.skills.plan.up} aria-label={t.skills.plan.upNamed(game.typeName(step.skill))} disabled={!canSwap(data, steps, i - 1)} onclick={() => swapSteps(data, i - 1)}><Icon name="up" size={14} /></button>
        <button class="btn icon quiet" title={t.skills.plan.down} aria-label={t.skills.plan.downNamed(game.typeName(step.skill))} disabled={!canSwap(data, steps, i)} onclick={() => swapSteps(data, i)}><Icon name="down" size={14} /></button>
        <button class="btn icon quiet" title={t.skills.plan.remove} aria-label={t.skills.plan.removeNamed(game.typeName(step.skill))} onclick={() => removeStep(data, i)}><Icon name="close" size={14} /></button>
      </div>
    {:else}<p class="empty">{t.skills.plan.empty}</p>{/each}
  </div>
</section>

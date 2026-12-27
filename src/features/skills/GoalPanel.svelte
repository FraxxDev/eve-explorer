<script lang="ts">
  /** Cosa manca per una nave, un modulo, un fit o una skill. */
  import type { SkillData } from '../../lib/data/types.ts';
  import { levelOf, MAX_LEVEL } from '../../lib/domain/skills.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { training } from '../../lib/state/training.svelte.ts';
  import { duration, int } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import TypeSearch from '../../lib/ui/TypeSearch.svelte';
  import { editor } from '../fit/editor.svelte.ts';
  import { openItem } from '../market/market.svelte.ts';
  import { addToPlan, needsFor, planSteps, target, timesFor } from './goal.svelte.ts';

  const { data }: { data: SkillData } = $props();
  const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
  const options = $derived([...new Set([...Object.keys(data.needs), ...Object.keys(data.skills)].map(Number))].map((id) => ({ id, name: game.typeName(id) })));

  const { goal } = $derived(target);
  const skill = $derived(goal.kind === 'type' && !!game.skills[goal.id]);
  const needs = $derived(needsFor(data, goal, target.level));
  const steps = $derived(timesFor(data, needs));
  const omega = $derived(steps.some((s) => s.omega));
  const planned = $derived(new Set(planSteps(data).map((s) => `${s.skill}:${s.level}`)));
  const added = $derived(steps.every((s) => planned.has(`${s.skill}:${s.level}`)));
  const selected = $derived(goal.kind === 'preset' ? goal.id : goal.kind === 'open' ? 'open' : '');

  function pickFit(id: string) {
    target.goal = id === 'open' ? { kind: 'open' } : { kind: 'preset', id };
  }
</script>

<section class="panel goal">
  <header><h2 class="grow">{t.skills.panels.goal} <Help about="skillGoal" /></h2></header>
  <div class="body flush">
    <div class="choose">
      <div class="field"><span>{t.skills.goal.search}</span>
        <TypeSearch {options} label={goal.kind === 'type' ? game.typeName(goal.id) : ''} placeholder={t.skills.goal.example} aria={t.skills.goal.search} empty={t.skills.goal.nothing} onpick={(id) => target.pickType(id)} /></div>
      <label class="field"><span>{t.skills.goal.orFit}</span>
        <select class="input" value={selected} onchange={(e) => pickFit(e.currentTarget.value)}>
          {#if goal.kind === 'type'}<option value="" disabled>{t.skills.goal.chooseFit}</option>{/if}
          <option value="open">{t.skills.goal.openFit(editor.fit.name || editor.hull?.name || '')}</option>
          {#each editor.presets as p (p.id)}<option value={p.id}>{p.fit.name}</option>{/each}
        </select></label>
      {#if skill}<div class="row levels" role="group" aria-label={t.skills.goal.level}>
        {#each LEVELS as level (level)}<button class={['btn', { on: target.level === level }]} aria-pressed={target.level === level} onclick={() => (target.level = level)}>{level}</button>{/each}
      </div>{/if}
    </div>

    {#if steps.length}
      <div class="total">
        <b>{duration(steps.at(-1)!.end)}</b><span class="dim small">{t.skills.levels(steps.length)} · {int(steps.reduce((sum, s) => sum + s.points, 0))} SP</span>
        <button class="btn primary" disabled={added} onclick={() => addToPlan(data, needs)}><Icon name={added ? 'check' : 'plus'} size={15} />{added ? t.skills.goal.inPlan : t.skills.goal.add}</button>
      </div>
      {#if omega}<p class="note warn small">{t.skills.omegaNeeded}</p>{/if}
    {:else if needs.length}<p class="note small">{t.skills.goal.ready}</p>
    {:else}<p class="empty">{t.skills.goal.none}</p>{/if}

    {#if needs.length}
      <table class="table"><thead><tr><th>{t.skills.goal.required}</th><th class="num">{t.skills.goal.have}</th><th class="num">{t.skills.goal.time}</th></tr></thead><tbody>
        {#each needs as [id, level] (id)}
          {const have = $derived(levelOf(training.known, id))}
          {const time = $derived(timesFor(data, [[id, level]]).at(-1)?.end)}
          <tr>
            <td>{#if game.item(id)}<button class="link" title={t.skills.openBook} onclick={() => openItem(id)}>{game.typeName(id)}</button>{:else}{game.typeName(id)}{/if} <b class="bright">{level}</b>{#if level > (game.alpha[id] ?? 0)} <span class="tag">{t.skills.omega}</span>{/if}</td>
            <td class={['num', have >= level ? 'good' : 'warn']}>{have}</td>
            <td class="num">{time ? duration(time) : '✓'}</td>
          </tr>
        {/each}
      </tbody></table>
    {/if}
  </div>
</section>

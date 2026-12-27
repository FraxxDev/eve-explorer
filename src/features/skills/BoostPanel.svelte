<script lang="ts">
  /** Le skill che servono a chi esplora: quanto costa il prossimo livello e cosa cambia sul fit aperto. */
  import { onMount } from 'svelte';
  import { ACCOUNTING_SKILL, BROKER_SKILL, EXPLORATION_SKILLS, PILOT_SKILLS } from '../../lib/config.ts';
  import type { Need, SkillData } from '../../lib/data/types.ts';
  import { salesTax } from '../../lib/domain/market.ts';
  import { brokerFee } from '../../lib/domain/selling.ts';
  import { levelOf, MAX_LEVEL } from '../../lib/domain/skills.ts';
  import { computeStats, startEngine, type FitStats } from '../../lib/fitting/engine.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notifyError } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { training } from '../../lib/state/training.svelte.ts';
  import { dec, duration, int } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import { editor } from '../fit/editor.svelte.ts';
  import { addToPlan, planSteps, timesFor } from './goal.svelte.ts';

  const { data }: { data: SkillData } = $props();
  let ready = $state(false);
  onMount(() => void startEngine().then(() => (ready = true), (e) => notifyError(e, t.fit.page.engineError)));

  const E = t.skills.boost.effects;
  const seconds = (n: number) => `${dec(n)} s`;
  /** Numeri del fit da confrontare: nome, valore, come si scrive. */
  const metrics = (s: FitStats): [string, number | undefined, (n: number) => string][] => [
    [E.strength, s.probeStrength, dec], [E.deviation, s.probeDeviation, (n) => `${t.skills.boost.small(n)} AU`], [E.scan, s.probeTime, seconds],
    ...s.hacking.flatMap((h): [string, number, (n: number) => string][] => [[E.coherence(h.name), h.coherence, int], [E.virus(h.name), h.strength, int]]),
    [E.align, s.align, seconds], [E.speed, s.speed, (n) => `${int(n)} m/s`], [E.warp, s.warp, (n) => `${dec(n)} AU/s`], [E.ehp, s.ehp, int],
    [E.cpu, s.cpu[1], (n) => `${dec(n)} tf`], [E.power, s.power[1], (n) => `${dec(n)} MW`], [E.capacitor, s.capLasts, seconds],
  ];

  const levels = $derived(Object.fromEntries(Object.entries(training.known).map(([id, { level }]) => [id, level])));
  const stats = (skills: Record<number, number>) => {
    try {
      return computeStats(editor.fit, skills);
    } catch {
      return undefined;
    }
  };
  const base = $derived(ready ? stats(levels) : undefined);

  function effects(skill: number, level: number): string[] {
    if (skill === ACCOUNTING_SKILL) return [E.tax(`${dec(salesTax(level - 1) * 100)}%`, `${dec(salesTax(level) * 100)}%`)];
    if (skill === BROKER_SKILL) return [E.broker(`${dec(brokerFee(level - 1) * 100)}%`, `${dec(brokerFee(level) * 100)}%`)];
    const next = base && stats({ ...levels, [skill]: level });
    if (!next) return [];
    const after = metrics(next);
    return metrics(base).flatMap(([name, value, show], i) => {
      const other = after[i]?.[1];
      return value !== undefined && other !== undefined && show(value) !== show(other) ? [E.change(name, show(value), show(other))] : [];
    });
  }

  const core = $derived(new Set(EXPLORATION_SKILLS));
  const rows = $derived.by(() => {
    const hull = (data.needs[editor.fit.ship.type_id] ?? []).map(([skill]) => skill);
    return [...new Set([...EXPLORATION_SKILLS, ...hull, ...PILOT_SKILLS, ACCOUNTING_SKILL, BROKER_SKILL])].flatMap((skill) => {
      const level = levelOf(training.known, skill) + 1;
      if (level > MAX_LEVEL) return [];
      const steps = timesFor(data, [[skill, level]]);
      const gains = effects(skill, level);
      if (!gains.length && !core.has(skill)) return [];
      return [{ skill, level, gains, time: steps.at(-1)?.end ?? 0, extra: steps.length - 1, omega: steps.some((s) => s.omega) }];
    }).sort((a, b) => Number(training.alpha && a.omega) - Number(training.alpha && b.omega) || a.time - b.time);
  });

  const planned = $derived(new Set(planSteps(data).map((s) => `${s.skill}:${s.level}`)));
  /** Un clone Alpha si ferma al suo limite. */
  const goals = $derived(EXPLORATION_SKILLS.map((id): Need => [id, training.alpha ? Math.min(settings.skillTarget, game.alpha[id] ?? 0) : settings.skillTarget]).filter(([, level]) => level > 0));
  const missing = $derived(timesFor(data, goals));
  const all = $derived(missing.every((s) => planned.has(`${s.skill}:${s.level}`)));
</script>

<section class="panel boost">
  <header><h2 class="grow">{t.skills.panels.boost} <Help about="skillBoost" /></h2><span class="dim small ellipsis">{t.skills.boost.on(editor.fit.name || editor.hull?.name || '')}</span></header>
  <div class="body flush">
    <div class="options">
      <label class="field"><span>{t.skills.boost.target}</span>
        <select class="input" bind:value={settings.skillTarget}>{#each [3, 4, 5] as level (level)}<option value={level}>{t.skills.boost.toLevel(level)}</option>{/each}</select></label>
      <button class="btn" disabled={all} onclick={() => addToPlan(data, goals)}><Icon name={all ? 'check' : 'plus'} size={15} />{missing.length ? (all ? t.skills.goal.inPlan : t.skills.boost.add(duration(missing.at(-1)!.end))) : t.skills.boost.done}</button>
    </div>
    <table class="table"><thead><tr><th>{t.skills.boost.next}</th><th>{t.skills.boost.gain}</th><th class="num">{t.skills.goal.time}</th><th></th></tr></thead><tbody>
      {#each rows as row (row.skill)}
        {const inPlan = $derived(planned.has(`${row.skill}:${row.level}`))}
        <tr>
          <td>{game.typeName(row.skill)} <b class="bright">{row.level}</b>{#if row.omega} <span class="tag">{t.skills.omega}</span>{/if}</td>
          <td class="small">{#each row.gains as gain (gain)}<div>{gain}</div>{:else}<span class="dim">{ready ? t.skills.boost.noEffect : '…'}</span>{/each}</td>
          <td class="num">{duration(row.time)}{#if row.extra > 0}<div class="dim small">{t.skills.boost.extra(row.extra)}</div>{/if}</td>
          <td class="num"><button class="btn icon quiet" title={inPlan ? t.skills.goal.inPlan : t.skills.goal.add} aria-label={t.skills.boost.addNamed(game.typeName(row.skill))} disabled={inPlan} onclick={() => addToPlan(data, [[row.skill, row.level]])}><Icon name={inPlan ? 'check' : 'plus'} size={15} /></button></td>
        </tr>
      {/each}
    </tbody></table>
  </div>
</section>

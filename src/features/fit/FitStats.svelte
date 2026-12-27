<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import type { FitStats } from '../../lib/fitting/engine.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings, type SkillMode } from '../../lib/state/settings.svelte.ts';
  import { dec, int } from '../../lib/ui/format.ts';
  import { trainForFit } from '../skills/goal.svelte.ts';
  import { t, type HelpKey } from '../../lib/i18n/index.ts';

  const { stats }: { stats: FitStats } = $props();
  const MODES: Record<SkillMode, string> = t.fit.stats.modes;
  const modes = $derived((Object.keys(MODES) as SkillMode[]).filter((m) => m !== 'pilot' || pilot.skills));

  const rows = $derived<[string, string, HelpKey?][]>([
    [t.fit.stats.speed, `${int(stats.speed)} m/s`, 'speed'],
    [t.fit.stats.align, `${dec(stats.align)} s`, 'align'],
    [t.fit.stats.warp, `${dec(stats.warp)} AU/s`, 'warp'],
    [t.fit.stats.ehp, int(stats.ehp), 'ehp'],
    [t.fit.stats.signature, `${int(stats.signature)} m`, 'signature'],
    [t.fit.stats.capacitor, stats.capLasts === undefined ? t.fit.stats.capStable(int(stats.capStable)) : t.fit.stats.capLasts(int(stats.capLasts)), 'capacitor'],
    ...(stats.probeStrength === undefined ? [] : [[t.fit.stats.probeStrength, dec(stats.probeStrength), 'probes'] as [string, string, HelpKey]]),
  ]);
</script>

<section class="panel facts">
  <header>
    <h2 class="grow">{t.fit.stats.title} <Help about="skills" /></h2>
    <select class="input skills" aria-label={t.fit.stats.modeLabel} bind:value={settings.skillMode}>
      {#each modes as mode (mode)}<option value={mode}>{MODES[mode]}</option>{/each}
    </select>
  </header>
  <div class="body flush">
    <table class="table"><tbody>
      {#each rows as [label, value, help] (label)}<tr><td class="dim">{label} {#if help}<Help about={help} />{/if}</td><td class="num bright">{value}</td></tr>{/each}
      {#each stats.hacking as h (h.name)}<tr><td class="dim">{h.name} <Help about="hacking" /></td><td class="num bright">{t.fit.stats.hacking(int(h.coherence), int(h.strength))}</td></tr>{/each}
    </tbody></table>
    {#each stats.problems as problem (problem)}<p class="note bad">{problem}</p>{/each}
    {#if stats.missingSkills.length}
      <details class="note warn">
        <summary>{t.fit.stats.toTrain(stats.missingSkills.length)}</summary>
        <ul>{#each stats.missingSkills as s (s.id)}<li>{game.typeName(s.id)} {s.level}{#if (game.alpha[s.id] ?? 0) < s.level}<span class="tag bad">{t.fit.stats.omegaOnly}</span>{/if}</li>{/each}</ul>
        <button class="link" onclick={trainForFit}>{t.fit.stats.trainingTimes}</button>
      </details>
    {/if}
  </div>
</section>

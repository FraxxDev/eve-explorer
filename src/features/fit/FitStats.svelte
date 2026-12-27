<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import type { FitStats } from '../../lib/fitting/engine.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings, type SkillMode } from '../../lib/state/settings.svelte.ts';
  import { dec, int } from '../../lib/ui/format.ts';
  import type { HelpKey } from '../../lib/ui/help-texts.ts';

  const { stats }: { stats: FitStats } = $props();
  const MODES: Record<SkillMode, string> = { none: 'Nessuna skill', alpha: 'Alpha al massimo', all5: 'Tutto a 5', pilot: 'Le mie skill' };
  const modes = $derived((Object.keys(MODES) as SkillMode[]).filter((m) => m !== 'pilot' || pilot.skills));

  const rows = $derived<[string, string, HelpKey?][]>([
    ['Velocità massima', `${int(stats.speed)} m/s`, 'speed'],
    ['Allineamento', `${dec(stats.align)} s`, 'align'],
    ['Velocità warp', `${dec(stats.warp)} AU/s`, 'warp'],
    ['Punti ferita effettivi', int(stats.ehp), 'ehp'],
    ['Firma', `${int(stats.signature)} m`, 'signature'],
    ['Capacitor', stats.capLasts === undefined ? `Stabile al ${int(stats.capStable)}%` : `Dura ${int(stats.capLasts)} s con tutto acceso`, 'capacitor'],
    ...(stats.probeStrength === undefined ? [] : [['Forza delle sonde', dec(stats.probeStrength), 'probes'] as [string, string, HelpKey]]),
  ]);
</script>

<section class="panel facts">
  <header>
    <h2 class="grow">Statistiche <Help about="skills" /></h2>
    <select class="input skills" aria-label="Skill usate nei calcoli" bind:value={settings.skillMode}>
      {#each modes as mode (mode)}<option value={mode}>{MODES[mode]}</option>{/each}
    </select>
  </header>
  <div class="body flush">
    <table class="table"><tbody>
      {#each rows as [label, value, help] (label)}<tr><td class="dim">{label} {#if help}<Help about={help} />{/if}</td><td class="num bright">{value}</td></tr>{/each}
      {#each stats.hacking as h (h.name)}<tr><td class="dim">{h.name} <Help about="hacking" /></td><td class="num bright">{int(h.coherence)} coerenza · {int(h.strength)} forza</td></tr>{/each}
    </tbody></table>
    {#each stats.problems as problem (problem)}<p class="note bad">{problem}</p>{/each}
    {#if stats.missingSkills.length}
      <details class="note warn">
        <summary>{stats.missingSkills.length} skill da allenare per usare questo fit</summary>
        <ul>{#each stats.missingSkills as s (s.id)}<li>{game.typeName(s.id)} {s.level}{#if (game.alpha[s.id] ?? 0) < s.level}<span class="tag bad">solo Omega</span>{/if}</li>{/each}</ul>
      </details>
    {/if}
  </div>
</section>

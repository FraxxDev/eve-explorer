<script lang="ts">
  import type { FitStats } from '../../lib/fitting/engine.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings, type SkillMode } from '../../lib/state/settings.svelte.ts';
  import { dec, int } from '../../lib/ui/format.ts';

  const { stats }: { stats: FitStats } = $props();
  const MODES: Record<SkillMode, string> = { none: 'Nessuna skill', alpha: 'Alpha al massimo', all5: 'Tutto a 5', pilot: 'Le mie skill' };
  const modes = $derived((Object.keys(MODES) as SkillMode[]).filter((m) => m !== 'pilot' || pilot.skills));

  const rows = $derived<[string, string][]>([
    ['Velocità massima', `${int(stats.speed)} m/s`],
    ['Allineamento', `${dec(stats.align)} s`],
    ['Velocità warp', `${dec(stats.warp)} AU/s`],
    ['Punti ferita effettivi', int(stats.ehp)],
    ['Firma', `${int(stats.signature)} m`],
    ['Capacitor', stats.capLasts === undefined ? `Stabile al ${int(stats.capStable)}%` : `Dura ${int(stats.capLasts)} s con tutto acceso`],
    ...(stats.probeStrength === undefined ? [] : [['Forza delle sonde', dec(stats.probeStrength)] as [string, string]]),
  ]);
</script>

<section class="panel">
  <header>
    <h2 class="grow">Statistiche</h2>
    <select class="input skills" aria-label="Skill usate nei calcoli" bind:value={settings.skillMode}>
      {#each modes as mode (mode)}<option value={mode}>{MODES[mode]}</option>{/each}
    </select>
  </header>
  <div class="body flush">
    <table class="table"><tbody>
      {#each rows as [label, value] (label)}<tr><td class="dim">{label}</td><td class="num bright">{value}</td></tr>{/each}
      {#each stats.hacking as h (h.name)}<tr><td class="dim" title="Resistenza e attacco del tuo virus nel minigioco">{h.name}</td><td class="num bright">{int(h.coherence)} coerenza · {int(h.strength)} forza</td></tr>{/each}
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

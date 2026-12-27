<script lang="ts">
  import type { HelpKey } from '../../../lib/i18n/index.ts';
  import { pilot } from '../../../lib/state/pilot.svelte.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import { levelOf, type SkillKey } from './skills.ts';

  const { skill, label, note = '', about }: { skill: SkillKey; label: string; note?: string; about?: HelpKey } = $props();
</script>

<label class="field"><span>{label} <b class="bright">{levelOf(skill)}</b> {note} {#if about}<Help {about} />{/if}</span><input type="range" min="0" max="5" bind:value={() => levelOf(skill), (level) => (settings[skill] = level)} disabled={!!pilot.skills} /></label>

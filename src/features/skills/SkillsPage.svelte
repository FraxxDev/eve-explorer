<script lang="ts">
  import './skills.css';
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { loadTraining } from '../../lib/data/static.ts';
  import type { SkillData } from '../../lib/data/types.ts';
  import type { DockColumn } from '../../lib/domain/dock.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { notifyError } from '../../lib/state/notices.svelte.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import { editor } from '../fit/editor.svelte.ts';
  import BoostPanel from './BoostPanel.svelte';
  import GoalPanel from './GoalPanel.svelte';
  import PlanPanel from './PlanPanel.svelte';
  import QueuePanel from './QueuePanel.svelte';

  let data = $state.raw<SkillData | undefined>();
  let failure = $state('');
  onMount(async () => {
    try {
      // I fit arrivano quando sono pronti: l'editor aspetta anche un prezzo dalla rete.
      editor.load().catch((error) => notifyError(error, t.fit.page.engineError));
      data = await loadTraining();
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  });

  const narrow = new MediaQuery('max-width: 1280px');
  const columns = $derived<DockColumn[]>(narrow.current
    ? [{ panels: [{ id: 'goal' }, { id: 'boost' }] }, { width: 380, panels: [{ id: 'plan' }, { id: 'queue' }] }]
    : [{ width: 370, panels: [{ id: 'goal' }] }, { panels: [{ id: 'boost' }] }, { width: 390, panels: [{ id: 'plan' }, { id: 'queue' }] }]);
</script>

{#snippet goal()}<GoalPanel data={data!} />{/snippet}
{#snippet boost()}<BoostPanel data={data!} />{/snippet}
{#snippet plan()}<PlanPanel data={data!} />{/snippet}
{#snippet queue()}<QueuePanel />{/snippet}

{#if data}
  <Dock page="skills" {columns} panels={[
    { id: 'goal', title: t.skills.panels.goal, view: goal, min: 260 },
    { id: 'boost', title: t.skills.panels.boost, view: boost, min: 260 },
    { id: 'plan', title: t.skills.panels.plan, view: plan, grow: 3, min: 220 },
    { id: 'queue', title: t.skills.panels.queue, view: queue, grow: 2, min: 220 },
  ]} />
{:else}<p class={failure ? 'note bad' : 'empty'}>{failure ? t.skills.unavailable(failure) : t.skills.loading}</p>{/if}

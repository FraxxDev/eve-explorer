<script lang="ts">
  import { game } from '../lib/state/game.svelte.ts';
  import Icon, { type IconName } from '../lib/ui/Icon.svelte';
  import { router, type Section } from './router.svelte.ts';

  const LINKS: { section: Section & IconName; label: string }[] = [
    { section: 'explore', label: 'Esplora' },
    { section: 'fit', label: 'Fit' },
    { section: 'sell', label: 'Vendi' },
    { section: 'market', label: 'Mercato' },
    { section: 'sites', label: 'Siti' },
    { section: 'guide', label: 'Guida' },
    { section: 'profile', label: 'Profilo' },
  ];
</script>

<nav class="neocom" aria-label="Sezioni">
  {#each LINKS as { section, label } (section)}
    <a class={{ on: router.section === section, bottom: section === 'profile', alert: section === 'profile' && game.outdated }} href="#/{section}" aria-current={router.section === section ? 'page' : undefined}>
      <Icon name={section} size={22} /><span>{label}</span>
    </a>
  {/each}
</nav>

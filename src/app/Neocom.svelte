<script lang="ts">
  import { t } from '../lib/i18n/index.ts';
  import { game } from '../lib/state/game.svelte.ts';
  import Icon, { type IconName } from '../lib/ui/Icon.svelte';
  import { router, type Section } from './router.svelte.ts';

  const LINKS: (Section & IconName)[] = ['explore', 'fit', 'sell', 'market', 'production', 'skills', 'hangar', 'wallet', 'sites', 'guide', 'profile'];
</script>

<nav class="neocom" aria-label={t.app.sectionList}>
  {#each LINKS as section (section)}
    <a class={{ on: router.section === section, bottom: section === 'profile', alert: section === 'profile' && game.outdated }} href="#/{section}" aria-current={router.section === section ? 'page' : undefined}>
      <Icon name={section} size={22} /><span>{t.app.sections[section]}</span>
    </a>
  {/each}
</nav>

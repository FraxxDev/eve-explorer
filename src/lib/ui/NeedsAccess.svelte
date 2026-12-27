<script lang="ts">
  import { go } from '../../app/router.svelte.ts';
  import { t } from '../i18n/index.ts';
  import { pilot } from '../state/pilot.svelte.ts';
</script>

<!-- Al posto dei dati personali, quando manca il login o il permesso. -->
<div class="empty stack">
  <p>{pilot.session ? t.ui.access.old : t.ui.access.none}</p>
  <button class="btn" onclick={() => go('profile')}>{pilot.session ? t.ui.access.renew : t.ui.access.connect}</button>
</div>

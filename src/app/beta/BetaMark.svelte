<script lang="ts">
  /** Scritta "beta" in un angolo, semitrasparente: non si clicca e non copre niente. */
  import './beta.css';
  import { t } from '../../lib/i18n/index.ts';
</script>

<span class="beta-mark" aria-hidden="true" title={t.beta.mark}>{t.beta.label}</span>

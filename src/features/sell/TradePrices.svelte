<script lang="ts">
  /** Subito, split e in vendita affiancati: usato in Vendi e nel calcolatore del Mercato. */
  import { t } from '../../lib/i18n/index.ts';

  const { now, split, listed, nowLabel = t.sell.trade.now, listedLabel = t.sell.trade.listed }: { now: string; split: string; listed: string; nowLabel?: string; listedLabel?: string } = $props();
</script>

<dl class="trade-prices">
  <div><dt>{nowLabel}</dt><dd>{now}</dd></div>
  <div class="split"><dt>{t.market.hubs.split}</dt><dd>{split}</dd></div>
  <div><dt>{listedLabel}</dt><dd>{listed}</dd></div>
</dl>

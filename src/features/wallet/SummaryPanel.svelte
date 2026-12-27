<script lang="ts">
  /** Saldo e da dove arrivano e finiscono gli ISK. */
  import { summarize } from '../../lib/domain/wallet.ts';
  import { locale, t } from '../../lib/i18n/index.ts';
  import { Personal } from '../../lib/state/personal.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { isk } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import NeedsAccess from '../../lib/ui/NeedsAccess.svelte';
  import { loadLedger } from './sources.ts';

  const PERIODS = [1, 7, 30, 0];
  const DAY = 86_400_000;
  const dates = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const ledger = new Personal('esi-wallet.read_character_wallet.v1', loadLedger);
  const summary = $derived(ledger.rows && summarize(ledger.rows, settings.walletDays ? Date.now() - settings.walletDays * DAY : 0));
  const net = $derived(summary ? summary.income - summary.expenses : 0);
  const oldest = $derived(ledger.rows?.at(-1)?.date);
</script>

<section class="panel summary">
  <header><h2 class="grow">{t.wallet.panels.summary} <Help about="walletSummary" /></h2>{#if pilot.wallet !== undefined}<b class="bright">{isk(pilot.wallet)} ISK</b>{/if}</header>
  <div class="body flush">
    {#if ledger.who === undefined}<NeedsAccess />
    {:else}
      <div class="row periods" role="group" aria-label={t.wallet.period}>{#each PERIODS as days (days)}<button class={['btn', { on: settings.walletDays === days }]} aria-pressed={settings.walletDays === days} onclick={() => (settings.walletDays = days)}>{t.wallet.periods(days)}</button>{/each}</div>
      {#if ledger.failure}<div class="note bad">{t.wallet.unavailable(ledger.failure)} <button class="link" onclick={ledger.retry}>{t.ui.retry}</button></div>
      {:else if !summary}<p class="empty">{t.wallet.reading}</p>
      {:else}
        <div class="numbers">
          <div class="field"><span>{t.wallet.income}</span><b class="good">{isk(summary.income)}</b></div>
          <div class="field"><span>{t.wallet.expenses}</span><b class="bright">{isk(summary.expenses)}</b></div>
          <div class="field"><span>{t.wallet.net}</span><b class={net < 0 ? 'bad' : 'good'}>{net > 0 ? '+' : ''}{isk(net)}</b></div>
        </div>
        {#if summary.rows.length}
          <table class="table"><thead><tr><th>{t.wallet.category}</th><th class="num">{t.wallet.income}</th><th class="num">{t.wallet.expenses}</th></tr></thead><tbody>
            {#each summary.rows as row (row.category)}<tr><td>{t.wallet.categories[row.category]}</td><td class={['num', row.income ? 'good' : 'dim']}>{row.income ? isk(row.income) : '–'}</td><td class={['num', row.expenses ? 'bright' : 'dim']}>{row.expenses ? isk(row.expenses) : '–'}</td></tr>{/each}
          </tbody></table>
        {:else}<p class="empty">{t.wallet.noMoves}</p>{/if}
        {#if settings.walletDays === 0 && oldest}<p class="note small">{t.wallet.since(dates.format(oldest))}</p>{/if}
      {/if}
    {/if}
  </div>
</section>

<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../lib/i18n/index.ts';
  import { play } from '../lib/ui/sound.ts';

  interface Props {
    /** Nome da salutare; undefined finché non si sa chi è collegato. */
    name?: string;
    /** I dati dell'app sono pronti. */
    ready: boolean;
    /** La scritta inizia a dissolversi: è il momento di far entrare l'app. */
    onleave: () => void;
    ondone: () => void;
  }
  const { name, ready, onleave, ondone }: Props = $props();

  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&/<>';
  const TICK = 40;
  /** Tempo in cui tutte le lettere trovano il loro posto. */
  const FORMING = 1000;
  /** Quanto resta ferma la scritta completa. */
  const HOLD = 1500;
  /** Come la transizione di .welcome in app.css. */
  const FADE = 600;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const random = () => LETTERS[Math.floor(Math.random() * LETTERS.length)];

  const text = $derived(`${t.app.welcome}${name ?? '······'}`);
  let elapsed = $state(0);
  let noise = $state.raw<string[]>([]);
  let leaving = $state(false);
  // Il nome si forma solo quando è noto.
  const settled = $derived(Math.min(name ? text.length : t.app.welcome.length, calm ? text.length : Math.floor((elapsed / FORMING) * text.length)));
  const complete = $derived(!!name && settled >= text.length);

  function leave() {
    if (!ready || leaving) return;
    leaving = true;
    play('enter');
    onleave();
    setTimeout(ondone, calm ? 0 : FADE);
  }

  onMount(() => {
    const start = performance.now();
    // setInterval e non requestAnimationFrame: deve finire anche in una scheda in secondo piano.
    const timer = setInterval(() => {
      elapsed = performance.now() - start;
      noise = Array.from(text, random);
    }, TICK);
    return () => clearInterval(timer);
  });

  $effect(() => {
    if (settled > 0 && !calm) play('letter');
  });
  $effect(() => {
    if (complete) play('welcome');
  });

  $effect(() => {
    if (!complete || !ready) return;
    const timer = setTimeout(leave, HOLD);
    return () => clearTimeout(timer);
  });
</script>

<svelte:window onkeydown={leave} />

<!-- Un clic o un tasto saltano l'animazione. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div class={['welcome', { leaving }]} role="status" aria-label={name ? text : t.app.loading} onclick={leave}>
  <p aria-hidden="true">
    {#each text as letter, i (i)}<span class={{ settled: i < settled }}><i>{letter}</i>{#if i >= settled && letter !== ' '}<b>{noise[i] ?? ''}</b>{/if}</span>{/each}
  </p>
  <div class="bar"><i style:transform="scaleX({settled / text.length})"></i></div>
  <small>{ready ? '' : t.app.loadingMap}</small>
</div>

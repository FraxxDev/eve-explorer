/** Tiene la rotta allineata alla posizione del pilota, in qualunque sezione si trovi l'utente. */
import { untrack } from 'svelte';
import { courier } from '../lib/state/courier.svelte.ts';
import { game } from '../lib/state/game.svelte.ts';
import { intel } from '../lib/state/intel.svelte.ts';
import { pilot } from '../lib/state/pilot.svelte.ts';
import { route } from '../lib/state/route.svelte.ts';
import { settings } from '../lib/state/settings.svelte.ts';

/** Il ritardo evita invii doppi mentre la rotta si perfeziona. */
const SEND_DELAY = 1500;

/** Da chiamare una volta nel componente principale. */
export function followPilot(): void {
  const here = $derived(pilot.systemId ? game.graph?.get(pilot.systemId)?.index : undefined);
  let last: number | undefined;

  $effect(() => {
    if (here === undefined) return;
    untrack(() => {
      if (here !== last) route.follow(here, last);
      last = here;
    });
  });

  // Una rotta nuova può già passare da dove sei.
  $effect(() => {
    void route.path;
    if (here !== undefined) untrack(() => route.arrive(here));
  });

  // Il traffico di CCP cambia a ogni lettura: la strada scelta prima può non essere più la migliore.
  $effect(() => {
    void intel.updated;
    untrack(() => route.review());
  });

  // Il gioco non accetta due volte lo stesso sistema: il tratto successivo parte quando finisce il primo.
  $effect(() => {
    if (pilot.session && !courier.sending && courier.needsMore) untrack(() => void courier.send());
  });

  $effect(() => {
    if (!settings.autoSend || !pilot.session || courier.sending || route.planning || route.path.length < 2 || courier.sent === route.trip) return;
    const timer = setTimeout(() => courier.send(), SEND_DELAY);
    return () => clearTimeout(timer);
  });
}

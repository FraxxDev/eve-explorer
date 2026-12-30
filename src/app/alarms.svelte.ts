/** Allarmi per camp e battaglie che compaiono sulla rotta, in qualunque sezione si trovi l'utente. Le kill sono in watch-route.ts. */
import { untrack } from 'svelte';
import { t } from '../lib/i18n/index.ts';
import { game } from '../lib/state/game.svelte.ts';
import { notify } from '../lib/state/notices.svelte.ts';
import { route } from '../lib/state/route.svelte.ts';

/** Un pericolo sparito per meno di così e poi tornato non suona di nuovo: i punteggi oscillano. */
const QUIET = 30 * 60_000;

/** Da chiamare una volta nel componente principale. */
export function watchAlarms(): void {
  const heard = new Map<string, number>();
  /** Vero se `key` non c'era da almeno QUIET; segna che adesso c'è. */
  const appeared = (key: string, now: number) => {
    const last = heard.get(key);
    heard.set(key, now);
    return last === undefined || now - last > QUIET;
  };

  $effect(() => {
    const camps = route.camps;
    const fights = route.fights;
    if (!camps.length && !fights.length) return;
    untrack(() => {
      const now = Date.now();
      const { systems } = game.graph;
      const newCamps = camps.filter((i) => appeared(`camp:${i}`, now));
      const newFights = fights.filter((f) => appeared(`fight:${f.system}:${f.fight.start}`, now));
      // Una battaglia vicina conta più di un camp: si sente solo l'allarme più grave.
      if (newFights.length) {
        const { fight, system, distance } = newFights[0];
        notify(t.explore.routePanel.fight(fight.fleet, systems[system].name, distance, fight.kills), 'bad', 'fight');
      } else if (newCamps.length) {
        notify(t.route.campAhead(systems[newCamps[0]].name), 'bad', 'camp');
      }
    });
  });
}

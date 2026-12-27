/** Elenco personale letto da CCP: si ricarica cambiando personaggio, ottenendo il permesso o a mano. */
import { untrack } from 'svelte';
import type { Access } from '../api/character.ts';
import type { Scope } from '../auth/sso.ts';
import { pilot } from './pilot.svelte.ts';

export const explain = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class Personal<T> {
  rows = $state.raw<T[] | undefined>();
  failure = $state('');
  private attempt = $state(0);
  private scope: Scope;
  /** Personaggio da leggere, se c'è il permesso. */
  who = $derived.by(() => (pilot.can(this.scope) ? pilot.session?.characterId : undefined));

  /** Da creare nell'avvio di un componente. */
  constructor(scope: Scope, load: (access: Access) => Promise<T[]>) {
    this.scope = scope;
    $effect(() => {
      void this.attempt;
      this.rows = undefined;
      this.failure = '';
      if (this.who === undefined) return;
      let current = true;
      load(untrack(() => pilot.access!)).then(
        (rows) => { if (current) this.rows = rows; },
        (e) => { if (current) this.failure = explain(e); },
      );
      return () => (current = false);
    });
  }

  retry = () => this.attempt++;
}

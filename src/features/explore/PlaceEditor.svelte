<script lang="ts">
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { MAX_NAME, placeName, removePlace, savePlace } from '../../lib/state/places.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';

  const { system }: { system: StarSystem } = $props();
  const saved = $derived(placeName(system));
  let editing = $state(false);
  let name = $state('');

  // Cambiando sistema si chiude il modulo rimasto aperto.
  $effect(() => {
    void system.id;
    editing = false;
  });

  function edit() {
    name = saved ?? '';
    editing = true;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    savePlace(system, name);
    editing = false;
  }
  const focus = (input: HTMLInputElement) => input.focus();
</script>

{#if editing}
  <form class="row" onsubmit={submit}>
    <input class="input" bind:value={name} maxlength={MAX_NAME} placeholder="Nome, es. Casa" aria-label="Nome del luogo" {@attach focus} />
    <button class="btn primary">Salva</button>
    <button class="btn icon" type="button" aria-label="Annulla" title="Annulla" onclick={() => (editing = false)}><Icon name="close" /></button>
  </form>
{:else if saved}
  <div class="row">
    <span class="place grow ellipsis"><Icon name="star" /> {saved}</span>
    <button class="btn" onclick={edit}>Rinomina</button>
    <button class="btn icon danger" aria-label="Togli dai luoghi salvati" title="Togli dai luoghi salvati" onclick={() => removePlace(system)}><Icon name="trash" /></button>
  </div>
{:else}
  <div class="row"><button class="btn grow" onclick={edit}><Icon name="star" />Salva con un nome</button><Help about="places" /></div>
{/if}

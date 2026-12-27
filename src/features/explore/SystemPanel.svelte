<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { allianceName } from '../../lib/api/esi.ts';
  import { RELIC_VALUE } from '../../lib/data/pirates.ts';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { notifyError } from '../../lib/state/notices.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { ago, dec, isk } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import PilotsInput from './PilotsInput.svelte';
  import PlaceEditor from './PlaceEditor.svelte';
  import { view } from './view.svelte.ts';

  const { system }: { system: StarSystem } = $props();
  const risk = $derived(intel.riskOf(system));
  const activity = $derived((void intel.version, intel.activityOf(system.id)));
  const kills = $derived((void intel.version, intel.killsIn(system.id).filter((k) => !k.npc)));
  const owner = $derived((void intel.version, intel.ownerOf(system.id)));
  const avoided = $derived(settings.avoid.includes(system.id));

  $effect(() => {
    if (system.regionId < 11_000_000 && !intel.hasRegion(system.regionId)) intel.loadRegion(system.regionId).catch((e) => notifyError(e, 'zKillboard'));
  });

  function toggleAvoid() {
    settings.avoid = avoided ? settings.avoid.filter((id) => id !== system.id) : [...settings.avoid, system.id];
    if (!avoided && route.remaining.includes(system.index)) route.recheck();
  }
</script>

<section class="panel system">
  <header>
    <Sec value={system.security} /><h2 class="grow">{system.name}</h2>
    <button class="btn icon quiet" aria-label="Chiudi" onclick={() => (view.selected = undefined)}><Icon name="close" /></button>
  </header>
  <div class="body stack">
    <div class="row">
      <Score score={risk.score} large />
      <div>
        <p>{system.region} <span class="dim">› {system.constellation}</span></p>
        <p class="dim small">
          {#if system.pirate}{system.pirate}{#if system.band === 'null' && RELIC_VALUE[system.pirate]}, relic da circa {dec(RELIC_VALUE[system.pirate])} M <Help about="relic" />{/if}{/if}
          {#if system.stations}· {system.stations} stazioni NPC{/if}
        </p>
        {#if owner}{#await allianceName(owner) then name}<p class="small">Territorio di {name} <Help about="owner" /></p>{:catch}{''}{/await}{/if}
      </div>
    </div>
    {#if risk.campSuspected}<p class="note bad">Possibile gate camp: evita di saltare qui adesso. <Help about="camp" /></p>{/if}

    <div class="system-actions">
      <button class="btn" onclick={() => { route.goTo(system.index); view.focus(route.path); }}><Icon name="flag" />Rotta qui</button>
      <button class="btn" onclick={() => route.extend(system.index)} disabled={!route.path.length}><Icon name="plus" />Aggiungi tappa</button>
      <button class="btn" onclick={() => (settings.startSystem = system.id)}><Icon name="explore" />Parti da qui</button>
      <button class={['btn danger', { on: avoided }]} title="Giri e rotte non passeranno da qui" onclick={toggleAvoid}><Icon name="ban" />{avoided ? 'Non evitare' : 'Evita'}</button>
      <button class="btn wide" onclick={() => (view.inside = system.index)}><Icon name="orbit" />Guarda gate e stazioni</button>
    </div>

    <PlaceEditor {system} />

    <div>
    <h3>Nell'ultima ora <Help about="activity" /></h3>
    <dl class="stats">
      <div><dt>Salti</dt><dd>{activity.jumps}</dd></div>
      <div><dt>Navi perse</dt><dd>{activity.shipKills}</dd></div>
      <div><dt>Capsule</dt><dd>{activity.podKills}</dd></div>
      <div><dt>NPC uccisi</dt><dd>{activity.npcKills}</dd></div>
    </dl>
    </div>
    <PilotsInput {system} />

    <div>
      <h3>Perché questo punteggio <Help about="score" /></h3>
      <ul class="reasons">
        {#each risk.reasons as reason (reason.text)}<li><span class="grow">{reason.text}</span>{#if reason.points}<span class="bad">{reason.points}</span>{/if}</li>
        {:else}<li class="good">Nessun segnale di pericolo</li>{/each}
      </ul>
    </div>

    <div>
      <h3>Kill PvP nelle 24 ore <Help about="kills" /></h3>
      <ul class="reasons">
        {#each kills.slice(0, 8) as kill (kill.id)}
          <li><a class="grow ellipsis" href="https://zkillboard.com/kill/{kill.id}/" target="_blank" rel="noreferrer">{game.typeName(kill.victimShip)}</a><span class="dim small">{isk(kill.value)}</span><span class="small">{ago(kill.time)}</span></li>
        {:else}<li class="dim">{intel.version >= 0 && intel.hasRegion(system.regionId) ? 'Nessuna' : 'Carico da zKillboard…'}</li>{/each}
      </ul>
    </div>
  </div>
</section>

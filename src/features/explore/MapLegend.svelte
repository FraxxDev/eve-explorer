<script lang="ts">
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import { COLOR_MODES, SCALES, view } from './view.svelte.ts';

  const scale = $derived(SCALES[view.mode]);
</script>

<section class="panel legend" aria-label="Legenda della mappa">
  <header>
    <h2 class="grow">Legenda</h2>
    <button class="btn icon quiet" title="Chiudi" aria-label="Chiudi la legenda" onclick={() => (settings.showLegend = false)}><Icon name="close" size={16} /></button>
  </header>
  <div class="body stack">
    <div>
      <h3>Ogni punto è un sistema. Colore: {COLOR_MODES[view.mode]}</h3>
      <div class="scale" style:background="linear-gradient(90deg, {scale.colors.join(', ')})"></div>
      <div class="ends"><span>{scale.from}</span><span>{scale.to}</span></div>
      <p class="dim small">{scale.note}</p>
    </div>
    <ul class="symbols">
      <li><svg viewBox="0 0 24 24" class="kill"><circle cx="12" cy="12" r="3" class="dot" /><circle cx="12" cy="12" r="10" class="wave" /></svg>
        <span><b>Cerchio rosso che pulsa</b>: nave appena distrutta da altri giocatori. Svanisce in 20 secondi{settings.liveKills ? '' : ' (ora spento: si attiva in Profilo)'}</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M1 12h22" stroke="var(--route)" stroke-width="3" /><path d="M1 12h22" stroke="#fff3d8" stroke-width="2" stroke-dasharray="3 6" /></svg>
        <span><b>Linea arancione</b>: la tua rotta; a puntini il ritorno</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#17110a" stroke="var(--route)" stroke-width="1.5" /><text x="12" y="16">1</text></svg>
        <span><b>Numero</b>: tappa da esplorare, ✓ se già fatta</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M12 3l7 16-7-4-7 4z" fill="var(--accent)" /></svg>
        <span><b>Freccia azzurra</b>: tu, se hai fatto il login</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="var(--accent)" stroke-width="2" /></svg>
        <span><b>Cerchio azzurro</b>: sistema selezionato</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" stroke="var(--place)" stroke-width="2" /></svg>
        <span><b>Cerchio dorato con ★</b>: luogo che hai salvato con un nome</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="var(--bad)" stroke-width="2" /></svg>
        <span><b>X rossa</b>: sistema che hai scelto di evitare</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M1 8h22" stroke="#7a94a0" /><path d="M1 16h22" stroke="#99699f" /></svg>
        <span><b>Linee sottili</b>: gate; viola se portano in un'altra regione</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M1 12h22" stroke="rgb(178 132 230)" stroke-width="1.5" stroke-dasharray="4 4" /></svg>
        <span><b>Tratteggio viola</b>: wormhole, se li attivi</span></li>
    </ul>
    <p class="dim small">Trascina per spostarti, usa la rotella per lo zoom. Clicca un sistema per vedere punteggio, motivi e kill recenti.</p>
  </div>
</section>

/**
 * Comando per Hyprland con la configurazione in Lua: l'overlay nasce col nome generico del browser e prende il suo
 * titolo subito dopo, quindi le window_rule (valutate all'apertura) non lo vedono. Questo reagisce al cambio di titolo.
 * Niente `pin`: su Hyprland mostrerebbe la finestrella in ogni spazio di lavoro. Mobile basta a stare sopra a EVE affiancato.
 * Provato su Hyprland 0.57. Lo stesso testo sta nel README: se lo cambi, aggiorna anche lì.
 */
import { REPOSITORY } from '../../lib/config.ts';
import { language } from '../../lib/i18n/index.ts';

/** Misura in cui l'overlay si apre; la stessa chiesta al browser. Larga abbastanza per due pagine affiancate. */
export const OVERLAY_SIZE = { width: 380, height: 420 };
/** Larghezza minima di una pagina: la stessa di `.ov-pages` in overlay.css. */
export const PAGE_WIDTH = 170;

export function hyprlandHook(title: string, comment: readonly string[]): string {
  return [
    ...comment.map((line) => `-- ${line}`),
    'hl.on("window.title", function(w)',
    `    if w.floating or not tostring(w.title):find("^${title}") then return end`,
    '    local target = "address:" .. w.address',
    '    hl.dispatch(hl.dsp.window.float({ action = "enable", window = target }))',
    `    hl.dispatch(hl.dsp.window.resize({ x = ${OVERLAY_SIZE.width}, y = ${OVERLAY_SIZE.height}, relative = false, window = target }))`,
    'end)',
  ].join('\n');
}

/** Guida nel README della lingua scelta. */
export const hyprlandGuide = (): string => (language === 'it' ? `${REPOSITORY}/blob/main/README.it.md#overlay-su-hyprland` : `${REPOSITORY}#overlay-on-hyprland`);

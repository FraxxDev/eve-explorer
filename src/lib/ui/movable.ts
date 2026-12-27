/** Schede trascinabili dalla barra del titolo. La posizione si salva nelle preferenze. */
import { settings } from '../state/settings.svelte.ts';

type Point = [number, number];

const WIDE = matchMedia('(min-width: 961px)');
/** Pixel oltre i quali un clic diventa uno spostamento. */
const THRESHOLD = 4;
/** Parte della scheda che resta sempre visibile. */
const VISIBLE = 120;
const HEADER = 34;
const CONTROLS = 'button, input, select, textarea, a, label';
const PANELS = '.panel:not(.study .panel)';

/** Nome stabile della scheda: la sua classe, oppure il titolo. */
function nameOf(panel: HTMLElement): string {
  const own = [...panel.classList].find((c) => !['panel', 'moved', 'front'].includes(c));
  return own ?? panel.querySelector('header h2')?.firstChild?.textContent?.trim() ?? '';
}

/** Proprietà gestite qui: scritte sulla scheda perché alcune sezioni hanno una posizione propria. */
const OWN_STYLES = ['position', 'inset', 'margin', 'width', 'height'];

function release(panel: HTMLElement): void {
  panel.classList.remove('moved');
  for (const property of OWN_STYLES) panel.style.removeProperty(property);
}

/** Stacca la scheda dalla pagina senza cambiarle dimensioni. */
function detach(panel: HTMLElement): void {
  release(panel);
  const { width, height } = panel.getBoundingClientRect();
  panel.classList.add('moved');
  Object.assign(panel.style, { position: 'fixed', inset: 'auto', margin: '0', width: `${width}px` });
  // L'altezza si fissa solo se la decideva la pagina: altrimenti la scheda deve poter crescere.
  if (Math.abs(panel.getBoundingClientRect().height - height) > 1) panel.style.height = `${height}px`;
}

/** Da agganciare al contenitore delle sezioni; si riesegue quando le posizioni cambiano o vengono azzerate. */
export function movablePanels(section: () => string) {
  return (area: HTMLElement) => {
    const layout = settings.layout;
    const keyOf = (panel: HTMLElement) => `${section()}/${nameOf(panel)}`;
    const panels = () => area.querySelectorAll<HTMLElement>(PANELS);

    /** Posiziona una scheda staccata, senza farla uscire dallo schermo. */
    function place(panel: HTMLElement, [x, y]: Point): Point {
      const limits = area.getBoundingClientRect();
      const clamp = (v: number, min: number, max: number) => Math.round(Math.max(min, Math.min(v, max)));
      const at: Point = [clamp(x, VISIBLE - panel.offsetWidth, limits.width - VISIBLE), clamp(y, 0, limits.height - HEADER)];
      panel.style.left = `${limits.left + at[0]}px`;
      panel.style.top = `${limits.top + at[1]}px`;
      return at;
    }

    function apply(): void {
      for (const panel of panels()) {
        const at = WIDE.matches ? layout[keyOf(panel)] : undefined;
        if (at) {
          detach(panel);
          place(panel, at);
        } else if (panel.classList.contains('moved')) release(panel);
      }
    }

    function grab(event: PointerEvent): void {
      const target = event.target as HTMLElement;
      const header = target.closest<HTMLElement>('.panel > header');
      const panel = header?.parentElement;
      if (!header || !panel?.matches(PANELS) || event.button || !WIDE.matches || target.closest(CONTROLS)) return;
      const [box, limits] = [panel.getBoundingClientRect(), area.getBoundingClientRect()];
      let at: Point | undefined;
      const move = (e: PointerEvent) => {
        const [dx, dy] = [e.clientX - event.clientX, e.clientY - event.clientY];
        if (!at) {
          if (Math.hypot(dx, dy) < THRESHOLD) return;
          if (!panel.classList.contains('moved')) detach(panel);
          area.querySelector('.front')?.classList.remove('front');
          panel.classList.add('front');
        }
        at = place(panel, [box.left - limits.left + dx, box.top - limits.top + dy]);
      };
      const drop = () => {
        header.removeEventListener('pointermove', move);
        if (at) settings.layout = { ...layout, [keyOf(panel)]: at };
      };
      header.setPointerCapture(event.pointerId);
      header.addEventListener('pointermove', move);
      header.addEventListener('lostpointercapture', drop, { once: true });
    }

    // Le schede compaiono e spariscono con la sezione e con le scelte dell'utente.
    const watcher = new MutationObserver((changes) => {
      const added = changes.flatMap((c) => [...c.addedNodes]).filter((n) => n instanceof HTMLElement);
      if (added.some((n) => n.matches('.panel') || n.querySelector('.panel'))) apply();
    });
    apply();
    watcher.observe(area, { childList: true, subtree: true });
    area.addEventListener('pointerdown', grab);
    addEventListener('resize', apply);
    return () => {
      watcher.disconnect();
      area.removeEventListener('pointerdown', grab);
      removeEventListener('resize', apply);
    };
  };
}

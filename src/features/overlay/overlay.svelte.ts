/**
 * Finestrella sempre in primo piano sopra agli altri programmi (Document Picture-in-Picture: Chromium e Firefox dalla 151).
 * Condivide lo stato con la pagina: i blocchi si aggiornano da soli. Su Windows e X11 posizione e misura le ricorda il browser; su Wayland decide il compositor.
 * Il titolo (t.overlay.title) arriva dopo l'apertura: le regole dei compositor lo cercano, non cambiarlo.
 * Non può essere trasparente né lasciar passare i clic: è una finestra normale del browser.
 */
import { mount, unmount } from 'svelte';
import { t } from '../../lib/i18n/index.ts';
import { notifyError } from '../../lib/state/notices.svelte.ts';
import { OVERLAY_SIZE } from './hyprland.ts';
import Overlay from './Overlay.svelte';

interface PictureInPicture {
  requestWindow(options?: { width?: number; height?: number; disallowReturnToOpener?: boolean }): Promise<Window>;
}

const api = (globalThis as { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture;

/**
 * Copia gli stili della pagina: la finestrella nasce vuota. Si copiano i fogli interi e non le singole regole,
 * perché Chrome, riscrivendo una regola, perde le scorciatoie con var() (per esempio `font`).
 */
function copyStyles(target: Document): void {
  for (const node of document.querySelectorAll<HTMLStyleElement | HTMLLinkElement>('style, link[rel="stylesheet"]')) {
    const copy = target.importNode(node, true);
    // La copia appartiene all'altra finestra: si controlla l'originale. L'indirizzo intero vale anche da lì.
    if (node instanceof HTMLLinkElement) (copy as HTMLLinkElement).href = node.href;
    target.head.append(copy);
  }
}

class OverlayWindow {
  readonly supported = !!api;
  open = $state(false);
  private window?: Window;

  async toggle(): Promise<void> {
    if (this.window) this.window.close();
    else await this.show();
  }

  /** Va chiamata da un clic: il browser non apre la finestrella da solo. */
  private async show(): Promise<void> {
    if (!api) return;
    try {
      const win = await api.requestWindow({ ...OVERLAY_SIZE, disallowReturnToOpener: true });
      copyStyles(win.document);
      win.document.documentElement.lang = document.documentElement.lang;
      win.document.title = t.overlay.title;
      win.document.body.classList.add('overlay-window');
      const view = mount(Overlay, { target: win.document.body, props: { win } });
      this.window = win;
      this.open = true;
      win.addEventListener('pagehide', () => {
        void unmount(view);
        this.window = undefined;
        this.open = false;
      }, { once: true });
    } catch (error) {
      notifyError(error, t.overlay.failed);
    }
  }
}

export const overlay = new OverlayWindow();

/** Schede della pagina aperta, per il menu "Schede" nella barra in alto. */
export interface OpenDock {
  panels: { id: string; title: string; hidden: boolean }[];
  /** Vero se l'utente ha cambiato qualcosa. */
  changed: boolean;
  toggle: (id: string) => void;
  reset: () => void;
}

class Docks {
  current = $state.raw<OpenDock | undefined>();
}

export const docks = new Docks();

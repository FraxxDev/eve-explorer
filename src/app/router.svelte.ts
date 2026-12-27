/** Navigazione tra le sezioni tramite l'hash dell'indirizzo (#/explore). */
export const SECTIONS = ['explore', 'fit', 'sell', 'market', 'production', 'skills', 'hangar', 'wallet', 'sites', 'guide', 'profile'] as const;
export type Section = (typeof SECTIONS)[number];

const read = (): Section => {
  const name = location.hash.replace('#/', '') as Section;
  return SECTIONS.includes(name) ? name : 'explore';
};

class Router {
  section = $state<Section>(read());
  constructor() {
    addEventListener('hashchange', () => (this.section = read()));
  }
}

export const router = new Router();
export const go = (section: Section) => (location.hash = `/${section}`);

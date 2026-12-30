/** Siti di terze parti consigliati nella Guida: la spiegazione di ognuno sta in `t.guide.links.about`, con la stessa chiave. */
import { t } from '../../lib/i18n/index.ts';

type Key = keyof typeof t.guide.links.about;

const SITES: [Key, string, string][] = [
  ['dotlan', 'Dotlan EveMaps', 'https://evemaps.dotlan.net/'],
  ['anoikis', 'Anoikis', 'https://anoik.is/'],
  ['ellatha', 'Ellatha', 'https://www.ellatha.com/eve/'],
  ['eveScout', 'EVE-Scout', 'https://www.eve-scout.com/'],
  ['janice', 'Janice', 'https://janice.e-351.com/'],
  ['tycoon', 'EVE Tycoon', 'https://evetycoon.com/'],
  ['ravworks', 'Ravworks', 'https://ravworks.com/'],
  ['pyfa', 'Pyfa', 'https://github.com/pyfa-org/Pyfa'],
  ['eveshipfit', 'EVEShip.fit', 'https://eveship.fit/'],
  ['workbench', 'EVE Workbench', 'https://eveworkbench.com/'],
  ['uniWiki', 'EVE University Wiki', 'https://wiki.eveuniversity.org/'],
  ['zkill', 'zKillboard', 'https://zkillboard.com/'],
  ['evekill', 'EVE-KILL', 'https://eve-kill.com/'],
];

export const LINKS = SITES.map(([key, name, url]) => ({ name, url, about: t.guide.links.about[key] }));
/** Dove revocare i permessi dati ad altri siti. */
export const AUTHORIZED_APPS = 'https://developers.eveonline.com/authorized-apps';

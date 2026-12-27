/** Finestre aperte nel client di gioco. */
import { getOnline, openMarketDetails } from '../api/character.ts';
import { t } from '../i18n/index.ts';
import { game } from './game.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { pilot } from './pilot.svelte.ts';

/** Apre un oggetto nel mercato del gioco. CCP accetta il comando anche a gioco chiuso: in quel caso si avvisa. */
export async function openInGame(type: number): Promise<void> {
  const { access } = pilot;
  if (!access) return;
  if (!pilot.can('esi-ui.open_window.v1')) return notify(t.ui.gameWindow.permission, 'warn');
  try {
    const [, online] = await Promise.all([openMarketDetails(access, type), pilot.can('esi-location.read_online.v1') ? getOnline(access).catch(() => true) : true]);
    if (online) notify(t.ui.gameWindow.opened(game.typeName(type)), 'good');
    else notify(t.ui.gameWindow.offline, 'warn');
  } catch (error) {
    notifyError(error, t.ui.gameWindow.failed);
  }
}

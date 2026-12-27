import type { ui as it } from '../it/ui.ts';

export const ui: typeof it = {
  now: 'just now',
  duration: (days: number, hours: number, minutes: number) => (days ? `${days} d ${hours} h` : hours ? `${hours} h ${minutes} min` : `${minutes} min`),
  minutesAgo: (minutes) => `${minutes} min ago`,
  hoursAgo: (hours, minutes) => `${hours} h ${minutes} min ago`,
  explanation: 'Explanation',
  systemName: 'System name',
  score: 'Estimated safety: 100 is the best',
  hidePanel: 'Hide this panel',
  hidePanelNamed: (title) => `Hide ${title}`,
  panelHidden: 'Panel hidden. To bring it back: "Panels", in the top bar',
  divider: 'Border between panels',
  dividerHint: 'Drag to resize, double-click for the automatic size',
  access: {
    none: 'Connect your character to see your own data here.',
    old: 'You logged in before this feature existed, so it lacks the permission it needs.',
    connect: 'Connect character',
    renew: 'Update permissions',
  },
  retry: 'Try again',
  structure: 'Player structure',
  openInMarket: 'Open in the Market',
  gameWindow: {
    button: 'Open in game',
    hint: 'Open in the game market',
    named: (name) => `Open ${name} in the game market`,
    opened: (name) => `${name}: opened in the game market`,
    offline: 'CCP says you are not in the game right now: the window only opens while EVE is running.',
    permission: 'Opening windows in the game needs a new permission: update it from Profile',
    failed: 'Opening in game',
  },
};

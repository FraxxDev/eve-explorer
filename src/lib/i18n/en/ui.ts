import type { ui as it } from '../it/ui.ts';

export const ui: typeof it = {
  now: 'just now',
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
};

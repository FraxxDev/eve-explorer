/** Messaggi brevi mostrati in basso a destra. */
import type { AlarmName } from '../ui/sound.ts';

export type NoticeKind = 'info' | 'good' | 'warn' | 'bad';

export interface Notice {
  id: number;
  kind: NoticeKind;
  text: string;
  /** Allarme da suonare al posto del suono solito. */
  alarm?: AlarmName;
}

const LIFETIME = 7000;
let counter = 0;

export const notices = $state<Notice[]>([]);

export function dismiss(id: number): void {
  const i = notices.findIndex((n) => n.id === id);
  if (i >= 0) notices.splice(i, 1);
}

export function notify(text: string, kind: NoticeKind = 'info', alarm?: AlarmName): void {
  const id = ++counter;
  notices.push({ id, kind, text, alarm });
  if (notices.length > 4) notices.shift();
  setTimeout(() => dismiss(id), LIFETIME);
}

export const notifyError = (error: unknown, context: string): void =>
  notify(`${context}: ${error instanceof Error ? error.message : String(error)}`, 'bad');

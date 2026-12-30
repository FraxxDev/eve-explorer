/** Formattazione di numeri, ISK, tempi e sicurezza. */
import { displaySecurity } from '../domain/graph.ts';
import { locale, t } from '../i18n/index.ts';

const integer = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
const precise = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const int = (n: number) => integer.format(n);
export const dec = (n: number) => decimal.format(n);

export function isk(n: number): string {
  const size = Math.abs(n);
  if (size >= 1e9) return `${precise.format(n / 1e9)} B`;
  if (size >= 1e6) return `${precise.format(n / 1e6)} M`;
  if (size >= 1e4) return `${integer.format(n / 1e3)} k`;
  return integer.format(n);
}

/** Prezzo per pezzo, con i decimali quando contano. */
export const price = (n: number) => (n >= 1e9 ? isk(n) : n >= 1000 ? integer.format(n) : precise.format(n));
export const percent = (n: number) => `${n > 0 ? '+' : ''}${decimal.format(n * 100)}%`;

export function ago(time: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - time) / 60_000));
  if (minutes < 1) return t.ui.now;
  if (minutes < 60) return t.ui.minutesAgo(minutes);
  return t.ui.hoursAgo(Math.floor(minutes / 60), minutes % 60);
}

const hours = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
/** Ora del giorno, nel fuso di chi guarda. */
export const clock = (time: number) => hours.format(time);

/** Durata in giorni, ore e minuti: le due unità più grandi. */
export function duration(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  return t.ui.duration(Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60);
}

export const SECURITY_COLORS = ['#8d3264', '#8a2a2a', '#c22a2a', '#d1480f', '#dc6c06', '#efee7f', '#71e554', '#61daa6', '#4ecef8', '#3a9aeb', '#2e74df'];

export const securityColor = (raw: number) => SECURITY_COLORS[Math.max(0, Math.round(displaySecurity(raw) * 10))];
export const securityText = (raw: number) => displaySecurity(raw).toFixed(1);

/** Rosso → ambra → verde per il punteggio 0-100. */
export function riskColor(score: number): string {
  const hue = score < 50 ? (score / 50) * 38 : 38 + ((score - 50) / 50) * 112;
  return `hsl(${hue.toFixed(0)} 62% 54%)`;
}

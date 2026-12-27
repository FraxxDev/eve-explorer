/** Login EVE (OAuth 2.0 con PKCE): la password resta sul sito CCP, qui arrivano solo i token. */
import { CALLBACK_URL } from '../config.ts';

const AUTHORIZE = 'https://login.eveonline.com/v2/oauth/authorize';
const TOKEN = 'https://login.eveonline.com/v2/oauth/token';

export const SCOPES = [
  'esi-location.read_location.v1',
  'esi-location.read_ship_type.v1',
  'esi-ui.write_waypoint.v1',
  'esi-skills.read_skills.v1',
  'esi-wallet.read_character_wallet.v1',
  'esi-fittings.read_fittings.v1',
  'esi-fittings.write_fittings.v1',
  'esi-assets.read_assets.v1',
];

export interface Session {
  clientId: string;
  characterId: number;
  name: string;
  accessToken: string;
  refreshToken: string;
  expires: number;
}

export class LoginExpired extends Error {}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

const PENDING = 'eve-login';

export async function beginLogin(clientId: string): Promise<void> {
  const verifier = random();
  const state = random();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  sessionStorage.setItem(PENDING, JSON.stringify({ clientId, verifier, state }));
  const query = new URLSearchParams({
    response_type: 'code', redirect_uri: CALLBACK_URL, client_id: clientId, scope: SCOPES.join(' '),
    code_challenge: base64url(new Uint8Array(digest)), code_challenge_method: 'S256', state,
  });
  location.assign(`${AUTHORIZE}?${query}`);
}

/** Completa il login se la pagina è stata aperta dal ritorno di CCP. */
export async function finishLogin(): Promise<Session | undefined> {
  const query = new URLSearchParams(location.search);
  const code = query.get('code');
  const failure = query.get('error_description') ?? query.get('error');
  if (!code && !failure) return undefined;
  // Toglie il codice dall'indirizzo, poi cambia sezione (replaceState da solo non avvisa il router).
  history.replaceState(null, '', location.pathname);
  location.hash = '#/profile';
  const saved = sessionStorage.getItem(PENDING);
  sessionStorage.removeItem(PENDING);
  if (failure) throw new Error(`CCP ha rifiutato il login: ${failure}`);
  const pending = saved && JSON.parse(saved);
  if (!pending || pending.state !== query.get('state')) throw new Error('Login non valido o scaduto: riprova');
  return exchange(pending.clientId, { grant_type: 'authorization_code', code: code!, code_verifier: pending.verifier });
}

export const refresh = (session: Session) =>
  exchange(session.clientId, { grant_type: 'refresh_token', refresh_token: session.refreshToken });

async function exchange(clientId: string, fields: Record<string, string>): Promise<Session> {
  const response = await fetch(TOKEN, { method: 'POST', body: new URLSearchParams({ ...fields, client_id: clientId }) });
  if (response.status === 400 || response.status === 401) throw new LoginExpired('Accesso scaduto: fai di nuovo il login');
  if (!response.ok) throw new Error(`Login non riuscito (HTTP ${response.status})`);
  const token = await response.json();
  const claims = readClaims(token.access_token);
  return {
    clientId, name: claims.name, characterId: Number(claims.sub.split(':').at(-1)),
    accessToken: token.access_token, refreshToken: token.refresh_token,
    expires: Date.now() + token.expires_in * 1000,
  };
}

/** Il token arriva direttamente da CCP via HTTPS: qui si leggono solo nome e id. */
function readClaims(jwt: string): { sub: string; name: string } {
  const payload = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))));
}

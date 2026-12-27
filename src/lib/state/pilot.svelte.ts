/** Personaggio collegato: sessione, posizione, nave e skill. */
import type { Access } from '../api/character.ts';
import { getLocation, getShip, getSkills, getWallet } from '../api/character.ts';
import { finishLogin, grantedScopes, LoginExpired, refresh, SCOPES, type Scope, type Session } from '../auth/sso.ts';
import { ACCOUNTING_SKILL, BROKER_SKILL } from '../config.ts';
import { db } from '../db.ts';
import { game } from './game.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { settings, type SkillMode } from './settings.svelte.ts';
import { t } from '../i18n/index.ts';

const LOCATION_EVERY = 10_000;
const DETAILS_EVERY = 5 * 60_000;

class Pilot {
  session = $state.raw<Session | undefined>();
  systemId = $state<number | undefined>();
  ship = $state.raw<{ name: string; typeId: number } | undefined>();
  wallet = $state<number | undefined>();
  skills = $state.raw<Record<number, number> | undefined>();
  private refreshing: Promise<Session> | undefined;
  private timers: ReturnType<typeof setInterval>[] = [];

  /** Accesso alle API del personaggio, o undefined se non collegato. */
  get access(): Access | undefined {
    return this.session && { characterId: this.session.characterId, token: () => this.token() };
  }

  private granted = $derived(this.session ? grantedScopes(this.session) : new Set<string>());
  can = (scope: Scope): boolean => this.granted.has(scope);
  /** Permessi aggiunti all'app dopo l'ultimo login. */
  get missing(): Scope[] {
    return this.session ? SCOPES.filter((s) => !this.granted.has(s)) : [];
  }

  /** Nome salvato dall'ultimo login, senza aspettare la rete. */
  async savedName(): Promise<string | undefined> {
    return (await db.get<Session>('session', 'main'))?.name;
  }

  async start(): Promise<void> {
    try {
      const fresh = await finishLogin();
      if (fresh) {
        await db.set('session', 'main', fresh);
        settings.skillMode = 'pilot';
        notify(t.profile.pilot.connected(fresh.name), 'good');
      }
    } catch (error) {
      notifyError(error, t.profile.login.label);
    }
    this.session = await db.get<Session>('session', 'main');
    if (this.session) this.poll();
  }

  async logout(): Promise<void> {
    this.timers.forEach(clearInterval);
    this.timers = [];
    this.session = this.systemId = this.ship = this.wallet = this.skills = undefined;
    if (settings.skillMode === 'pilot') settings.skillMode = 'alpha';
    await db.delete('session', 'main');
  }

  private async token(): Promise<string> {
    const session = this.session;
    if (!session) throw new LoginExpired(t.profile.pilot.none);
    if (session.expires - Date.now() > 60_000) return session.accessToken;
    // CCP può cambiare il refresh token: un solo rinnovo alla volta.
    this.refreshing ??= refresh(session).then(async (next) => {
      this.session = next;
      await db.set('session', 'main', next);
      return next;
    }).finally(() => (this.refreshing = undefined));
    return (await this.refreshing).accessToken;
  }

  private poll(): void {
    const guard = (job: () => Promise<void>) => () => job().catch((error) => {
      if (!(error instanceof LoginExpired)) return;
      notifyError(error, t.profile.login.label);
      void this.logout();
    });
    const locate = guard(async () => {
      this.systemId = await getLocation(this.access!);
    });
    const details = guard(async () => {
      const access = this.access!;
      const [ship, wallet, skills] = await Promise.all([getShip(access), getWallet(access), getSkills(access)]);
      this.ship = { name: ship.ship_name, typeId: ship.ship_type_id };
      this.wallet = wallet;
      this.skills = skills;
      settings.accounting = skills[ACCOUNTING_SKILL] ?? 0;
      settings.broker = skills[BROKER_SKILL] ?? 0;
    });
    void locate();
    void details();
    this.timers = [setInterval(locate, LOCATION_EVERY), setInterval(details, DETAILS_EVERY)];
  }

  /** Livelli di skill da usare nei calcoli dei fit. */
  skillsFor(mode: SkillMode): Record<number, number> {
    if (mode === 'pilot' && this.skills) return this.skills;
    if (mode === 'none') return {};
    if (mode === 'all5') return Object.fromEntries(Object.keys(game.skills).map((id) => [id, 5]));
    return game.alpha;
  }
}

export const pilot = new Pilot();

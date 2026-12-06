import { Injectable, computed, signal } from '@angular/core';
import type { AuthUser, LoginResponse, Permission, RefreshResponse } from '@core/models';

interface Session {
  accessToken: string;
  refreshToken: string;
  /** epoch em ms em que o accessToken expira. */
  expiresAt: number;
  user: AuthUser;
  remember: boolean;
}

const STORAGE_KEY = 'twl.session';

function read(storage: Storage | undefined): Session | null {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function safeStorage(kind: 'local' | 'session'): Storage | undefined {
  try {
    return kind === 'local' ? localStorage : sessionStorage;
  } catch {
    return undefined;
  }
}

/** Estado de autenticação (signals) persistido em localStorage ("manter conectado") ou sessionStorage. */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly _session = signal<Session | null>(
    read(safeStorage('session')) ?? read(safeStorage('local')),
  );

  readonly session = this._session.asReadonly();
  readonly user = computed(() => this._session()?.user ?? null);
  readonly accessToken = computed(() => this._session()?.accessToken ?? null);
  readonly isAuthenticated = computed(() => this._session() !== null);
  readonly isPlatformAdmin = computed(() => this.user()?.role === 'platform_admin');

  setSession(res: LoginResponse, remember: boolean) {
    this.persist({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      expiresAt: Date.now() + res.expiresIn * 1000,
      user: res.user,
      remember,
    });
  }

  updateTokens(res: RefreshResponse) {
    const current = this._session();
    if (!current) return;
    this.persist({
      ...current,
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      expiresAt: Date.now() + res.expiresIn * 1000,
    });
  }

  clear() {
    this._session.set(null);
    safeStorage('session')?.removeItem(STORAGE_KEY);
    safeStorage('local')?.removeItem(STORAGE_KEY);
  }

  /** 'write' implica 'read' no mesmo recurso. */
  can(permission: Permission): boolean {
    const user = this.user();
    if (!user) return false;
    if (user.permissions.includes(permission)) return true;
    const [resource, action] = permission.split(':');
    return action === 'read' && user.permissions.includes(`${resource}:write` as Permission);
  }

  private persist(session: Session) {
    this._session.set(session);
    const target = safeStorage(session.remember ? 'local' : 'session');
    const other = safeStorage(session.remember ? 'session' : 'local');
    other?.removeItem(STORAGE_KEY);
    target?.setItem(STORAGE_KEY, JSON.stringify(session));
  }
}

import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, shareReplay, tap, throwError } from 'rxjs';
import { AuthApi } from '@core/api/auth.api';
import type { AuthUser, LoginRequest, LoginResponse, RefreshResponse } from '@core/models';
import { AuthStore } from './auth.store';

/** Rota inicial de cada perfil após o login. */
export function homePathFor(user: AuthUser | null): string {
  if (!user) return '/login';
  if (user.role === 'platform_admin') return '/plataforma/tenants';
  if (user.role === 'cashier') return '/pdv';
  return '/dashboard';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly store = inject(AuthStore);
  private readonly router = inject(Router);

  private refreshInFlight$: Observable<RefreshResponse> | null = null;

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.api
      .login(request)
      .pipe(tap((res) => this.store.setSession(res, request.rememberMe ?? false)));
  }

  /** Renova o accessToken; chamadas simultâneas compartilham a mesma requisição. */
  refresh(): Observable<RefreshResponse> {
    const refreshToken = this.store.session()?.refreshToken;
    if (!refreshToken) {
      return throwError(() => new Error('no-refresh-token'));
    }
    this.refreshInFlight$ ??= this.api.refresh({ refreshToken }).pipe(
      tap((res) => this.store.updateTokens(res)),
      finalize(() => (this.refreshInFlight$ = null)),
      shareReplay(1),
    );
    return this.refreshInFlight$;
  }

  logout(redirect = true) {
    const refreshToken = this.store.session()?.refreshToken;
    if (refreshToken) {
      // Melhor esforço: a sessão local é encerrada mesmo que a API falhe.
      this.api.logout({ refreshToken }).subscribe({ error: () => undefined });
    }
    this.store.clear();
    if (redirect) void this.router.navigateByUrl('/login');
  }
}

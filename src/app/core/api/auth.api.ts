import { Injectable, inject } from '@angular/core';
import type {
  AuthUser,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  RefreshRequest,
  RefreshResponse,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly api = inject(ApiClient);

  /** POST /auth/login */
  login(body: LoginRequest) {
    return this.api.post<LoginResponse>('/auth/login', body);
  }

  /** POST /auth/refresh */
  refresh(body: RefreshRequest) {
    return this.api.post<RefreshResponse>('/auth/refresh', body);
  }

  /** POST /auth/logout — invalida o refreshToken. */
  logout(body: RefreshRequest) {
    return this.api.post<void>('/auth/logout', body);
  }

  /** GET /auth/me */
  me() {
    return this.api.get<AuthUser>('/auth/me');
  }

  /** POST /auth/forgot-password */
  forgotPassword(body: ForgotPasswordRequest) {
    return this.api.post<void>('/auth/forgot-password', body);
  }
}

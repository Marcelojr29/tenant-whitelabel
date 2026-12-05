import type { Id } from './common';

export type UserRole = 'owner' | 'manager' | 'cashier' | 'stock' | 'finance' | 'platform_admin';

export type PermissionResource =
  | 'dashboard'
  | 'products'
  | 'inventory'
  | 'pos'
  | 'sales'
  | 'customers'
  | 'finance'
  | 'reports'
  | 'settings'
  | 'platform';

/** Permissão no formato '<recurso>:<ação>', ex.: 'products:write'. 'write' inclui 'read'. */
export type Permission = `${PermissionResource}:${'read' | 'write'}`;

export interface AuthUser {
  id: Id;
  name: string;
  email: string;
  role: UserRole;
  permissions: Permission[];
  /** Lojas às quais o usuário tem acesso. */
  storeIds: Id[];
  avatarUrl: string | null;
}

/** POST /auth/login */
export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  /** Validade do accessToken em segundos. */
  expiresIn: number;
  user: AuthUser;
}

/** POST /auth/refresh */
export interface RefreshRequest {
  refreshToken: string;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** POST /auth/forgot-password */
export interface ForgotPasswordRequest {
  email: string;
}

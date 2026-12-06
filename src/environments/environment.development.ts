import type { AppEnvironment } from './environment.model';

/** Desenvolvimento (ng serve): backend falso ligado. */
export const environment: AppEnvironment = {
  production: false,
  apiUrl: '/api/v1',
  useMocks: true,
  mockLatencyMs: 250,
  devTenantHost: 'loja.modaaurora.com.br',
};

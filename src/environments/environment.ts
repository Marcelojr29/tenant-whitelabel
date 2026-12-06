import type { AppEnvironment } from './environment.model';

/** Produção (ng build). Em desenvolvimento este arquivo é trocado por environment.development.ts. */
export const environment: AppEnvironment = {
  production: true,
  apiUrl: '/api/v1',
  useMocks: false,
  mockLatencyMs: 0,
  devTenantHost: null,
};

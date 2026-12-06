export interface AppEnvironment {
  production: boolean;
  /** URL base da API REST (sem barra no final). Ex.: https://api.suaempresa.com/api/v1 */
  apiUrl: string;
  /**
   * Quando true, as chamadas a `apiUrl` são respondidas por um backend falso em memória
   * (src/app/core/mock). Desligue assim que a API real estiver disponível.
   */
  useMocks: boolean;
  /** Latência simulada das respostas mockadas, em ms. */
  mockLatencyMs: number;
  /**
   * Host do tenant a simular quando o app roda em localhost.
   * Em produção o tenant vem de `location.hostname`.
   */
  devTenantHost: string | null;
}

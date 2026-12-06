import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';

/**
 * Carrega o backend falso sob demanda (import dinâmico), assim ele fica num chunk separado
 * e nunca pesa no bundle inicial de quem usa a API real (`useMocks: false`).
 */
export const lazyMockInterceptor: HttpInterceptorFn = (req, next) =>
  from(import('./mock-backend.interceptor')).pipe(
    switchMap((m) => m.mockBackendInterceptor(req, next)),
  );

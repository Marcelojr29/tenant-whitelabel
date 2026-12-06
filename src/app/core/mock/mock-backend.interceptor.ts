import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { environment } from '@env/environment';
import { catchError, delay, from, map, of, throwError } from 'rxjs';
import { MockError, MockQuery, MockRouter } from './mock-router';
import { buildMockRouter } from './mock-routes';

let router: MockRouter | null = null;

/**
 * Responde as chamadas a `environment.apiUrl` com dados em memória.
 * Só entra na cadeia de interceptors quando `environment.useMocks` é true
 * (ver app.config.ts). Quando a API real existir, basta desligar a flag.
 */
export const mockBackendInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.useMocks || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }
  router ??= buildMockRouter();

  const url = new URL(req.urlWithParams.slice(environment.apiUrl.length), 'http://mock.local');
  const found = router.match(req.method, url.pathname);
  const latency = environment.mockLatencyMs;

  const fail = (error: MockError) =>
    throwError(
      () =>
        new HttpErrorResponse({
          status: error.status,
          url: req.url,
          error: { code: error.code, message: error.message, details: error.details },
        }),
    ).pipe(delay(latency));

  if (!found) {
    return fail(
      new MockError(
        404,
        'ROUTE_NOT_FOUND',
        `Rota mock não encontrada: ${req.method} ${url.pathname}`,
      ),
    );
  }

  try {
    const header = req.headers.get('Authorization');
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!found.route.isPublic && !token) {
      throw new MockError(401, 'UNAUTHENTICATED', 'Sessão expirada. Entre novamente.');
    }
    const result = found.route.handler({
      method: req.method,
      path: url.pathname,
      params: found.params,
      query: new MockQuery(url.searchParams),
      body: req.body,
      token,
    });
    const ok = (body: unknown) =>
      new HttpResponse({ status: 200, url: req.url, body: body ?? null });
    // Handlers podem ser assíncronos (ex.: ler um arquivo enviado).
    if (result instanceof Promise) {
      return from(result).pipe(
        map(ok),
        catchError((error: unknown) =>
          error instanceof MockError ? fail(error) : throwError(() => error),
        ),
        delay(latency),
      );
    }
    return of(ok(result)).pipe(delay(latency));
  } catch (error) {
    if (error instanceof MockError) return fail(error);
    throw error;
  }
};

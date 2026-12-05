import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '@env/environment';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import { ToastService } from '@core/notifications/toast.service';
import { TenantService } from '@core/tenant/tenant.service';
import { toApiError } from './api-error';

/** Endpoints que não levam Bearer token. */
const PUBLIC_PATHS = ['/tenant/config', '/auth/login', '/auth/refresh', '/auth/forgot-password'];

function isApiCall(url: string): boolean {
  return url.startsWith(environment.apiUrl);
}

function isPublic(url: string): boolean {
  const path = url.slice(environment.apiUrl.length);
  return PUBLIC_PATHS.some((p) => path.startsWith(p));
}

function withHeaders(
  req: HttpRequest<unknown>,
  token: string | null,
  tenantId: string | undefined,
) {
  let headers = req.headers;
  if (tenantId) headers = headers.set('X-Tenant-Id', tenantId);
  if (token && !isPublic(req.url)) headers = headers.set('Authorization', `Bearer ${token}`);
  return req.clone({ headers });
}

/**
 * Anexa `X-Tenant-Id` e `Authorization: Bearer`. Em 401 tenta renovar o token uma vez e
 * repete a requisição; se falhar, encerra a sessão.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiCall(req.url)) return next(req);

  const store = inject(AuthStore);
  const tenant = inject(TenantService);
  const auth = inject(AuthService);
  const tenantId = tenant.config()?.id;

  return next(withHeaders(req, store.accessToken(), tenantId)).pipe(
    catchError((error: unknown) => {
      const unauthorized = error instanceof HttpErrorResponse && error.status === 401;
      if (!unauthorized || isPublic(req.url) || !store.session()) {
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        switchMap(() => next(withHeaders(req, store.accessToken(), tenantId))),
        catchError(() => {
          auth.logout();
          return throwError(() => error);
        }),
      );
    }),
  );
};

/** Converte erros HTTP em ApiError e avisa o usuário em falhas de rede/servidor. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiCall(req.url)) return next(req);
  const toast = inject(ToastService);
  return next(req).pipe(
    catchError((error: unknown) => {
      const apiError = toApiError(error);
      if (apiError.status === 0 || apiError.status >= 500) toast.error(apiError.message);
      return throwError(() => apiError);
    }),
  );
};

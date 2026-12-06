import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { environment } from '@env/environment';
import { authInterceptor, errorInterceptor } from '@core/http/interceptors';
import { lazyMockInterceptor } from '@core/mock/lazy-mock.interceptor';
import { TenantService } from '@core/tenant/tenant.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Ordem: erro → auth (tenant + token) → mock (só em dev; última na cadeia, como um "servidor").
    provideHttpClient(
      withInterceptors([
        errorInterceptor,
        authInterceptor,
        ...(environment.useMocks ? [lazyMockInterceptor] : []),
      ]),
    ),
    // Descobre o tenant pelo domínio e aplica o tema ANTES de renderizar qualquer tela.
    provideAppInitializer(() => inject(TenantService).load()),
  ],
};

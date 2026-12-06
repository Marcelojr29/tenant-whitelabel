import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { homePathFor } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import type { ModuleKey, Permission } from '@core/models';
import { TenantService } from '@core/tenant/tenant.service';

/** Exige usuário logado; senão manda para /login guardando a URL desejada. */
export const authGuard: CanActivateFn = (_route, state) => {
  const store = inject(AuthStore);
  return (
    store.isAuthenticated() ||
    inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })
  );
};

/** Para telas públicas (login): quem já está logado vai para a home do seu perfil. */
export const guestGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  return !store.isAuthenticated() || inject(Router).createUrlTree([homePathFor(store.user())]);
};

/** Exige uma permissão ('write' implica 'read'). */
export const permissionGuard =
  (permission: Permission): CanActivateFn =>
  () =>
    inject(AuthStore).can(permission) || inject(Router).createUrlTree(['/acesso-negado']);

/** Exige que o módulo esteja ativo no plano/configuração do tenant. */
export const moduleGuard =
  (module: ModuleKey): CanActivateFn =>
  () =>
    inject(TenantService).hasModule(module) || inject(Router).createUrlTree(['/acesso-negado']);

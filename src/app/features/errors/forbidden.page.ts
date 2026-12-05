import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { homePathFor } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import { Button } from '@shared/ui/button';
import { EmptyState } from '@shared/ui/empty-state';

@Component({
  selector: 'twl-forbidden-page',
  imports: [EmptyState, Button, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-empty-state
      icon="lock"
      title="Acesso negado"
      text="Seu perfil não tem permissão para esta área, ou o módulo não está ativo no plano da sua loja."
    >
      <a uiButton variant="secondary" class="mt-3" [routerLink]="home">Voltar ao início</a>
    </ui-empty-state>
  `,
})
export class ForbiddenPage {
  protected readonly home = homePathFor(inject(AuthStore).user());
}

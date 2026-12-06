import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from '@shared/ui/button';

@Component({
  selector: 'twl-not-found-page',
  imports: [RouterLink, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-6 text-center"
    >
      <p class="m-0 text-6xl font-bold text-primary">404</p>
      <h1 class="m-0 text-xl font-semibold">Página não encontrada</h1>
      <p class="m-0 text-sm text-muted">O endereço que você acessou não existe.</p>
      <a uiButton routerLink="/">Ir para o início</a>
    </main>
  `,
})
export class NotFoundPage {}

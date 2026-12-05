import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import { Icon } from '@shared/ui/icon';
import { BrandMark } from './brand-mark';

/** Moldura enxuta da frente de caixa: marca, operador, voltar ao sistema e sair. */
@Component({
  selector: 'twl-pdv-layout',
  imports: [RouterOutlet, RouterLink, BrandMark, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen flex-col bg-canvas">
      <header
        class="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-5"
      >
        <div class="flex items-center gap-4">
          <twl-brand-mark />
          <span
            class="hidden rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary sm:inline"
          >
            Frente de caixa
          </span>
        </div>
        <div class="flex items-center gap-2 text-sm">
          <span class="hidden text-muted sm:inline">{{ user()?.name }}</span>
          @if (canLeave()) {
            <a
              routerLink="/dashboard"
              class="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 font-medium text-ink-2 no-underline hover:bg-track"
            >
              <ui-icon name="arrow-left" [size]="16" /> Sistema
            </a>
          }
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 font-medium text-ink-2 hover:bg-track"
            (click)="logout()"
          >
            <ui-icon name="logout" [size]="16" /> Sair
          </button>
        </div>
      </header>
      <main class="min-h-0 flex-1"><router-outlet /></main>
    </div>
  `,
})
export class PdvLayout {
  private readonly auth = inject(AuthService);
  private readonly store = inject(AuthStore);

  protected readonly user = this.store.user;
  protected readonly canLeave = computed(() => this.store.can('dashboard:read'));

  protected logout() {
    this.auth.logout();
  }
}

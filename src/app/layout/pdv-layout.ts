import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import { PosStore } from '@features/pos/pos.store';
import { Icon } from '@shared/ui/icon';
import { BrandMark } from './brand-mark';

/** Moldura enxuta da frente de caixa: marca, caixa/loja/operador, relógio, voltar ao sistema e sair. */
@Component({
  selector: 'twl-pdv-layout',
  imports: [RouterOutlet, RouterLink, BrandMark, Icon],
  providers: [PosStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen flex-col bg-canvas">
      <header
        class="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-5"
      >
        <div class="flex min-w-0 items-center gap-4">
          <twl-brand-mark />
          <span
            class="hidden rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary sm:inline"
          >
            Frente de caixa
          </span>
          @if (pos.session(); as s) {
            <span class="hidden truncate text-[13px] text-muted md:inline">
              {{ s.registerName }} · {{ pos.storeName() }} · Operador: {{ firstName() }}
            </span>
          }
        </div>
        <div class="flex items-center gap-2 text-sm">
          @if (pos.session()) {
            <span
              class="hidden items-center gap-1.5 rounded-full bg-success-bg px-3 py-1 text-xs font-semibold text-success-fg sm:inline-flex"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-success-fg"></span> Caixa aberto
            </span>
          }
          <span class="hidden w-12 text-center font-semibold tabular-nums sm:inline">{{
            clock()
          }}</span>
          @if (canLeave()) {
            <a
              routerLink="/dashboard"
              class="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 font-medium text-ink-2 no-underline hover:bg-track"
            >
              <ui-icon name="arrow-left" [size]="16" /> Sair do PDV
            </a>
          }
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 font-medium text-ink-2 hover:bg-track"
            (click)="logout()"
          >
            <ui-icon name="logout" [size]="16" /> {{ canLeave() ? 'Sair' : 'Sair do sistema' }}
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
  protected readonly pos = inject(PosStore);

  protected readonly user = this.store.user;
  protected readonly canLeave = computed(() => this.store.can('dashboard:read'));
  protected readonly firstName = computed(() => this.user()?.name.split(' ')[0] ?? '');

  private readonly now = signal(new Date());
  protected readonly clock = computed(() =>
    new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(this.now()),
  );

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 15_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected logout() {
    this.auth.logout();
  }
}

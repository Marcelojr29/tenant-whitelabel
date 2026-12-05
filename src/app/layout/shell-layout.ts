import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { TenantService } from '@core/tenant/tenant.service';
import { Avatar } from '@shared/ui/avatar';
import { Icon } from '@shared/ui/icon';
import { BrandMark } from './brand-mark';
import { NAV_ITEMS } from './nav';

/** Estrutura das telas internas: sidebar de 232px (gaveta no mobile) + conteúdo. */
@Component({
  selector: 'twl-shell-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandMark, Icon, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen bg-canvas">
      @if (drawerOpen()) {
        <div
          class="fixed inset-0 z-30 bg-ink/40 lg:hidden"
          (click)="drawerOpen.set(false)"
          aria-hidden="true"
        ></div>
      }

      <aside
        class="fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col border-r border-line bg-surface transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0"
        [class]="drawerOpen() ? 'translate-x-0' : '-translate-x-full'"
        aria-label="Menu principal"
      >
        <div class="px-4 pt-5 pb-4"><twl-brand-mark [subtitle]="storeName()" /></div>

        <nav class="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
          @for (item of items(); track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="bg-primary-soft font-semibold text-primary"
              class="flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium text-ink-2 no-underline hover:bg-canvas"
              (click)="drawerOpen.set(false)"
            >
              <ui-icon [name]="item.icon" [size]="19" />
              {{ item.label }}
            </a>
          }
        </nav>

        <div class="flex items-center gap-2.5 border-t border-line p-3">
          <ui-avatar [name]="user()?.name ?? '?'" [soft]="true" />
          <div class="min-w-0 flex-1">
            <p class="m-0 truncate text-[13px] font-semibold">{{ user()?.name }}</p>
            <p class="m-0 truncate text-xs text-muted">{{ roleLabel() }}</p>
          </div>
          <button
            type="button"
            class="rounded-lg p-2 text-muted hover:bg-track hover:text-ink"
            aria-label="Sair"
            (click)="logout()"
          >
            <ui-icon name="logout" [size]="18" />
          </button>
        </div>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <header
          class="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface px-4 lg:hidden"
        >
          <button
            type="button"
            class="rounded-lg p-2 text-ink-2 hover:bg-track"
            aria-label="Abrir menu"
            (click)="drawerOpen.set(true)"
          >
            <ui-icon name="menu" [size]="22" />
          </button>
          <twl-brand-mark />
        </header>

        <main class="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-5 p-5 lg:p-8">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class ShellLayout {
  private readonly auth = inject(AuthService);
  private readonly store = inject(AuthStore);
  private readonly tenant = inject(TenantService);
  private readonly router = inject(Router);
  private readonly reference = inject(ReferenceData);

  protected readonly user = this.store.user;
  protected readonly drawerOpen = signal(false);

  protected readonly items = computed(() =>
    NAV_ITEMS.filter(
      (i) =>
        (!i.module || this.tenant.hasModule(i.module)) &&
        (!i.permission || this.store.can(i.permission)),
    ),
  );

  /** Loja principal do usuário (a primeira de storeIds), mostrada abaixo do nome da marca. */
  protected readonly storeName = computed(() => {
    const ids = this.user()?.storeIds ?? [];
    const stores = this.reference.stores();
    return stores.find((s) => s.id === ids[0])?.name ?? stores[0]?.name;
  });

  protected readonly roleLabel = computed(
    () =>
      ({
        owner: 'Proprietário',
        manager: 'Gerente',
        cashier: 'Operador de caixa',
        stock: 'Estoquista',
        finance: 'Financeiro',
        platform_admin: 'Administrador',
      })[this.user()?.role ?? 'owner'],
  );

  constructor() {
    // Fecha a gaveta a cada navegação (mobile).
    toSignal(
      this.router.events.pipe(
        filter((e) => e instanceof NavigationEnd),
        map(() => this.drawerOpen.set(false)),
      ),
    );
  }

  protected logout() {
    this.auth.logout();
  }
}

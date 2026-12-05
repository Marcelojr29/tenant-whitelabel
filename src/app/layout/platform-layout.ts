import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import { Avatar } from '@shared/ui/avatar';
import { Icon, IconName } from '@shared/ui/icon';

const MENU: { path: string; label: string; icon: IconName }[] = [
  { path: 'tenants', label: 'Tenants', icon: 'store' },
  { path: 'planos', label: 'Planos e assinaturas', icon: 'tag' },
  { path: 'faturamento', label: 'Faturamento', icon: 'banknote' },
  { path: 'marca-padrao', label: 'Marca padrão', icon: 'palette' },
  { path: 'auditoria', label: 'Logs de auditoria', icon: 'shield' },
  { path: 'suporte', label: 'Suporte', icon: 'inbox' },
];

/** Moldura do painel do dono da plataforma (super admin): menu escuro com as 6 áreas de gestão. */
@Component({
  selector: 'twl-platform-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Avatar, Icon],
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
        class="fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col gap-5 bg-ink px-3.5 py-5 text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0"
        [class]="drawerOpen() ? 'translate-x-0' : '-translate-x-full'"
        aria-label="Menu da plataforma"
      >
        <div class="flex items-center gap-2.5 px-1.5">
          <span
            class="flex h-[38px] w-[38px] items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-white"
            >SaaS</span
          >
          <span class="flex flex-col">
            <span class="text-[15px] font-bold">Plataforma</span>
            <span class="text-xs text-white/70">Super admin</span>
          </span>
        </div>

        <nav class="flex flex-1 flex-col gap-1">
          @for (item of menu; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="bg-primary font-semibold text-white"
              class="flex h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-medium text-white/75 no-underline hover:bg-white/10"
              (click)="drawerOpen.set(false)"
            >
              <ui-icon [name]="item.icon" [size]="18" />
              {{ item.label }}
            </a>
          }
        </nav>

        <div class="flex items-center gap-2.5 border-t border-white/15 pt-3">
          <ui-avatar [name]="user()?.name ?? '?'" [size]="32" />
          <span class="min-w-0 flex-1 truncate text-[13px] font-semibold">{{ user()?.name }}</span>
          <button
            type="button"
            class="rounded-lg p-2 text-white/75 hover:bg-white/10 hover:text-white"
            aria-label="Sair"
            (click)="logout()"
          >
            <ui-icon name="logout" [size]="18" />
          </button>
        </div>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <header class="flex h-14 items-center gap-3 border-b border-line bg-surface px-4 lg:hidden">
          <button
            type="button"
            class="rounded-lg p-2 hover:bg-track"
            aria-label="Abrir menu"
            (click)="drawerOpen.set(true)"
          >
            <ui-icon name="menu" [size]="20" />
          </button>
          <span class="text-[15px] font-bold">Plataforma</span>
        </header>
        <main class="mx-auto flex w-full max-w-[1280px] flex-col gap-5 p-5 lg:px-8 lg:py-7">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class PlatformLayout {
  private readonly auth = inject(AuthService);
  protected readonly user = inject(AuthStore).user;
  protected readonly menu = MENU;
  protected readonly drawerOpen = signal(false);

  protected logout() {
    this.auth.logout();
  }
}

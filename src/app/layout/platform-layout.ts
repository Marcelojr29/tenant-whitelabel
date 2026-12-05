import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { AuthStore } from '@core/auth/auth.store';
import { Avatar } from '@shared/ui/avatar';
import { Icon } from '@shared/ui/icon';

/** Moldura do painel do dono da plataforma (super admin): sem menu de varejo, só gestão de tenants. */
@Component({
  selector: 'twl-platform-layout',
  imports: [RouterOutlet, Avatar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-canvas">
      <header
        class="flex h-14 items-center justify-between border-b border-line bg-ink px-5 text-white"
      >
        <div class="flex items-center gap-2.5">
          <ui-icon name="shield" [size]="20" />
          <span class="text-[15px] font-bold">Plataforma</span>
          <span class="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium"
            >Super admin</span
          >
        </div>
        <div class="flex items-center gap-3">
          <ui-avatar [name]="user()?.name ?? '?'" [size]="30" />
          <span class="hidden text-sm sm:inline">{{ user()?.name }}</span>
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium hover:bg-white/10"
            (click)="logout()"
          >
            <ui-icon name="logout" [size]="16" /> Sair
          </button>
        </div>
      </header>
      <main class="mx-auto flex w-full max-w-[1280px] flex-col gap-5 p-5 lg:p-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class PlatformLayout {
  private readonly auth = inject(AuthService);
  protected readonly user = inject(AuthStore).user;

  protected logout() {
    this.auth.logout();
  }
}

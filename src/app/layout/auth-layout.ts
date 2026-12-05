import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TenantService } from '@core/tenant/tenant.service';
import { Icon } from '@shared/ui/icon';
import { BrandMark } from './brand-mark';

/** Tela dividida: 70% painel da marca (logo + texto do tenant) e 30% formulário (router-outlet). */
@Component({
  selector: 'twl-auth-layout',
  imports: [RouterOutlet, BrandMark, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid min-h-screen lg:grid-cols-[7fr_3fr]">
      <section
        class="relative hidden flex-col justify-between overflow-hidden bg-primary p-14 text-primary-fg lg:flex"
        aria-label="Apresentação da marca"
      >
        <div
          class="pointer-events-none absolute -right-24 -bottom-24 h-[420px] w-[420px] rounded-full bg-white/10"
          aria-hidden="true"
        ></div>
        <div
          class="pointer-events-none absolute -top-16 left-1/3 h-56 w-56 rounded-full bg-white/5"
          aria-hidden="true"
        ></div>

        <twl-brand-mark [onDark]="true" />

        <div class="relative max-w-xl">
          <h1 class="m-0 text-[44px] leading-[1.1] font-bold tracking-tight">
            {{ branding().loginTitle }}
          </h1>
          <p class="m-0 mt-4 text-lg opacity-85">{{ branding().loginSubtitle }}</p>
          @if (branding().loginHighlights.length) {
            <ul class="m-0 mt-8 flex list-none flex-col gap-3 p-0">
              @for (item of branding().loginHighlights; track item) {
                <li class="flex items-center gap-3 text-base">
                  <span class="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                    <ui-icon name="check" [size]="14" />
                  </span>
                  {{ item }}
                </li>
              }
            </ul>
          }
        </div>

        <p class="relative m-0 text-[13px] opacity-70">© {{ year }} {{ branding().displayName }}</p>
      </section>

      <main class="flex flex-col justify-center bg-surface px-6 py-10 sm:px-12 lg:px-10">
        <div class="mx-auto w-full max-w-sm">
          <twl-brand-mark class="mb-8 lg:hidden" />
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class AuthLayout {
  protected readonly branding = inject(TenantService).branding;
  protected readonly year = new Date().getFullYear();
}

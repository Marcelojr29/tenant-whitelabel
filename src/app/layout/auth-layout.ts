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
          class="pointer-events-none absolute top-0 right-16 h-72 w-72 rounded-full border border-white/10"
          aria-hidden="true"
        ></div>
        <div
          class="pointer-events-none absolute top-24 -right-20 h-[420px] w-[420px] rounded-full border border-white/10"
          aria-hidden="true"
        ></div>
        <div
          class="pointer-events-none absolute top-56 right-24 h-[640px] w-[640px] rounded-full border border-white/10"
          aria-hidden="true"
        ></div>

        <twl-brand-mark [onDark]="true" />

        <div class="relative max-w-2xl">
          <h1 class="m-0 text-[56px] leading-[1.08] font-bold tracking-tight">
            {{ branding().loginTitle }}
          </h1>
          <p class="m-0 mt-5 text-xl opacity-85">{{ branding().loginSubtitle }}</p>
          @if (branding().loginHighlights.length) {
            <ul class="m-0 mt-8 flex list-none flex-row flex-wrap items-center gap-x-8 gap-y-3 p-0">
              @for (item of branding().loginHighlights; track item) {
                <li class="flex items-center gap-2 text-lg font-semibold whitespace-nowrap">
                  <ui-icon name="check" [size]="20" />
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

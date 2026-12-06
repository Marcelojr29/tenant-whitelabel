import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { PlatformApi } from '@core/api/platform.api';
import { BrlPipe } from '@shared/format';
import { MODULE_SHORT } from '@shared/labels';
import { Card } from '@shared/ui/card';
import { PageHeader } from '@shared/ui/page-header';

/** Planos oferecidos pela plataforma e quantos tenants há em cada um. */
@Component({
  selector: 'twl-plans-page',
  imports: [PageHeader, Card, BrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Planos e assinaturas" eyebrow="Plataforma" />
    <div class="grid gap-4 md:grid-cols-3">
      @for (p of plans.value() ?? []; track p.key) {
        <ui-card [title]="p.name">
          <p class="m-0 text-[26px] font-bold tracking-tight">
            {{ p.priceMonthly | brl }}<span class="text-sm font-normal text-muted"> /mês</span>
          </p>
          <p class="m-0 mt-1 text-[13px] text-muted">
            {{ p.tenantsCount }} {{ p.tenantsCount === 1 ? 'tenant' : 'tenants' }} neste plano
          </p>
          <dl class="m-0 mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt class="text-xs text-muted">Usuários</dt>
              <dd class="m-0 font-semibold">{{ p.maxUsers }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Filiais</dt>
              <dd class="m-0 font-semibold">{{ p.maxStores }}</dd>
            </div>
          </dl>
          <ul class="m-0 mt-4 flex list-none flex-wrap gap-1.5 p-0">
            @for (m of p.modules; track m) {
              <li class="rounded-full bg-track px-2.5 py-1 text-xs font-medium text-ink-2">
                {{ short[m] }}
              </li>
            }
          </ul>
        </ui-card>
      } @empty {
        @if (plans.isLoading()) {
          @for (i of [1, 2, 3]; track i) {
            <div class="h-56 animate-pulse rounded-xl bg-track"></div>
          }
        }
      }
    </div>
  `,
})
export class PlansPage {
  protected readonly short: Record<string, string> = MODULE_SHORT;
  private readonly api = inject(PlatformApi);
  protected readonly plans = rxResource({ stream: () => this.api.plans() });
}

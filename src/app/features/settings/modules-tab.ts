import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { ModuleKey } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { TenantService } from '@core/tenant/tenant.service';
import { MODULE_LABEL } from '@shared/labels';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { StatusPill } from '@shared/ui/status-pill';
import { Toggle } from '@shared/ui/toggle';

@Component({
  selector: 'twl-modules-tab',
  imports: [Card, Toggle, Button, StatusPill],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card title="Módulos do sistema">
      <p class="m-0 mb-4 text-sm text-muted">
        Ative ou desative áreas do sistema. Módulos fora do plano contratado ficam bloqueados.
      </p>
      <ul class="m-0 flex list-none flex-col p-0">
        @for (m of modules.value() ?? []; track m.key) {
          <li
            class="flex items-center justify-between gap-4 border-t border-line-soft py-3.5 first:border-t-0"
          >
            <div class="min-w-0">
              <p class="m-0 text-sm font-semibold">{{ labels[m.key].label }}</p>
              <p class="m-0 text-[13px] text-muted">{{ labels[m.key].description }}</p>
            </div>
            @if (m.includedInPlan) {
              <ui-toggle
                [label]="'Ativar ' + labels[m.key].label"
                [checked]="enabled().has(m.key)"
                (checkedChange)="set(m.key, $event)"
              />
            } @else {
              <ui-status-pill tone="neutral">Fora do plano</ui-status-pill>
            }
          </li>
        }
      </ul>
      <div class="mt-4 flex justify-end">
        <button uiButton type="button" [disabled]="saving()" (click)="save()">
          Salvar módulos
        </button>
      </div>
    </ui-card>
  `,
})
export class ModulesTab {
  private readonly api = inject(SettingsApi);
  private readonly tenant = inject(TenantService);
  private readonly toast = inject(ToastService);

  protected readonly labels = MODULE_LABEL;
  protected readonly modules = rxResource({ stream: () => this.api.modules() });
  protected readonly enabled = signal<Set<ModuleKey>>(new Set());
  protected readonly saving = signal(false);

  constructor() {
    effect(() => {
      const list = this.modules.value();
      if (list) this.enabled.set(new Set(list.filter((m) => m.enabled).map((m) => m.key)));
    });
  }

  protected set(key: ModuleKey, on: boolean) {
    this.enabled.update((s) => {
      const next = new Set(s);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  protected async save() {
    this.saving.set(true);
    try {
      const res = await firstValueFrom(this.api.updateModules({ enabled: [...this.enabled()] }));
      this.tenant.setModules(res.filter((m) => m.enabled).map((m) => m.key));
      this.toast.success('Módulos atualizados.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}

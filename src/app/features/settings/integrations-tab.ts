import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { IntegrationKey, IntegrationSetting } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { UiInput } from '@shared/ui/field';
import { StatusPill } from '@shared/ui/status-pill';
import { Toggle } from '@shared/ui/toggle';

/** Integrações externas (fiscal, pagamentos, WhatsApp, e-commerce, contabilidade). */
@Component({
  selector: 'twl-integrations-tab',
  imports: [Card, Toggle, Button, UiInput, StatusPill],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card title="Integrações">
      <ul class="m-0 flex list-none flex-col p-0">
        @for (i of items.value() ?? []; track i.key) {
          <li class="flex flex-col gap-3 border-t border-line-soft py-4 first:border-t-0">
            <div class="flex items-center justify-between gap-4">
              <div class="min-w-0">
                <p class="m-0 text-sm font-semibold">
                  {{ i.name }}
                  <ui-status-pill [tone]="i.enabled ? 'success' : 'neutral'" class="ml-2">{{
                    i.enabled ? 'Conectada' : 'Desconectada'
                  }}</ui-status-pill>
                </p>
                <p class="m-0 text-[13px] text-muted">{{ i.description }}</p>
              </div>
              <ui-toggle
                [label]="'Ativar ' + i.name"
                [checked]="enabledOf(i)"
                (checkedChange)="setEnabled(i.key, $event)"
              />
            </div>
            @if (enabledOf(i) || enabledOf(i) !== i.enabled) {
              <div class="flex flex-wrap items-center gap-2">
                @if (enabledOf(i)) {
                  <label class="sr-only" [for]="'key-' + i.key">Chave de API de {{ i.name }}</label>
                  <input
                    uiInput
                    [id]="'key-' + i.key"
                    type="password"
                    autocomplete="off"
                    class="max-w-sm !h-10"
                    [placeholder]="i.apiKeyMasked ?? 'Cole a chave de API'"
                    (input)="setKey(i.key, $any($event.target).value)"
                  />
                }
                <button
                  uiButton
                  size="sm"
                  type="button"
                  [disabled]="busy() === i.key"
                  (click)="save(i)"
                >
                  Salvar
                </button>
              </div>
            }
          </li>
        }
      </ul>
    </ui-card>
  `,
})
export class IntegrationsTab {
  private readonly api = inject(SettingsApi);
  private readonly toast = inject(ToastService);

  protected readonly items = rxResource({ stream: () => this.api.integrations() });
  private readonly enabled = signal<Record<string, boolean>>({});
  private readonly keys = signal<Record<string, string>>({});
  protected readonly busy = signal<IntegrationKey | null>(null);

  protected enabledOf(i: IntegrationSetting) {
    return this.enabled()[i.key] ?? i.enabled;
  }
  protected setEnabled(key: IntegrationKey, on: boolean) {
    this.enabled.update((m) => ({ ...m, [key]: on }));
  }
  protected setKey(key: IntegrationKey, value: string) {
    this.keys.update((m) => ({ ...m, [key]: value }));
  }

  protected async save(i: IntegrationSetting) {
    const apiKey = this.keys()[i.key]?.trim();
    this.busy.set(i.key);
    try {
      await firstValueFrom(
        this.api.updateIntegration(i.key, {
          enabled: this.enabledOf(i),
          ...(apiKey ? { apiKey } : {}),
        }),
      );
      this.enabled.update(({ [i.key]: _, ...rest }) => rest);
      this.keys.update(({ [i.key]: _, ...rest }) => rest);
      this.items.reload();
      this.toast.success(`${i.name} atualizada.`);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.busy.set(null);
    }
  }
}

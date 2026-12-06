import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { PaymentMethod, PaymentMethodSetting } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { PAYMENT_LABEL } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { UiInput } from '@shared/ui/field';
import { Toggle } from '@shared/ui/toggle';

/** Formas de pagamento aceitas no PDV, com parcelamento máximo e taxa do adquirente. */
@Component({
  selector: 'twl-payments-tab',
  imports: [Card, Toggle, Button, UiInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card title="Formas de pagamento">
      <p class="m-0 mb-4 text-sm text-muted">
        Defina o que o PDV aceita e a taxa cobrada em cada forma (usada no cálculo de margem).
      </p>
      <ul class="m-0 flex list-none flex-col p-0">
        @for (m of methods(); track m.method) {
          <li
            class="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line-soft py-3.5 first:border-t-0"
          >
            <div class="flex min-w-48 flex-1 items-center gap-3">
              <ui-toggle
                [label]="'Aceitar ' + label[m.method]"
                [checked]="m.enabled"
                (checkedChange)="patch(m.method, { enabled: $event })"
              />
              <span class="text-sm font-semibold">{{ label[m.method] }}</span>
            </div>
            @if (m.method === 'credit_card') {
              <label class="flex items-center gap-2 text-[13px] text-muted">
                Parcelas até
                <input
                  uiInput
                  type="number"
                  min="1"
                  max="24"
                  class="!h-9 !w-20"
                  [value]="m.maxInstallments"
                  [disabled]="!m.enabled"
                  (change)="
                    patch(m.method, { maxInstallments: clamp(+$any($event.target).value, 1, 24) })
                  "
                />
              </label>
            }
            <label class="flex items-center gap-2 text-[13px] text-muted">
              Taxa (%)
              <input
                uiInput
                type="number"
                min="0"
                max="30"
                step="0.01"
                class="!h-9 !w-24"
                [value]="m.feePct"
                [disabled]="!m.enabled"
                (change)="patch(m.method, { feePct: clamp(+$any($event.target).value, 0, 30) })"
              />
            </label>
          </li>
        }
      </ul>
      <div class="mt-4 flex justify-end">
        <button uiButton type="button" [disabled]="saving()" (click)="save()">
          Salvar formas de pagamento
        </button>
      </div>
    </ui-card>
  `,
})
export class PaymentsTab {
  private readonly api = inject(SettingsApi);
  private readonly toast = inject(ToastService);

  protected readonly label: Record<string, string> = PAYMENT_LABEL;
  private readonly current = rxResource({ stream: () => this.api.paymentMethods() });
  protected readonly methods = signal<PaymentMethodSetting[]>([]);
  protected readonly saving = signal(false);

  constructor() {
    effect(() => {
      const list = this.current.value();
      if (list) this.methods.set(list.map((m) => ({ ...m })));
    });
  }

  protected clamp(value: number, min: number, max: number) {
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  }

  protected patch(method: PaymentMethod, change: Partial<PaymentMethodSetting>) {
    this.methods.update((list) => list.map((m) => (m.method === method ? { ...m, ...change } : m)));
  }

  protected async save() {
    this.saving.set(true);
    try {
      this.methods.set(await firstValueFrom(this.api.updatePaymentMethods(this.methods())));
      this.toast.success('Formas de pagamento salvas.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}

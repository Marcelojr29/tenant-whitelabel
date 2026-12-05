import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form, min, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { CustomersApi } from '@core/api/customers.api';
import { errorMessage } from '@core/http/api-error';
import type { SendCouponRequest } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { isoDay } from '@shared/format';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

@Component({
  selector: 'twl-coupon-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell title="Enviar cupom" [subtitle]="data.name">
      <form
        id="coupon-form"
        class="grid gap-4 sm:grid-cols-2"
        novalidate
        (submit)="onSubmit($event)"
      >
        <ui-field label="Tipo" forId="kind">
          <select uiInput id="kind" [formField]="f.kind">
            <option value="percent">Percentual (%)</option>
            <option value="amount">Valor fixo (R$)</option>
          </select>
        </ui-field>
        <ui-field label="Valor" forId="value" [error]="err(f.value)"
          ><input uiInput id="value" type="number" step="0.01" [formField]="f.value"
        /></ui-field>
        <ui-field label="Válido até" forId="validUntil" [error]="err(f.validUntil)"
          ><input uiInput id="validUntil" type="date" [formField]="f.validUntil"
        /></ui-field>
        <ui-field label="Canal" forId="channel">
          <select uiInput id="channel" [formField]="f.channel">
            <option value="whatsapp">WhatsApp</option>
            <option value="email">E-mail</option>
            <option value="sms">SMS</option>
          </select>
        </ui-field>
        @if (formError()) {
          <p
            class="m-0 rounded-lg bg-danger-bg px-3 py-2 text-[13px] text-danger-fg sm:col-span-2"
            role="alert"
          >
            {{ formError() }}
          </p>
        }
      </form>
      <ng-container dialogFooter>
        <button uiButton variant="secondary" type="button" (click)="ref.close(false)">
          Cancelar
        </button>
        <button uiButton type="submit" form="coupon-form" [disabled]="f().submitting()">
          Enviar
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class CouponDialog {
  protected readonly data = inject<{ id: string; name: string }>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(CustomersApi);
  private readonly toast = inject(ToastService);

  protected readonly err = fieldError;
  protected readonly formError = signal<string | null>(null);
  private readonly model = signal<{
    kind: SendCouponRequest['kind'];
    value: number | null;
    validUntil: string;
    channel: SendCouponRequest['channel'];
  }>({
    kind: 'percent',
    value: 10,
    validUntil: isoDay(30),
    channel: 'whatsapp',
  });
  protected readonly f = form(this.model, (p) => {
    required(p.value, { message: 'Informe o valor.' });
    min(p.value, 0.01, { message: 'O valor deve ser maior que zero.' });
    required(p.validUntil, { message: 'Informe a validade.' });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      try {
        await firstValueFrom(
          this.api.sendCoupon(this.data.id, {
            kind: m.kind,
            value: m.value ?? 0,
            validUntil: m.validUntil,
            channel: m.channel,
          }),
        );
        this.toast.success('Cupom enviado.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

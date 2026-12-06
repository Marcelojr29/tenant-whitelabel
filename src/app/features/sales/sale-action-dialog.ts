import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form, minLength, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SalesApi } from '@core/api/sales.api';
import { errorMessage } from '@core/http/api-error';
import type { PaymentMethod, Sale } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { PAYMENT_LABEL } from '@shared/format';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

export interface SaleActionData {
  mode: 'cancel' | 'refund';
  sale: Sale;
}

/** Cancelamento (motivo) ou devolução (itens, motivo e forma de reembolso) de uma venda. */
@Component({
  selector: 'twl-sale-action-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell
      [title]="
        data.mode === 'cancel'
          ? 'Cancelar venda ' + data.sale.number
          : 'Devolver itens de ' + data.sale.number
      "
      [subtitle]="
        data.mode === 'cancel'
          ? 'O estoque dos itens será devolvido.'
          : 'Selecione as quantidades devolvidas.'
      "
    >
      <form id="sale-action" class="flex flex-col gap-4" novalidate (submit)="onSubmit($event)">
        @if (data.mode === 'refund') {
          <ul class="m-0 flex list-none flex-col gap-2 p-0">
            @for (item of data.sale.items; track item.variantId; let i = $index) {
              <li class="grid grid-cols-[1fr_90px] items-center gap-3 text-sm">
                <span class="truncate"
                  >{{ item.productName }}
                  <span class="text-muted">(vendido: {{ item.quantity }})</span></span
                >
                <input
                  uiInput
                  type="number"
                  min="0"
                  [max]="item.quantity"
                  [attr.aria-label]="'Quantidade devolvida de ' + item.productName"
                  [value]="quantities()[i]"
                  (input)="setQty(i, $any($event.target).value, item.quantity)"
                />
              </li>
            }
          </ul>
          <ui-field label="Forma de reembolso" forId="refundMethod">
            <select uiInput id="refundMethod" [formField]="f.refundMethod">
              @for (m of methods; track m.value) {
                <option [value]="m.value">{{ m.label }}</option>
              }
            </select>
          </ui-field>
        }
        <ui-field label="Motivo" forId="reason" [error]="err(f.reason)">
          <input uiInput id="reason" placeholder="Descreva o motivo" [formField]="f.reason" />
        </ui-field>
        @if (formError()) {
          <p class="m-0 rounded-lg bg-danger-bg px-3 py-2 text-[13px] text-danger-fg" role="alert">
            {{ formError() }}
          </p>
        }
      </form>
      <ng-container dialogFooter>
        <button uiButton variant="secondary" type="button" (click)="ref.close(false)">
          Voltar
        </button>
        <button
          uiButton
          [variant]="data.mode === 'cancel' ? 'danger' : 'primary'"
          type="submit"
          form="sale-action"
          [disabled]="f().submitting()"
        >
          {{ data.mode === 'cancel' ? 'Cancelar venda' : 'Confirmar devolução' }}
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class SaleActionDialog {
  protected readonly data = inject<SaleActionData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(SalesApi);
  private readonly toast = inject(ToastService);

  protected readonly err = fieldError;
  protected readonly formError = signal<string | null>(null);
  protected readonly quantities = signal<number[]>(this.data.sale.items.map((i) => i.quantity));
  protected readonly methods = (Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((value) => ({
    value,
    label: PAYMENT_LABEL[value],
  }));

  private readonly model = signal<{ reason: string; refundMethod: PaymentMethod }>({
    reason: '',
    refundMethod: this.data.sale.payments[0]?.method ?? 'cash',
  });
  protected readonly f = form(this.model, (p) => {
    required(p.reason, { message: 'Informe o motivo.' });
    minLength(p.reason, 5, { message: 'Descreva o motivo com ao menos 5 caracteres.' });
  });

  protected setQty(index: number, raw: string, max: number) {
    const value = Math.max(0, Math.min(max, Number(raw) || 0));
    this.quantities.update((q) => q.map((v, i) => (i === index ? value : v)));
  }

  protected onSubmit(event: Event) {
    event.preventDefault();
    this.formError.set(null);
    void submit(this.f, async () => {
      const { sale, mode } = this.data;
      const { reason, refundMethod } = this.model();
      try {
        if (mode === 'cancel') {
          await firstValueFrom(this.api.cancel(sale.id, { reason }));
          this.toast.success('Venda cancelada.');
        } else {
          const items = sale.items
            .map((item, i) => ({ variantId: item.variantId, quantity: this.quantities()[i] }))
            .filter((i) => i.quantity > 0);
          if (!items.length) {
            this.formError.set('Informe a quantidade de ao menos um item.');
            return undefined;
          }
          await firstValueFrom(this.api.refund(sale.id, { items, reason, refundMethod }));
          this.toast.success('Devolução registrada.');
        }
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

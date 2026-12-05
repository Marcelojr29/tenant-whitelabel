import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form, min, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { PosApi } from '@core/api/pos.api';
import { errorMessage } from '@core/http/api-error';
import type { CashRegisterSession } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { brl } from '@shared/format';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

export interface CashMovementData {
  session: CashRegisterSession;
  type: 'withdrawal' | 'supply';
}

/** Sangria (retirada) ou suprimento (reforço) do caixa. Fecha devolvendo a sessão atualizada. */
@Component({
  selector: 'twl-cash-movement-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell
      [title]="data.type === 'withdrawal' ? 'Sangria' : 'Suprimento'"
      [subtitle]="data.session.registerName"
    >
      <form id="movement-form" class="flex flex-col gap-4" novalidate (submit)="onSubmit($event)">
        <ui-field label="Valor (R$)" forId="m-amount" [error]="err(f.amount)"
          ><input uiInput id="m-amount" type="number" step="0.01" [formField]="f.amount"
        /></ui-field>
        <ui-field label="Motivo" forId="m-reason" [error]="err(f.reason)"
          ><input uiInput id="m-reason" [formField]="f.reason"
        /></ui-field>
        @if (formError()) {
          <p class="m-0 rounded-lg bg-danger-bg px-3 py-2 text-[13px] text-danger-fg" role="alert">
            {{ formError() }}
          </p>
        }
      </form>
      <ng-container dialogFooter>
        <button uiButton variant="secondary" type="button" (click)="ref.close(null)">
          Cancelar
        </button>
        <button uiButton type="submit" form="movement-form" [disabled]="f().submitting()">
          Confirmar
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class CashMovementDialog {
  protected readonly data = inject<CashMovementData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<CashRegisterSession | null>>(DialogRef);
  private readonly api = inject(PosApi);
  private readonly toast = inject(ToastService);
  protected readonly err = fieldError;
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal<{ amount: number | null; reason: string }>({
    amount: null,
    reason: '',
  });
  protected readonly f = form(this.model, (p) => {
    required(p.amount, { message: 'Informe o valor.' });
    min(p.amount, 0.01, { message: 'O valor deve ser maior que zero.' });
    required(p.reason, { message: 'Informe o motivo.' });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      try {
        const session = await firstValueFrom(
          this.api.registerMovement({
            sessionId: this.data.session.id,
            type: this.data.type,
            amount: m.amount ?? 0,
            reason: m.reason.trim(),
          }),
        );
        this.toast.success(
          this.data.type === 'withdrawal' ? 'Sangria registrada.' : 'Suprimento registrado.',
        );
        this.ref.close(session);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

/** Fechamento de caixa: confere o valor contado com o esperado. */
@Component({
  selector: 'twl-close-register-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell title="Fechar caixa" [subtitle]="session.registerName">
      <form id="close-form" class="flex flex-col gap-4" novalidate (submit)="onSubmit($event)">
        <p class="m-0 rounded-lg bg-canvas px-3 py-2.5 text-sm">
          Valor esperado em dinheiro: <strong>{{ brl(session.expectedAmount) }}</strong>
        </p>
        <ui-field label="Valor contado (R$)" forId="counted" [error]="err(f.countedAmount)"
          ><input uiInput id="counted" type="number" step="0.01" [formField]="f.countedAmount"
        /></ui-field>
        @if (difference() !== null) {
          <p
            class="m-0 text-[13px] font-medium"
            [class]="difference() === 0 ? 'text-success-fg' : 'text-warning-fg'"
          >
            {{
              difference() === 0
                ? 'Caixa conferido, sem diferença.'
                : 'Diferença: ' + brl(difference()!)
            }}
          </p>
        }
        <ui-field label="Observação" forId="close-note" [optional]="true"
          ><input uiInput id="close-note" [formField]="f.note"
        /></ui-field>
        @if (formError()) {
          <p class="m-0 rounded-lg bg-danger-bg px-3 py-2 text-[13px] text-danger-fg" role="alert">
            {{ formError() }}
          </p>
        }
      </form>
      <ng-container dialogFooter>
        <button uiButton variant="secondary" type="button" (click)="ref.close(false)">
          Cancelar
        </button>
        <button
          uiButton
          variant="danger"
          type="submit"
          form="close-form"
          [disabled]="f().submitting()"
        >
          Fechar caixa
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class CloseRegisterDialog {
  protected readonly session = inject<CashRegisterSession>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(PosApi);
  private readonly toast = inject(ToastService);
  protected readonly err = fieldError;
  protected readonly brl = brl;
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal<{ countedAmount: number | null; note: string }>({
    countedAmount: null,
    note: '',
  });
  protected readonly f = form(this.model, (p) => {
    required(p.countedAmount, { message: 'Informe o valor contado.' });
    min(p.countedAmount, 0, { message: 'O valor não pode ser negativo.' });
  });
  protected readonly difference = () => {
    const counted = this.model().countedAmount;
    return counted === null
      ? null
      : Math.round((counted - this.session.expectedAmount) * 100) / 100;
  };

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      try {
        await firstValueFrom(
          this.api.closeRegister({
            sessionId: this.session.id,
            countedAmount: m.countedAmount ?? 0,
            note: m.note.trim() || null,
          }),
        );
        this.toast.success('Caixa fechado.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

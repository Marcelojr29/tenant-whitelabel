import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormField, form, min, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { FinanceApi } from '@core/api/finance.api';
import { errorMessage } from '@core/http/api-error';
import type { EntryType, FinancialEntry, PaymentMethod } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { fieldError } from '@shared/forms';
import { PAYMENT_LABEL, brl, isoDay } from '@shared/format';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

const CATEGORIES: Record<EntryType, string[]> = {
  payable: [
    'Fornecedores',
    'Aluguel',
    'Energia',
    'Folha de pagamento',
    'Impostos',
    'Marketing',
    'Outros',
  ],
  receivable: ['Vendas a prazo', 'Cartão a receber', 'Serviços', 'Outros'],
};

/** Novo lançamento financeiro (a pagar ou a receber), com recorrência mensal opcional. */
@Component({
  selector: 'twl-entry-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell title="Novo lançamento">
      <form
        id="entry-form"
        class="grid gap-4 sm:grid-cols-2"
        novalidate
        (submit)="onSubmit($event)"
      >
        <ui-field label="Tipo" forId="type">
          <select uiInput id="type" [formField]="f.type">
            <option value="payable">Conta a pagar</option>
            <option value="receivable">Conta a receber</option>
          </select>
        </ui-field>
        <ui-field label="Categoria" forId="category">
          <select uiInput id="category" [formField]="f.category">
            @for (c of categories(); track c) {
              <option [value]="c">{{ c }}</option>
            }
          </select>
        </ui-field>
        <ui-field
          class="sm:col-span-2"
          label="Descrição"
          forId="description"
          [error]="err(f.description)"
          ><input uiInput id="description" [formField]="f.description"
        /></ui-field>
        <ui-field label="Fornecedor / cliente" forId="counterparty" [optional]="true"
          ><input uiInput id="counterparty" [formField]="f.counterparty"
        /></ui-field>
        <ui-field label="Valor (R$)" forId="amount" [error]="err(f.amount)"
          ><input uiInput id="amount" type="number" step="0.01" [formField]="f.amount"
        /></ui-field>
        <ui-field label="Vencimento" forId="dueDate" [error]="err(f.dueDate)"
          ><input uiInput id="dueDate" type="date" [formField]="f.dueDate"
        /></ui-field>
        <ui-field label="Loja" forId="store" [optional]="true">
          <select uiInput id="store" [formField]="f.storeId">
            <option value="">Todas</option>
            @for (s of stores(); track s.id) {
              <option [value]="s.id">{{ s.name }}</option>
            }
          </select>
        </ui-field>
        <ui-field label="Recorrência" forId="recurrence">
          <select uiInput id="recurrence" [formField]="f.recurrence">
            <option value="none">Não se repete</option>
            <option value="monthly">Mensal (12 meses)</option>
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
        <button uiButton type="submit" form="entry-form" [disabled]="f().submitting()">
          Salvar lançamento
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class EntryDialog {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(FinanceApi);
  private readonly toast = inject(ToastService);
  protected readonly stores = inject(ReferenceData).stores;
  protected readonly err = fieldError;
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal<{
    type: EntryType;
    category: string;
    description: string;
    counterparty: string;
    amount: number | null;
    dueDate: string;
    storeId: string;
    recurrence: 'none' | 'monthly';
  }>({
    type: 'payable',
    category: 'Fornecedores',
    description: '',
    counterparty: '',
    amount: null,
    dueDate: isoDay(7),
    storeId: '',
    recurrence: 'none',
  });

  protected readonly categories = computed(() => CATEGORIES[this.model().type]);
  protected readonly f = form(this.model, (p) => {
    required(p.description, { message: 'Informe a descrição.' });
    required(p.amount, { message: 'Informe o valor.' });
    min(p.amount, 0.01, { message: 'O valor deve ser maior que zero.' });
    required(p.dueDate, { message: 'Informe o vencimento.' });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      const category = CATEGORIES[m.type].includes(m.category) ? m.category : CATEGORIES[m.type][0];
      try {
        await firstValueFrom(
          this.api.createEntry({
            type: m.type,
            category,
            description: m.description.trim(),
            counterparty: m.counterparty.trim() || null,
            dueDate: m.dueDate,
            amount: m.amount ?? 0,
            storeId: m.storeId || null,
            recurrence: m.recurrence,
          }),
        );
        this.toast.success('Lançamento criado.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

/** Baixa (pagamento/recebimento) de um lançamento. */
@Component({
  selector: 'twl-settle-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell
      [title]="entry.type === 'payable' ? 'Registrar pagamento' : 'Registrar recebimento'"
      [subtitle]="entry.description + ' · ' + brl(entry.amount)"
    >
      <form
        id="settle-form"
        class="grid gap-4 sm:grid-cols-2"
        novalidate
        (submit)="onSubmit($event)"
      >
        <ui-field label="Data" forId="paidAt" [error]="err(f.paidAt)"
          ><input uiInput id="paidAt" type="date" [formField]="f.paidAt"
        /></ui-field>
        <ui-field label="Forma" forId="paymentMethod">
          <select uiInput id="paymentMethod" [formField]="f.paymentMethod">
            @for (m of methods; track m.value) {
              <option [value]="m.value">{{ m.label }}</option>
            }
          </select>
        </ui-field>
        <ui-field
          class="sm:col-span-2"
          label="Valor efetivo (R$)"
          forId="amountPaid"
          [error]="err(f.amountPaid)"
          ><input uiInput id="amountPaid" type="number" step="0.01" [formField]="f.amountPaid"
        /></ui-field>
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
        <button uiButton type="submit" form="settle-form" [disabled]="f().submitting()">
          Confirmar
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class SettleDialog {
  protected readonly entry = inject<FinancialEntry>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(FinanceApi);
  private readonly toast = inject(ToastService);
  protected readonly err = fieldError;
  protected readonly brl = brl;
  protected readonly formError = signal<string | null>(null);
  protected readonly methods = (Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((value) => ({
    value,
    label: PAYMENT_LABEL[value],
  }));

  private readonly model = signal<{
    paidAt: string;
    paymentMethod: PaymentMethod;
    amountPaid: number | null;
  }>({
    paidAt: isoDay(),
    paymentMethod: 'pix',
    amountPaid: this.entry.amount,
  });
  protected readonly f = form(this.model, (p) => {
    required(p.paidAt, { message: 'Informe a data.' });
    required(p.amountPaid, { message: 'Informe o valor.' });
    min(p.amountPaid, 0.01, { message: 'O valor deve ser maior que zero.' });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      try {
        await firstValueFrom(
          this.api.settle(this.entry.id, {
            paidAt: m.paidAt,
            paymentMethod: m.paymentMethod,
            amountPaid: m.amountPaid ?? 0,
          }),
        );
        this.toast.success('Baixa registrada.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

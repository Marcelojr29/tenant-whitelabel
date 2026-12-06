import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, email, form, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { CustomersApi } from '@core/api/customers.api';
import { errorMessage } from '@core/http/api-error';
import type { Customer } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

/** Cadastro/edição de cliente. `data` = cliente existente (edição) ou null (novo). */
@Component({
  selector: 'twl-customer-form-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell [title]="data ? 'Editar cliente' : 'Novo cliente'">
      <form
        id="customer-form"
        class="grid gap-4 sm:grid-cols-2"
        novalidate
        (submit)="onSubmit($event)"
      >
        <ui-field class="sm:col-span-2" label="Nome" forId="c-name" [error]="err(f.name)"
          ><input uiInput id="c-name" [formField]="f.name"
        /></ui-field>
        <ui-field label="E-mail" forId="c-email" [error]="err(f.email)" [optional]="true"
          ><input uiInput id="c-email" type="email" [formField]="f.email"
        /></ui-field>
        <ui-field label="Telefone" forId="c-phone" [optional]="true"
          ><input
            uiInput
            id="c-phone"
            type="tel"
            placeholder="(92) 99999-9999"
            [formField]="f.phone"
        /></ui-field>
        <ui-field label="CPF/CNPJ" forId="c-doc" [optional]="true"
          ><input uiInput id="c-doc" inputmode="numeric" [formField]="f.document"
        /></ui-field>
        <ui-field label="Nascimento" forId="c-birth" [optional]="true"
          ><input uiInput id="c-birth" type="date" [formField]="f.birthDate"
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
        <button uiButton variant="secondary" type="button" (click)="ref.close(null)">
          Cancelar
        </button>
        <button uiButton type="submit" form="customer-form" [disabled]="f().submitting()">
          Salvar
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class CustomerFormDialog {
  protected readonly data = inject<Customer | null>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<Customer | null>>(DialogRef);
  private readonly api = inject(CustomersApi);
  private readonly toast = inject(ToastService);

  protected readonly err = fieldError;
  protected readonly formError = signal<string | null>(null);
  private readonly model = signal({
    name: this.data?.name ?? '',
    email: this.data?.email ?? '',
    phone: this.data?.phone ?? '',
    document: this.data?.document ?? '',
    birthDate: this.data?.birthDate ?? '',
  });
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'Informe o nome.' });
    email(p.email, { message: 'E-mail inválido.', when: ({ value }) => value() !== '' });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    this.formError.set(null);
    void submit(this.f, async () => {
      const m = this.model();
      const body = {
        name: m.name.trim(),
        email: m.email.trim() || null,
        phone: m.phone.trim() || null,
        document: m.document.trim() || null,
        birthDate: m.birthDate || null,
        address: this.data?.address ?? null,
      };
      try {
        const saved = await firstValueFrom(
          this.data ? this.api.update(this.data.id, body) : this.api.create(body),
        );
        this.toast.success(this.data ? 'Cliente atualizado.' : 'Cliente cadastrado.');
        this.ref.close(saved);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

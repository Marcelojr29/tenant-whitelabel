import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { StoreSetting } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

/** Cria ou edita uma filial (loja física) do tenant. */
@Component({
  selector: 'twl-store-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell [title]="data ? 'Editar filial' : 'Nova filial'">
      <form
        id="store-form"
        class="grid gap-4 sm:grid-cols-2"
        novalidate
        (submit)="onSubmit($event)"
      >
        <ui-field label="Nome" forId="s-name" [error]="err(f.name)"
          ><input uiInput id="s-name" [formField]="f.name"
        /></ui-field>
        <ui-field label="Código" forId="s-code" [error]="err(f.code)"
          ><input uiInput id="s-code" [formField]="f.code"
        /></ui-field>
        <ui-field label="Telefone" forId="s-phone" [optional]="true"
          ><input uiInput id="s-phone" type="tel" [formField]="f.phone"
        /></ui-field>
        <ui-field label="CEP" forId="s-zip" [optional]="true"
          ><input uiInput id="s-zip" inputmode="numeric" [formField]="f.zipCode"
        /></ui-field>
        <ui-field class="sm:col-span-2" label="Logradouro" forId="s-street" [optional]="true"
          ><input uiInput id="s-street" [formField]="f.street"
        /></ui-field>
        <ui-field label="Número" forId="s-number" [optional]="true"
          ><input uiInput id="s-number" [formField]="f.number"
        /></ui-field>
        <ui-field label="Bairro" forId="s-district" [optional]="true"
          ><input uiInput id="s-district" [formField]="f.district"
        /></ui-field>
        <ui-field label="Cidade" forId="s-city" [optional]="true"
          ><input uiInput id="s-city" [formField]="f.city"
        /></ui-field>
        <ui-field label="UF" forId="s-state" [optional]="true"
          ><input uiInput id="s-state" [formField]="f.state"
        /></ui-field>
        <label class="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            class="h-4 w-4 accent-[var(--color-primary)]"
            [formField]="f.active"
          />
          Filial ativa
        </label>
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
        <button uiButton type="submit" form="store-form" [disabled]="f().submitting()">
          Salvar
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class StoreDialog {
  protected readonly data = inject<StoreSetting | null>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(SettingsApi);
  private readonly toast = inject(ToastService);
  protected readonly err = fieldError;
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal({
    name: this.data?.name ?? '',
    code: this.data?.code ?? '',
    phone: this.data?.phone ?? '',
    zipCode: this.data?.address?.zipCode ?? '',
    street: this.data?.address?.street ?? '',
    number: this.data?.address?.number ?? '',
    district: this.data?.address?.district ?? '',
    city: this.data?.address?.city ?? '',
    state: this.data?.address?.state ?? '',
    active: this.data?.active ?? true,
  });
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'Informe o nome da filial.' });
    required(p.code, { message: 'Informe um código.' });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      const hasAddress = [m.zipCode, m.street, m.number, m.district, m.city, m.state].some((v) =>
        v.trim(),
      );
      const body = {
        name: m.name.trim(),
        code: m.code.trim(),
        active: m.active,
        phone: m.phone.trim() || null,
        address: hasAddress
          ? {
              zipCode: m.zipCode.trim(),
              street: m.street.trim(),
              number: m.number.trim(),
              complement: this.data?.address?.complement ?? null,
              district: m.district.trim(),
              city: m.city.trim(),
              state: m.state.trim().toUpperCase(),
            }
          : null,
      };
      try {
        await firstValueFrom(
          this.data ? this.api.updateStore(this.data.id, body) : this.api.createStore(body),
        );
        this.toast.success('Filial salva.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

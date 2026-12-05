import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormField, email, form, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { CompanySettings } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { Field, UiInput } from '@shared/ui/field';

const empty = (): CompanySettings => ({
  legalName: '',
  tradeName: '',
  document: '',
  email: '',
  phone: '',
  address: {
    zipCode: '',
    street: '',
    number: '',
    complement: null,
    district: '',
    city: '',
    state: '',
  },
});

@Component({
  selector: 'twl-company-tab',
  imports: [FormField, Card, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card title="Dados da empresa">
      <form class="grid gap-4 sm:grid-cols-2" novalidate (submit)="onSubmit($event)">
        <ui-field label="Razão social" forId="legalName" [error]="err(f.legalName)"
          ><input uiInput id="legalName" [formField]="f.legalName"
        /></ui-field>
        <ui-field label="Nome fantasia" forId="tradeName" [error]="err(f.tradeName)"
          ><input uiInput id="tradeName" [formField]="f.tradeName"
        /></ui-field>
        <ui-field label="CNPJ" forId="document" [error]="err(f.document)"
          ><input uiInput id="document" inputmode="numeric" [formField]="f.document"
        /></ui-field>
        <ui-field label="E-mail" forId="email" [error]="err(f.email)"
          ><input uiInput id="email" type="email" [formField]="f.email"
        /></ui-field>
        <ui-field label="Telefone" forId="phone"
          ><input uiInput id="phone" type="tel" [formField]="f.phone"
        /></ui-field>
        <ui-field label="CEP" forId="zip"
          ><input uiInput id="zip" inputmode="numeric" [formField]="f.address.zipCode"
        /></ui-field>
        <ui-field class="sm:col-span-2" label="Logradouro" forId="street"
          ><input uiInput id="street" [formField]="f.address.street"
        /></ui-field>
        <ui-field label="Número" forId="number"
          ><input uiInput id="number" [formField]="f.address.number"
        /></ui-field>
        <ui-field label="Bairro" forId="district"
          ><input uiInput id="district" [formField]="f.address.district"
        /></ui-field>
        <ui-field label="Cidade" forId="city"
          ><input uiInput id="city" [formField]="f.address.city"
        /></ui-field>
        <ui-field label="UF" forId="state"
          ><input uiInput id="state" [formField]="f.address.state"
        /></ui-field>
        <div class="flex justify-end sm:col-span-2">
          <button uiButton type="submit" [disabled]="f().submitting()">Salvar alterações</button>
        </div>
      </form>
    </ui-card>
  `,
})
export class CompanyTab {
  private readonly api = inject(SettingsApi);
  private readonly toast = inject(ToastService);
  protected readonly err = fieldError;

  private readonly current = rxResource({ stream: () => this.api.company() });
  private readonly model = signal<CompanySettings>(empty());
  protected readonly f = form(this.model, (p) => {
    required(p.legalName, { message: 'Informe a razão social.' });
    required(p.tradeName, { message: 'Informe o nome fantasia.' });
    required(p.document, { message: 'Informe o CNPJ.' });
    required(p.email, { message: 'Informe o e-mail.' });
    email(p.email, { message: 'E-mail inválido.' });
  });

  constructor() {
    effect(() => {
      const value = this.current.value();
      if (value) this.model.set(value);
    });
  }

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      try {
        await firstValueFrom(this.api.updateCompany(this.model()));
        this.toast.success('Dados da empresa salvos.');
      } catch (error) {
        this.toast.error(errorMessage(error));
      }
      return undefined;
    });
  }
}

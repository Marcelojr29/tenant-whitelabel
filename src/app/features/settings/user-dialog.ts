import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, email, form, minLength, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { UserAccount, UserRole } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { fieldError } from '@shared/forms';
import { ROLE_LABEL } from '@shared/labels';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

const ROLES: UserRole[] = ['owner', 'manager', 'cashier', 'stock', 'finance'];

@Component({
  selector: 'twl-user-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell [title]="data ? 'Editar usuário' : 'Novo usuário'">
      <form id="user-form" class="grid gap-4 sm:grid-cols-2" novalidate (submit)="onSubmit($event)">
        <ui-field label="Nome" forId="u-name" [error]="err(f.name)"
          ><input uiInput id="u-name" [formField]="f.name"
        /></ui-field>
        <ui-field label="E-mail" forId="u-email" [error]="err(f.email)"
          ><input uiInput id="u-email" type="email" [formField]="f.email"
        /></ui-field>
        <ui-field label="Perfil" forId="u-role">
          <select uiInput id="u-role" [formField]="f.role">
            @for (r of roles; track r) {
              <option [value]="r">{{ roleLabel[r] }}</option>
            }
          </select>
        </ui-field>
        <ui-field
          [label]="data ? 'Nova senha' : 'Senha'"
          forId="u-pass"
          [error]="err(f.password)"
          [optional]="!!data"
          [hint]="data ? 'Deixe vazio para manter a atual.' : null"
        >
          <input
            uiInput
            id="u-pass"
            type="password"
            autocomplete="new-password"
            [formField]="f.password"
          />
        </ui-field>
        <fieldset class="m-0 border-0 p-0 sm:col-span-2">
          <legend class="mb-1.5 p-0 text-[13px] font-medium">Lojas com acesso</legend>
          <div class="flex flex-wrap gap-4">
            @for (s of stores(); track s.id) {
              <label class="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  class="h-4 w-4 accent-[var(--color-primary)]"
                  [checked]="storeIds().includes(s.id)"
                  (change)="toggleStore(s.id)"
                />
                {{ s.name }}
              </label>
            }
          </div>
        </fieldset>
        <label class="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            class="h-4 w-4 accent-[var(--color-primary)]"
            [formField]="f.active"
          />
          Usuário ativo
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
        <button uiButton type="submit" form="user-form" [disabled]="f().submitting()">
          Salvar
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class UserDialog {
  protected readonly data = inject<UserAccount | null>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(SettingsApi);
  private readonly toast = inject(ToastService);
  protected readonly stores = inject(ReferenceData).stores;

  protected readonly roles = ROLES;
  protected readonly roleLabel = ROLE_LABEL;
  protected readonly err = fieldError;
  protected readonly formError = signal<string | null>(null);
  protected readonly storeIds = signal<string[]>(this.data?.storeIds ?? []);

  private readonly model = signal<{
    name: string;
    email: string;
    role: UserRole;
    password: string;
    active: boolean;
  }>({
    name: this.data?.name ?? '',
    email: this.data?.email ?? '',
    role: this.data?.role ?? 'cashier',
    password: '',
    active: this.data?.active ?? true,
  });
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'Informe o nome.' });
    required(p.email, { message: 'Informe o e-mail.' });
    email(p.email, { message: 'E-mail inválido.' });
    required(p.password, { message: 'Informe a senha.', when: () => !this.data });
    minLength(p.password, 6, {
      message: 'Use ao menos 6 caracteres.',
      when: ({ value }) => value() !== '',
    });
  });

  protected toggleStore(id: string) {
    this.storeIds.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      const body = {
        name: m.name.trim(),
        email: m.email.trim(),
        role: m.role,
        active: m.active,
        storeIds: this.storeIds(),
        ...(m.password ? { password: m.password } : {}),
      };
      try {
        await firstValueFrom(
          this.data ? this.api.updateUser(this.data.id, body) : this.api.createUser(body),
        );
        this.toast.success('Usuário salvo.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

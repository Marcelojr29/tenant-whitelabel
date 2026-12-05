import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, email, form, pattern, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { PlatformApi } from '@core/api/platform.api';
import { errorMessage } from '@core/http/api-error';
import type { ModuleKey, PlanKey } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { MODULE_LABEL, PLAN_LABEL } from '@shared/labels';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';

/** Cria um novo tenant (loja cliente) com plano, domínio, cor e primeiro administrador. */
@Component({
  selector: 'twl-tenant-create-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell title="Novo tenant" subtitle="Cria a loja cliente e o primeiro administrador.">
      <form
        id="tenant-form"
        class="grid gap-4 sm:grid-cols-2"
        novalidate
        (submit)="onSubmit($event)"
      >
        <ui-field
          class="sm:col-span-2"
          label="Nome da empresa"
          forId="companyName"
          [error]="err(f.companyName)"
          ><input uiInput id="companyName" [formField]="f.companyName"
        /></ui-field>
        <ui-field label="Identificador (slug)" forId="slug" [error]="err(f.slug)"
          ><input uiInput id="slug" placeholder="modaaurora" [formField]="f.slug"
        /></ui-field>
        <ui-field label="Domínio" forId="domain" [error]="err(f.domain)"
          ><input uiInput id="domain" placeholder="loja.cliente.com.br" [formField]="f.domain"
        /></ui-field>
        <ui-field label="Plano" forId="plan">
          <select uiInput id="plan" [formField]="f.plan">
            @for (p of plans; track p) {
              <option [value]="p">{{ planLabel[p] }}</option>
            }
          </select>
        </ui-field>
        <ui-field label="Cor primária" forId="primaryColor" [error]="err(f.primaryColor)"
          ><input uiInput id="primaryColor" [formField]="f.primaryColor"
        /></ui-field>
        <ui-field label="Administrador" forId="adminName" [error]="err(f.adminName)"
          ><input uiInput id="adminName" [formField]="f.adminName"
        /></ui-field>
        <ui-field label="E-mail do administrador" forId="adminEmail" [error]="err(f.adminEmail)"
          ><input uiInput id="adminEmail" type="email" [formField]="f.adminEmail"
        /></ui-field>
        <fieldset class="m-0 border-0 p-0 sm:col-span-2">
          <legend class="mb-1.5 p-0 text-[13px] font-medium">Módulos iniciais</legend>
          <div class="grid gap-2 sm:grid-cols-2">
            @for (m of moduleKeys; track m) {
              <label class="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  class="h-4 w-4 accent-[var(--color-primary)]"
                  [checked]="modules().includes(m)"
                  (change)="toggle(m)"
                />
                {{ moduleLabel[m].label }}
              </label>
            }
          </div>
        </fieldset>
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
        <button uiButton type="submit" form="tenant-form" [disabled]="f().submitting()">
          Criar tenant
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class TenantCreateDialog {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(PlatformApi);
  private readonly toast = inject(ToastService);

  protected readonly err = fieldError;
  protected readonly plans: PlanKey[] = ['start', 'pro', 'business'];
  protected readonly planLabel = PLAN_LABEL;
  protected readonly moduleLabel = MODULE_LABEL;
  protected readonly moduleKeys = Object.keys(MODULE_LABEL) as ModuleKey[];
  protected readonly modules = signal<ModuleKey[]>(['catalog', 'inventory', 'pos', 'sales']);
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal<{
    companyName: string;
    slug: string;
    domain: string;
    plan: PlanKey;
    primaryColor: string;
    adminName: string;
    adminEmail: string;
  }>({
    companyName: '',
    slug: '',
    domain: '',
    plan: 'start',
    primaryColor: '#1D4ED8',
    adminName: '',
    adminEmail: '',
  });
  protected readonly f = form(this.model, (p) => {
    required(p.companyName, { message: 'Informe o nome da empresa.' });
    required(p.slug, { message: 'Informe o identificador.' });
    pattern(p.slug, /^[a-z0-9-]{3,}$/, { message: 'Use 3+ letras minúsculas, números ou hífen.' });
    required(p.domain, { message: 'Informe o domínio.' });
    pattern(p.primaryColor, /^#[0-9a-fA-F]{6}$/, { message: 'Use o formato #RRGGBB.' });
    required(p.adminName, { message: 'Informe o administrador.' });
    required(p.adminEmail, { message: 'Informe o e-mail.' });
    email(p.adminEmail, { message: 'E-mail inválido.' });
  });

  protected toggle(key: ModuleKey) {
    this.modules.update((list) =>
      list.includes(key) ? list.filter((m) => m !== key) : [...list, key],
    );
  }

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      try {
        await firstValueFrom(this.api.createTenant({ ...this.model(), modules: this.modules() }));
        this.toast.success('Tenant criado.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

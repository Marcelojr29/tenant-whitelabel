import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthStore } from '@core/auth/auth.store';
import { PageHeader } from '@shared/ui/page-header';
import { BrandingTab } from './branding-tab';
import { CompanyTab } from './company-tab';
import { IntegrationsTab } from './integrations-tab';
import { PaymentsTab } from './payments-tab';
import { StoresTab } from './stores-tab';
import { TaxesTab } from './taxes-tab';
import { UsersTab } from './users-tab';

/** Configurações: navegação vertical por seção e conteúdo ao lado (como no design). */
@Component({
  selector: 'twl-settings-page',
  imports: [
    PageHeader,
    BrandingTab,
    CompanyTab,
    StoresTab,
    UsersTab,
    PaymentsTab,
    TaxesTab,
    IntegrationsTab,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Configurações" eyebrow="Sistema" />
    <div class="grid items-start gap-4 lg:grid-cols-[210px_minmax(0,1fr)]">
      <nav
        aria-label="Seções de configuração"
        class="scrollbar-thin flex gap-0.5 overflow-x-auto rounded-xl border border-line bg-surface p-2.5 lg:flex-col lg:overflow-visible"
      >
        @for (t of tabs(); track t.value) {
          <button
            type="button"
            class="h-[42px] shrink-0 rounded-lg px-3 text-left text-sm whitespace-nowrap"
            [class]="
              tab() === t.value
                ? 'bg-primary-soft font-semibold text-primary'
                : 'font-medium text-ink-2 hover:bg-canvas'
            "
            [attr.aria-current]="tab() === t.value ? 'page' : null"
            (click)="tab.set(t.value)"
          >
            {{ t.label }}
          </button>
        }
      </nav>
      <div class="min-w-0">
        @switch (tab()) {
          @case ('branding') {
            <twl-branding-tab />
          }
          @case ('company') {
            <twl-company-tab />
          }
          @case ('stores') {
            <twl-stores-tab />
          }
          @case ('users') {
            <twl-users-tab />
          }
          @case ('payments') {
            <twl-payments-tab />
          }
          @case ('taxes') {
            <twl-taxes-tab />
          }
          @case ('integrations') {
            <twl-integrations-tab />
          }
        }
      </div>
    </div>
  `,
})
export class SettingsPage {
  private readonly canWrite = inject(AuthStore).can('settings:write');
  protected readonly tab = signal('branding');
  protected readonly tabs = computed(() => [
    { value: 'branding', label: 'Marca e aparência' },
    { value: 'company', label: 'Dados da empresa' },
    ...(this.canWrite
      ? [
          { value: 'stores', label: 'Filiais' },
          { value: 'users', label: 'Usuários e permissões' },
          { value: 'payments', label: 'Formas de pagamento' },
          { value: 'taxes', label: 'Impostos' },
          { value: 'integrations', label: 'Integrações' },
        ]
      : []),
  ]);
}

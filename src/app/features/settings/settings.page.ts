import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthStore } from '@core/auth/auth.store';
import { FilterChips } from '@shared/ui/filter-chips';
import { PageHeader } from '@shared/ui/page-header';
import { BrandingTab } from './branding-tab';
import { CompanyTab } from './company-tab';
import { ModulesTab } from './modules-tab';
import { UsersTab } from './users-tab';

@Component({
  selector: 'twl-settings-page',
  imports: [PageHeader, FilterChips, CompanyTab, BrandingTab, ModulesTab, UsersTab],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Configurações" eyebrow="Empresa, marca e acessos" />
    <ui-filter-chips [options]="tabs()" [(value)]="tab" label="Seções" />
    @switch (tab()) {
      @case ('company') {
        <twl-company-tab />
      }
      @case ('branding') {
        <twl-branding-tab />
      }
      @case ('modules') {
        <twl-modules-tab />
      }
      @case ('users') {
        <twl-users-tab />
      }
    }
  `,
})
export class SettingsPage {
  private readonly canWrite = inject(AuthStore).can('settings:write');
  protected readonly tab = signal('company');
  protected readonly tabs = computed(() => [
    { value: 'company', label: 'Empresa' },
    { value: 'branding', label: 'Marca e aparência' },
    ...(this.canWrite
      ? [
          { value: 'modules', label: 'Módulos' },
          { value: 'users', label: 'Usuários' },
        ]
      : []),
  ]);
}

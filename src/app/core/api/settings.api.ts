import { Injectable, inject } from '@angular/core';
import type {
  BrandingSettings,
  CompanySettings,
  Id,
  LogoUploadResponse,
  ModuleSetting,
  UpdateModulesRequest,
  UserAccount,
  UserInput,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class SettingsApi {
  private readonly api = inject(ApiClient);

  /** GET /settings/company */
  company() {
    return this.api.get<CompanySettings>('/settings/company');
  }

  /** PUT /settings/company */
  updateCompany(body: CompanySettings) {
    return this.api.put<CompanySettings>('/settings/company', body);
  }

  /** GET /settings/branding */
  branding() {
    return this.api.get<BrandingSettings>('/settings/branding');
  }

  /** PUT /settings/branding */
  updateBranding(body: BrandingSettings) {
    return this.api.put<BrandingSettings>('/settings/branding', body);
  }

  /** POST /settings/branding/logo (multipart, campo 'file') */
  uploadLogo(file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.api.upload<LogoUploadResponse>('/settings/branding/logo', form);
  }

  /** GET /settings/modules */
  modules() {
    return this.api.get<ModuleSetting[]>('/settings/modules');
  }

  /** PUT /settings/modules */
  updateModules(body: UpdateModulesRequest) {
    return this.api.put<ModuleSetting[]>('/settings/modules', body);
  }

  /** GET /settings/users */
  users() {
    return this.api.get<UserAccount[]>('/settings/users');
  }

  /** POST /settings/users */
  createUser(body: UserInput) {
    return this.api.post<UserAccount>('/settings/users', body);
  }

  /** PUT /settings/users/:id */
  updateUser(id: Id, body: UserInput) {
    return this.api.put<UserAccount>(`/settings/users/${id}`, body);
  }
}

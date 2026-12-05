import type { Address, Id } from './common';
import type { UserRole } from './auth';
import type { ModuleKey } from './tenant';

/** GET/PUT /settings/company */
export interface CompanySettings {
  legalName: string;
  tradeName: string;
  /** CNPJ (somente números). */
  document: string;
  email: string;
  phone: string;
  address: Address;
}

/** GET/PUT /settings/branding */
export interface BrandingSettings {
  displayName: string;
  logoUrl: string | null;
  primaryColor: string;
  domain: string;
  loginTitle: string;
  loginSubtitle: string;
  loginHighlights: string[];
}

/** Resposta de POST /settings/branding/logo (multipart/form-data, campo 'file'). */
export interface LogoUploadResponse {
  url: string;
}

/** Item de GET /settings/modules */
export interface ModuleSetting {
  key: ModuleKey;
  enabled: boolean;
  /** Se o plano contratado inclui o módulo; false = não pode ser ligado. */
  includedInPlan: boolean;
}

/** PUT /settings/modules */
export interface UpdateModulesRequest {
  enabled: ModuleKey[];
}

/** Item de GET /settings/users */
export interface UserAccount {
  id: Id;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  storeIds: Id[];
}

/** POST /settings/users e PUT /settings/users/:id */
export interface UserInput {
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  storeIds: Id[];
  /** Obrigatória na criação; opcional na edição. */
  password?: string;
}

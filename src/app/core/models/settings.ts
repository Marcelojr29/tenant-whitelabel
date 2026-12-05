import type { Address, Id } from './common';
import type { PaymentMethod } from './sales';
import type { Store } from './tenant';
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

/** Item de GET /settings/stores — filial com dados de contato. */
export interface StoreSetting extends Store {
  phone: string | null;
  address: Address | null;
}

/** POST /settings/stores e PUT /settings/stores/:id */
export interface StoreInput {
  name: string;
  code: string;
  active: boolean;
  phone: string | null;
  address: Address | null;
}

/** Item de GET/PUT /settings/payment-methods */
export interface PaymentMethodSetting {
  method: PaymentMethod;
  enabled: boolean;
  /** Máximo de parcelas (só crédito); 1 nos demais. */
  maxInstallments: number;
  /** Taxa cobrada pelo adquirente/banco, em %. */
  feePct: number;
}

export type TaxRegime = 'simples' | 'presumido' | 'real';

/** GET/PUT /settings/taxes */
export interface TaxSettings {
  regime: TaxRegime;
  defaultNcm: string;
  defaultCfop: string;
  icmsPct: number;
  pisPct: number;
  cofinsPct: number;
  issPct: number;
  /** Se o PDV emite NFC-e automaticamente a cada venda. */
  emitFiscalByDefault: boolean;
}

export type IntegrationKey = 'fiscal' | 'payments' | 'whatsapp' | 'ecommerce' | 'accounting';

/** Item de GET /settings/integrations */
export interface IntegrationSetting {
  key: IntegrationKey;
  name: string;
  description: string;
  enabled: boolean;
  /** Chave de API mascarada (ex.: '••••a91f'); null se nunca configurada. */
  apiKeyMasked: string | null;
}

/** PUT /settings/integrations/:key — enviar apiKey só quando for trocá-la. */
export interface IntegrationUpdate {
  enabled: boolean;
  apiKey?: string;
}

import type { Id, IsoDateTime, Money, PageQuery } from './common';
import type { ModuleKey, PlanKey } from './tenant';

export type TenantStatus = 'active' | 'trial' | 'past_due' | 'suspended';

/** Item de GET /platform/tenants (somente platform_admin). */
export interface TenantSummary {
  id: Id;
  companyName: string;
  domain: string;
  plan: PlanKey;
  modules: ModuleKey[];
  usersCount: number;
  status: TenantStatus;
  primaryColor: string;
  createdAt: IsoDateTime;
}

export interface TenantListQuery extends PageQuery {
  status?: TenantStatus;
  plan?: PlanKey;
}

/** POST /platform/tenants — cria o tenant e o usuário owner. */
export interface TenantCreateRequest {
  companyName: string;
  /** Identificador único, usado no subdomínio padrão. */
  slug: string;
  domain: string;
  plan: PlanKey;
  primaryColor: string;
  modules: ModuleKey[];
  adminName: string;
  adminEmail: string;
}

/** PATCH /platform/tenants/:id */
export interface TenantUpdateRequest {
  plan?: PlanKey;
  status?: TenantStatus;
  modules?: ModuleKey[];
  primaryColor?: string;
  domain?: string;
}

/** GET /platform/stats */
export interface PlatformStats {
  activeTenants: number;
  monthlyRecurringRevenue: Money;
  trialTenants: number;
  pastDueTenants: number;
}

/** Item de GET /platform/plans */
export interface PlanSummary {
  key: PlanKey;
  name: string;
  priceMonthly: Money;
  modules: ModuleKey[];
  maxUsers: number;
  maxStores: number;
}

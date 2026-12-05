import type { Id, IsoDate, IsoDateTime, Money, PageQuery } from './common';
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
  /** Quantos tenants estão neste plano. */
  tenantsCount: number;
}

export type InvoiceStatus = 'paid' | 'open' | 'overdue';

/** Item de GET /platform/invoices */
export interface Invoice {
  id: Id;
  tenantId: Id;
  companyName: string;
  /** Competência, 'YYYY-MM'. */
  reference: string;
  amount: Money;
  dueDate: IsoDate;
  status: InvoiceStatus;
}

export interface InvoiceListQuery extends PageQuery {
  status?: InvoiceStatus;
}

/** GET/PUT /platform/default-branding — padrão aplicado a tenants novos. */
export interface DefaultBranding {
  primaryColor: string;
  loginTitle: string;
  loginSubtitle: string;
  loginHighlights: string[];
}

/** Item de GET /platform/audit-logs */
export interface AuditLog {
  id: Id;
  at: IsoDateTime;
  actor: string;
  /** Ex.: 'tenant.created', 'user.login', 'plan.changed' */
  action: string;
  target: string;
  ip: string;
}

export type TicketStatus = 'open' | 'in_progress' | 'resolved';
export type TicketPriority = 'low' | 'normal' | 'high';

/** Item de GET /platform/tickets */
export interface SupportTicket {
  id: Id;
  subject: string;
  companyName: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: IsoDateTime;
}

export interface TicketListQuery extends PageQuery {
  status?: TicketStatus;
}

/** PATCH /platform/tickets/:id */
export interface TicketUpdateRequest {
  status: TicketStatus;
}

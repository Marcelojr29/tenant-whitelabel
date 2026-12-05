import { Injectable, inject } from '@angular/core';
import type {
  AuditLog,
  DefaultBranding,
  Id,
  Invoice,
  InvoiceListQuery,
  Page,
  SupportTicket,
  TicketListQuery,
  TicketUpdateRequest,
  PlanSummary,
  PlatformStats,
  TenantCreateRequest,
  TenantListQuery,
  TenantSummary,
  TenantUpdateRequest,
} from '@core/models';
import { ApiClient } from './api-client';

/** Endpoints exclusivos do administrador da plataforma (role platform_admin). */
@Injectable({ providedIn: 'root' })
export class PlatformApi {
  private readonly api = inject(ApiClient);

  /** GET /platform/tenants */
  tenants(query: TenantListQuery = {}) {
    return this.api.get<Page<TenantSummary>>('/platform/tenants', query);
  }

  /** POST /platform/tenants */
  createTenant(body: TenantCreateRequest) {
    return this.api.post<TenantSummary>('/platform/tenants', body);
  }

  /** PATCH /platform/tenants/:id */
  updateTenant(id: Id, body: TenantUpdateRequest) {
    return this.api.patch<TenantSummary>(`/platform/tenants/${id}`, body);
  }

  /** GET /platform/stats */
  stats() {
    return this.api.get<PlatformStats>('/platform/stats');
  }

  /** GET /platform/plans */
  plans() {
    return this.api.get<PlanSummary[]>('/platform/plans');
  }

  /** GET /platform/invoices */
  invoices(query: InvoiceListQuery = {}) {
    return this.api.get<Page<Invoice>>('/platform/invoices', query);
  }

  /** GET /platform/default-branding */
  defaultBranding() {
    return this.api.get<DefaultBranding>('/platform/default-branding');
  }

  /** PUT /platform/default-branding */
  updateDefaultBranding(body: DefaultBranding) {
    return this.api.put<DefaultBranding>('/platform/default-branding', body);
  }

  /** GET /platform/audit-logs */
  auditLogs(query: { q?: string; page?: number; pageSize?: number } = {}) {
    return this.api.get<Page<AuditLog>>('/platform/audit-logs', query);
  }

  /** GET /platform/tickets */
  tickets(query: TicketListQuery = {}) {
    return this.api.get<Page<SupportTicket>>('/platform/tickets', query);
  }

  /** PATCH /platform/tickets/:id */
  updateTicket(id: Id, body: TicketUpdateRequest) {
    return this.api.patch<SupportTicket>(`/platform/tickets/${id}`, body);
  }
}

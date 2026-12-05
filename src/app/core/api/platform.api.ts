import { Injectable, inject } from '@angular/core';
import type {
  Id,
  Page,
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
}

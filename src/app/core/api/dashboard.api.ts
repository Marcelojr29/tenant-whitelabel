import { Injectable, inject } from '@angular/core';
import type { DashboardSummary, Id } from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly api = inject(ApiClient);

  /** GET /dashboard/summary?storeId= */
  summary(storeId?: Id) {
    return this.api.get<DashboardSummary>('/dashboard/summary', { storeId });
  }
}

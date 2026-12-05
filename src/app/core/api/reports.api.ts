import { Injectable, inject } from '@angular/core';
import type { AbcRow, ReportQuery, SellerPerformance, StoreSales } from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly api = inject(ApiClient);

  /** GET /reports/abc */
  abc(query: ReportQuery) {
    return this.api.get<AbcRow[]>('/reports/abc', query);
  }

  /** GET /reports/sales-by-store */
  salesByStore(query: ReportQuery) {
    return this.api.get<StoreSales[]>('/reports/sales-by-store', query);
  }

  /** GET /reports/sellers */
  sellers(query: ReportQuery) {
    return this.api.get<SellerPerformance[]>('/reports/sellers', query);
  }
}

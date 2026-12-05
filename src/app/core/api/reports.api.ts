import { Injectable, inject } from '@angular/core';
import type {
  AbcRow,
  MarginRow,
  ReportQuery,
  SalesByPeriodPoint,
  SellerPerformance,
  StockTurnoverRow,
  StoreSales,
} from '@core/models';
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

  /** GET /reports/sales-by-period */
  salesByPeriod(query: ReportQuery) {
    return this.api.get<SalesByPeriodPoint[]>('/reports/sales-by-period', query);
  }

  /** GET /reports/margin */
  margin(query: ReportQuery) {
    return this.api.get<MarginRow[]>('/reports/margin', query);
  }

  /** GET /reports/stock-turnover */
  stockTurnover(query: ReportQuery) {
    return this.api.get<StockTurnoverRow[]>('/reports/stock-turnover', query);
  }
}

import { Injectable, inject } from '@angular/core';
import type {
  CancelSaleRequest,
  Id,
  Page,
  RefundRequest,
  Sale,
  SaleListItem,
  SaleListQuery,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class SalesApi {
  private readonly api = inject(ApiClient);

  /** GET /sales */
  list(query: SaleListQuery = {}) {
    return this.api.get<Page<SaleListItem>>('/sales', query);
  }

  /** GET /sales/:id */
  get(id: Id) {
    return this.api.get<Sale>(`/sales/${id}`);
  }

  /** POST /sales/:id/cancel */
  cancel(id: Id, body: CancelSaleRequest) {
    return this.api.post<Sale>(`/sales/${id}/cancel`, body);
  }

  /** POST /sales/:id/refund */
  refund(id: Id, body: RefundRequest) {
    return this.api.post<Sale>(`/sales/${id}/refund`, body);
  }
}

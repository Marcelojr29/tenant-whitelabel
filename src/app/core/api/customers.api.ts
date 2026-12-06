import { Injectable, inject } from '@angular/core';
import type {
  Customer,
  CustomerInput,
  CustomerListItem,
  CustomerListQuery,
  CustomerPurchase,
  Id,
  Page,
  SendCouponRequest,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly api = inject(ApiClient);

  /** GET /customers */
  list(query: CustomerListQuery = {}) {
    return this.api.get<Page<CustomerListItem>>('/customers', query);
  }

  /** GET /customers/:id */
  get(id: Id) {
    return this.api.get<Customer>(`/customers/${id}`);
  }

  /** POST /customers */
  create(body: CustomerInput) {
    return this.api.post<Customer>('/customers', body);
  }

  /** PUT /customers/:id */
  update(id: Id, body: CustomerInput) {
    return this.api.put<Customer>(`/customers/${id}`, body);
  }

  /** GET /customers/:id/sales?limit= — últimas compras. */
  purchases(id: Id, limit = 5) {
    return this.api.get<CustomerPurchase[]>(`/customers/${id}/sales`, { limit });
  }

  /** POST /customers/:id/coupons */
  sendCoupon(id: Id, body: SendCouponRequest) {
    return this.api.post<void>(`/customers/${id}/coupons`, body);
  }
}

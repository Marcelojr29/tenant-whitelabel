import { Injectable, inject } from '@angular/core';
import type {
  Id,
  Page,
  Product,
  ProductInput,
  ProductListItem,
  ProductListQuery,
  ProductStatusCounts,
  ProductStatusRequest,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private readonly api = inject(ApiClient);

  /** GET /products */
  list(query: ProductListQuery = {}) {
    return this.api.get<Page<ProductListItem>>('/products', query);
  }

  /** GET /products/counts */
  counts() {
    return this.api.get<ProductStatusCounts>('/products/counts');
  }

  /** GET /products/:id */
  get(id: Id) {
    return this.api.get<Product>(`/products/${id}`);
  }

  /** POST /products */
  create(body: ProductInput) {
    return this.api.post<Product>('/products', body);
  }

  /** PUT /products/:id */
  update(id: Id, body: ProductInput) {
    return this.api.put<Product>(`/products/${id}`, body);
  }

  /** PATCH /products/:id/status */
  setStatus(id: Id, body: ProductStatusRequest) {
    return this.api.patch<Product>(`/products/${id}/status`, body);
  }

  /** DELETE /products/:id */
  remove(id: Id) {
    return this.api.delete(`/products/${id}`);
  }
}

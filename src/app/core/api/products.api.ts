import { Injectable, inject } from '@angular/core';
import type {
  Id,
  Page,
  Product,
  ProductImageUploadResponse,
  ProductImportResult,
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

  /** POST /products/images (multipart, campo 'file') */
  uploadImage(file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.api.upload<ProductImageUploadResponse>('/products/images', form);
  }

  /** POST /products/import (multipart, campo 'file', CSV) */
  importSheet(file: File) {
    const form = new FormData();
    form.append('file', file);
    return this.api.upload<ProductImportResult>('/products/import', form);
  }
}

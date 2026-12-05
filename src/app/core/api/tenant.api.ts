import { Injectable, inject } from '@angular/core';
import type { Brand, Category, Store, Supplier, TenantConfig } from '@core/models';
import { ApiClient } from './api-client';

/** Configuração do tenant e cadastros de referência (lojas, fornecedores, categorias, marcas). */
@Injectable({ providedIn: 'root' })
export class TenantApi {
  private readonly api = inject(ApiClient);

  /** GET /tenant/config?host= — público, primeira chamada do app. */
  getConfig(host: string) {
    return this.api.get<TenantConfig>('/tenant/config', { host });
  }

  /** GET /stores */
  stores() {
    return this.api.get<Store[]>('/stores');
  }

  /** GET /suppliers */
  suppliers() {
    return this.api.get<Supplier[]>('/suppliers');
  }

  /** GET /categories */
  categories() {
    return this.api.get<Category[]>('/categories');
  }

  /** GET /brands */
  brands() {
    return this.api.get<Brand[]>('/brands');
  }
}

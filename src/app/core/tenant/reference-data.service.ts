import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TenantApi } from '@core/api/tenant.api';
import type { Brand, Category, Store, Supplier } from '@core/models';

/**
 * Dados de referência do tenant (lojas, categorias, marcas, fornecedores) para selects.
 * Cada lista só é buscada na primeira vez em que alguma tela a lê.
 */
@Injectable({ providedIn: 'root' })
export class ReferenceData {
  private readonly api = inject(TenantApi);

  readonly stores = toSignal(this.api.stores(), { initialValue: [] as Store[] });
  readonly categories = toSignal(this.api.categories(), { initialValue: [] as Category[] });
  readonly brands = toSignal(this.api.brands(), { initialValue: [] as Brand[] });
  readonly suppliers = toSignal(this.api.suppliers(), { initialValue: [] as Supplier[] });
}

import { Injectable, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { TenantApi } from '@core/api/tenant.api';
import type { Brand, Category, Store, Supplier } from '@core/models';

/**
 * Dados de referência do tenant (lojas, categorias, marcas, fornecedores) para selects.
 * Cada lista só é buscada na primeira vez em que alguma tela a lê.
 */
@Injectable({ providedIn: 'root' })
export class ReferenceData {
  private readonly api = inject(TenantApi);

  private readonly storesResource = rxResource({
    stream: () => this.api.stores(),
    defaultValue: [] as Store[],
  });
  readonly stores = this.storesResource.value;
  readonly categories = toSignal(this.api.categories(), { initialValue: [] as Category[] });
  readonly brands = toSignal(this.api.brands(), { initialValue: [] as Brand[] });
  readonly suppliers = toSignal(this.api.suppliers(), { initialValue: [] as Supplier[] });

  /** Recarrega as lojas (após criar/editar uma filial em Configurações). */
  reload() {
    this.storesResource.reload();
  }
}

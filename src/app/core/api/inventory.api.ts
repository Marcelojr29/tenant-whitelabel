import { Injectable, inject } from '@angular/core';
import type {
  Page,
  StockAdjustmentRequest,
  StockEntryRequest,
  StockMovement,
  StockMovementQuery,
  StockPosition,
  StockPositionQuery,
  StockSummary,
  StockTransferRequest,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly api = inject(ApiClient);

  /** GET /inventory/positions */
  positions(query: StockPositionQuery = {}) {
    return this.api.get<Page<StockPosition>>('/inventory/positions', query);
  }

  /** GET /inventory/summary */
  summary() {
    return this.api.get<StockSummary>('/inventory/summary');
  }

  /** GET /inventory/movements */
  movements(query: StockMovementQuery = {}) {
    return this.api.get<Page<StockMovement>>('/inventory/movements', query);
  }

  /** POST /inventory/entries */
  createEntry(body: StockEntryRequest) {
    return this.api.post<void>('/inventory/entries', body);
  }

  /** POST /inventory/transfers */
  createTransfer(body: StockTransferRequest) {
    return this.api.post<void>('/inventory/transfers', body);
  }

  /** POST /inventory/adjustments */
  createAdjustment(body: StockAdjustmentRequest) {
    return this.api.post<void>('/inventory/adjustments', body);
  }
}

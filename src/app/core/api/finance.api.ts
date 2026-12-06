import { Injectable, inject } from '@angular/core';
import type {
  CashflowPoint,
  CommissionRow,
  DateRangeQuery,
  FinanceEntryQuery,
  FinanceSummary,
  FinancialEntry,
  FinancialEntryInput,
  Id,
  Page,
  SettleEntryRequest,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class FinanceApi {
  private readonly api = inject(ApiClient);

  /** GET /finance/entries */
  entries(query: FinanceEntryQuery = {}) {
    return this.api.get<Page<FinancialEntry>>('/finance/entries', query);
  }

  /** POST /finance/entries */
  createEntry(body: FinancialEntryInput) {
    return this.api.post<FinancialEntry>('/finance/entries', body);
  }

  /** PATCH /finance/entries/:id/settle */
  settle(id: Id, body: SettleEntryRequest) {
    return this.api.patch<FinancialEntry>(`/finance/entries/${id}/settle`, body);
  }

  /** GET /finance/summary */
  summary() {
    return this.api.get<FinanceSummary>('/finance/summary');
  }

  /** GET /finance/cashflow?weeks= */
  cashflow(weeks = 4) {
    return this.api.get<CashflowPoint[]>('/finance/cashflow', { weeks });
  }

  /** GET /finance/commissions?from=&to= */
  commissions(query: DateRangeQuery = {}) {
    return this.api.get<CommissionRow[]>('/finance/commissions', query);
  }
}

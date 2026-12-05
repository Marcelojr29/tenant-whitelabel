import type { Id, IsoDate, IsoDateTime, Money, PageQuery } from './common';
import type { PaymentMethod } from './sales';

export type EntryType = 'payable' | 'receivable';
export type EntryStatus = 'pending' | 'paid' | 'overdue';

/** Lançamento financeiro (conta a pagar ou a receber). */
export interface FinancialEntry {
  id: Id;
  type: EntryType;
  description: string;
  category: string;
  counterparty: string | null;
  dueDate: IsoDate;
  amount: Money;
  status: EntryStatus;
  paidAt: IsoDateTime | null;
  storeId: Id | null;
}

/** Corpo de POST /finance/entries */
export interface FinancialEntryInput {
  type: EntryType;
  description: string;
  category: string;
  counterparty: string | null;
  dueDate: IsoDate;
  amount: Money;
  storeId: Id | null;
  /** 'monthly' gera os próximos 12 lançamentos. */
  recurrence: 'none' | 'monthly';
}

/** PATCH /finance/entries/:id/settle — dar baixa. */
export interface SettleEntryRequest {
  paidAt: IsoDate;
  paymentMethod: PaymentMethod;
  amountPaid: Money;
}

export interface FinanceEntryQuery extends PageQuery {
  type?: EntryType;
  status?: EntryStatus;
  from?: IsoDate;
  to?: IsoDate;
  storeId?: Id;
}

/** GET /finance/summary */
export interface FinanceSummary {
  receivable30d: Money;
  payable30d: Money;
  projectedBalance: Money;
}

/** Item de GET /finance/cashflow?weeks=4 */
export interface CashflowPoint {
  /** Rótulo do período, ex.: 'Sem 1' */
  label: string;
  inflow: Money;
  outflow: Money;
}

/** Item de GET /finance/commissions?from=&to= */
export interface CommissionRow {
  sellerId: Id;
  sellerName: string;
  salesCount: number;
  revenue: Money;
  /** Percentual de comissão aplicado, em %. */
  ratePct: number;
  commission: Money;
}

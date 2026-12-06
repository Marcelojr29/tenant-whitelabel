import type { Id, IsoDate, IsoDateTime, Money, PageQuery } from './common';

export type PaymentMethod =
  'cash' | 'pix' | 'credit_card' | 'debit_card' | 'boleto' | 'store_credit';

export type SaleStatus = 'paid' | 'pending' | 'canceled' | 'refunded';

export interface SaleItem {
  variantId: Id;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: Money;
  /** Desconto do item em reais. */
  discount: Money;
  total: Money;
}

export interface SalePayment {
  method: PaymentMethod;
  amount: Money;
  /** Parcelas (cartão de crédito); null nos demais. */
  installments: number | null;
}

export interface FiscalDocument {
  type: 'NFCE' | 'NFE';
  number: string;
  accessKey: string;
  /** Link do DANFE/cupom. */
  url: string;
}

/** Item de GET /sales */
export interface SaleListItem {
  id: Id;
  /** Número amigável, ex.: '#10482' */
  number: string;
  createdAt: IsoDateTime;
  customerName: string | null;
  storeName: string;
  paymentMethod: PaymentMethod;
  total: Money;
  status: SaleStatus;
}

/** Detalhe: GET /sales/:id */
export interface Sale {
  id: Id;
  number: string;
  createdAt: IsoDateTime;
  storeId: Id;
  storeName: string;
  registerName: string;
  customer: { id: Id; name: string; document: string | null } | null;
  sellerId: Id;
  sellerName: string;
  items: SaleItem[];
  subtotal: Money;
  discount: Money;
  total: Money;
  payments: SalePayment[];
  status: SaleStatus;
  fiscalDocument: FiscalDocument | null;
}

export interface SaleListQuery extends PageQuery {
  from?: IsoDate;
  to?: IsoDate;
  status?: SaleStatus;
  paymentMethod?: PaymentMethod;
  storeId?: Id;
}

/** POST /sales/:id/cancel */
export interface CancelSaleRequest {
  reason: string;
}

/** POST /sales/:id/refund — troca/devolução parcial ou total. */
export interface RefundRequest {
  items: { variantId: Id; quantity: number }[];
  reason: string;
  refundMethod: PaymentMethod;
}

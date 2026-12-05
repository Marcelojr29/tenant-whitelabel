import type { Address, Id, IsoDate, IsoDateTime, Money, PageQuery } from './common';

export type CustomerSegment = 'new' | 'loyal' | 'vip' | 'inactive';

/** Item de GET /customers */
export interface CustomerListItem {
  id: Id;
  name: string;
  email: string | null;
  phone: string | null;
  lastPurchaseAt: IsoDateTime | null;
  totalSpent: Money;
  segment: CustomerSegment;
}

/** Detalhe: GET /customers/:id */
export interface Customer {
  id: Id;
  name: string;
  email: string | null;
  phone: string | null;
  /** CPF ou CNPJ (somente números). */
  document: string | null;
  birthDate: IsoDate | null;
  address: Address | null;
  segment: CustomerSegment;
  totalSpent: Money;
  purchaseCount: number;
  averageTicket: Money;
  lastPurchaseAt: IsoDateTime | null;
  cashbackBalance: Money;
  loyaltyPoints: number;
  createdAt: IsoDateTime;
}

/** Corpo de POST /customers e PUT /customers/:id */
export interface CustomerInput {
  name: string;
  email: string | null;
  phone: string | null;
  document: string | null;
  birthDate: IsoDate | null;
  address: Address | null;
}

export interface CustomerListQuery extends PageQuery {
  segment?: CustomerSegment;
}

/** Item de GET /customers/:id/sales */
export interface CustomerPurchase {
  saleId: Id;
  number: string;
  createdAt: IsoDateTime;
  total: Money;
}

/** POST /customers/:id/coupons — envio de cupom de desconto. */
export interface SendCouponRequest {
  /** Valor ou percentual conforme `kind`. */
  kind: 'amount' | 'percent';
  value: number;
  validUntil: IsoDate;
  channel: 'email' | 'whatsapp' | 'sms';
}

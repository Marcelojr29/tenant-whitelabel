import type { Id, IsoDateTime, Money } from './common';
import type { Sale, SalePayment } from './sales';

/** Resultado de GET /pos/products/search?q=&storeId= (nome, SKU ou código de barras). */
export interface PosProduct {
  variantId: Id;
  productId: Id;
  name: string;
  variantLabel: string | null;
  sku: string;
  barcode: string | null;
  unitPrice: Money;
  /** Estoque disponível na loja informada. */
  stock: number;
}

/** Terminal de caixa físico de uma loja. GET /pos/registers?storeId= */
export interface CashRegister {
  id: Id;
  name: string;
  storeId: Id;
}

/** Sessão (turno) de caixa. */
export interface CashRegisterSession {
  id: Id;
  registerId: Id;
  registerName: string;
  storeId: Id;
  operatorId: Id;
  operatorName: string;
  openedAt: IsoDateTime;
  openingAmount: Money;
  status: 'open' | 'closed';
  /** Valor esperado em caixa (abertura + dinheiro + suprimentos - sangrias). */
  expectedAmount: Money;
}

/** POST /pos/register/open */
export interface OpenRegisterRequest {
  registerId: Id;
  storeId: Id;
  openingAmount: Money;
}

/** POST /pos/register/movements */
export interface CashMovementRequest {
  sessionId: Id;
  type: 'withdrawal' | 'supply';
  amount: Money;
  reason: string;
}

/** POST /pos/register/close */
export interface CloseRegisterRequest {
  sessionId: Id;
  countedAmount: Money;
  note: string | null;
}

/** POST /pos/checkout — finaliza a venda e baixa o estoque. */
export interface CheckoutRequest {
  sessionId: Id;
  storeId: Id;
  customerId: Id | null;
  /** CPF/CNPJ na nota (quando não há cliente cadastrado). */
  cpfOnReceipt: string | null;
  items: { variantId: Id; quantity: number; unitPrice: Money; discount: Money }[];
  /** Desconto sobre o total da venda, em reais. */
  discount: Money;
  /** A soma dos pagamentos deve ser igual ao total. */
  payments: SalePayment[];
  emitFiscalDocument: boolean;
}

export interface CheckoutResponse {
  sale: Sale;
}

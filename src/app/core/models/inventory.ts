import type { Id, IsoDateTime, Money, PageQuery } from './common';

export type StockStatus = 'normal' | 'low' | 'out';

export interface StockByStore {
  storeId: Id;
  quantity: number;
}

/** Item de GET /inventory/positions (uma linha por variação). */
export interface StockPosition {
  variantId: Id;
  productId: Id;
  productName: string;
  /** Ex.: 'M · Preta'; null quando o produto não tem variações. */
  variantLabel: string | null;
  sku: string;
  byStore: StockByStore[];
  total: number;
  minStock: number;
  status: StockStatus;
}

export interface StockPositionQuery extends PageQuery {
  storeId?: Id;
  status?: StockStatus;
}

/** GET /inventory/summary */
export interface StockSummary {
  totalUnits: number;
  totalCostValue: Money;
  belowMinimum: number;
}

export type StockMovementType =
  'entry' | 'transfer_in' | 'transfer_out' | 'sale' | 'adjustment' | 'return';

/** Item de GET /inventory/movements. `quantity` é assinada (+ entrada, - saída). */
export interface StockMovement {
  id: Id;
  type: StockMovementType;
  description: string;
  reference: string | null;
  quantity: number;
  storeId: Id;
  storeName: string;
  createdAt: IsoDateTime;
}

export interface StockMovementQuery extends PageQuery {
  storeId?: Id;
  type?: StockMovementType;
}

/** POST /inventory/entries — entrada de mercadoria. */
export interface StockEntryRequest {
  storeId: Id;
  supplierId: Id | null;
  invoiceNumber: string | null;
  items: { variantId: Id; quantity: number; unitCost: Money }[];
}

/** POST /inventory/transfers — transferência entre lojas. */
export interface StockTransferRequest {
  fromStoreId: Id;
  toStoreId: Id;
  note: string | null;
  items: { variantId: Id; quantity: number }[];
}

export type AdjustmentReason = 'inventory_count' | 'loss' | 'damage' | 'other';

/** POST /inventory/adjustments — inventário/ajuste (informa a quantidade contada). */
export interface StockAdjustmentRequest {
  storeId: Id;
  reason: AdjustmentReason;
  note: string | null;
  items: { variantId: Id; countedQuantity: number }[];
}

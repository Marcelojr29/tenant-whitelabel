import type { Id, IsoDate, Money } from './common';

export type AbcClass = 'A' | 'B' | 'C';

/** Query comum aos relatórios. */
export interface ReportQuery {
  from: IsoDate;
  to: IsoDate;
  storeId?: Id;
}

/** GET /reports/abc */
export interface AbcRow {
  productId: Id;
  productName: string;
  revenue: Money;
  /** Participação no faturamento total, em %. */
  sharePct: number;
  /** Percentual acumulado, em %. A ≤ 80, B ≤ 95, C acima. */
  cumulativePct: number;
  abcClass: AbcClass;
}

/** GET /reports/sales-by-store */
export interface StoreSales {
  storeId: Id;
  storeName: string;
  revenue: Money;
  salesCount: number;
}

/** GET /reports/sellers */
export interface SellerPerformance {
  sellerId: Id;
  sellerName: string;
  salesCount: number;
  revenue: Money;
}

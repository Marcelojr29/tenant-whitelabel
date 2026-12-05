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

/** Item de GET /reports/sales-by-period (um ponto por dia). */
export interface SalesByPeriodPoint {
  date: IsoDate;
  revenue: Money;
  salesCount: number;
  averageTicket: Money;
}

/** Item de GET /reports/margin */
export interface MarginRow {
  productId: Id;
  productName: string;
  quantity: number;
  revenue: Money;
  cost: Money;
  margin: Money;
  /** Margem sobre a receita, em %. */
  marginPct: number;
}

/** Item de GET /reports/stock-turnover */
export interface StockTurnoverRow {
  productId: Id;
  productName: string;
  soldUnits: number;
  averageStock: number;
  /** Giro no período: unidades vendidas ÷ estoque médio. */
  turnover: number;
  /** Cobertura: dias de estoque restantes no ritmo atual (null se não houve venda). */
  coverageDays: number | null;
}

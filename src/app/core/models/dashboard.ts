import type { Id, IsoDate, Money } from './common';
import type { SaleListItem } from './sales';

export interface DashboardMetric {
  value: number;
  /** Variação percentual vs. o período anterior; null quando não há base de comparação. */
  deltaPct: number | null;
}

/** GET /dashboard/summary?storeId= */
export interface DashboardSummary {
  salesToday: DashboardMetric;
  ordersToday: DashboardMetric;
  averageTicket: DashboardMetric;
  lowStockCount: number;
  salesLast7Days: { date: IsoDate; total: Money }[];
  topProducts: { productId: Id; name: string; quantity: number }[];
  recentSales: SaleListItem[];
  lowStock: { variantId: Id; name: string; sku: string; quantity: number; minStock: number }[];
}

/** GET /search?q= — busca global do cabeçalho (até 5 itens por grupo). */
export interface SearchResults {
  products: { id: Id; name: string; sku: string }[];
  sales: { id: Id; number: string; customerName: string | null }[];
  customers: { id: Id; name: string }[];
}

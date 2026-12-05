import type { Id } from './common';

/** Módulos que podem ser ligados/desligados por tenant (plano + configuração). */
export type ModuleKey =
  | 'catalog'
  | 'inventory'
  | 'pos'
  | 'sales'
  | 'customers'
  | 'finance'
  | 'reports'
  | 'loyalty'
  | 'fiscal'
  | 'ecommerce';

export type PlanKey = 'start' | 'pro' | 'business';

export interface TenantBranding {
  displayName: string;
  /** URL absoluta ou relativa do logo; null usa as iniciais do nome. */
  logoUrl: string | null;
  /** Cor primária em hex (#RRGGBB). Aplicada como --color-primary. */
  primaryColor: string;
  /** Título grande do painel de marca na tela de login. */
  loginTitle: string;
  loginSubtitle: string;
  /** Até 3 destaques exibidos com check no login. */
  loginHighlights: string[];
}

/**
 * Resposta de GET /tenant/config?host=<hostname>.
 * É a primeira chamada do app e não exige autenticação.
 */
export interface TenantConfig {
  id: Id;
  slug: string;
  domain: string;
  plan: PlanKey;
  branding: TenantBranding;
  modules: ModuleKey[];
  currency: 'BRL';
  locale: 'pt-BR';
}

/** Loja (filial) do tenant. */
export interface Store {
  id: Id;
  name: string;
  code: string;
  active: boolean;
}

/** Fornecedor, usado em entradas de estoque e contas a pagar. */
export interface Supplier {
  id: Id;
  name: string;
  document: string | null;
}

import type { ModuleKey, PlanKey, UserRole } from '@core/models';

export const MODULE_LABEL: Record<ModuleKey, { label: string; description: string }> = {
  catalog: {
    label: 'Catálogo de produtos',
    description: 'Cadastro de produtos, categorias e variações.',
  },
  inventory: {
    label: 'Estoque',
    description: 'Posição por loja, entradas, transferências e ajustes.',
  },
  pos: {
    label: 'Frente de caixa (PDV)',
    description: 'Vendas no balcão, abertura e fechamento de caixa.',
  },
  sales: { label: 'Vendas', description: 'Histórico, cancelamentos e devoluções.' },
  customers: { label: 'Clientes', description: 'Cadastro, segmentação e cupons.' },
  finance: { label: 'Financeiro', description: 'Contas a pagar/receber e fluxo de caixa.' },
  reports: { label: 'Relatórios', description: 'Curva ABC, vendas por loja e vendedores.' },
  loyalty: { label: 'Fidelidade', description: 'Pontos e cashback.' },
  fiscal: { label: 'Fiscal', description: 'Emissão de NFC-e / NF-e.' },
  ecommerce: { label: 'E-commerce', description: 'Integração com loja virtual.' },
};

export const ROLE_LABEL: Record<UserRole, string> = {
  owner: 'Proprietário',
  manager: 'Gerente',
  cashier: 'Operador de caixa',
  stock: 'Estoquista',
  finance: 'Financeiro',
  platform_admin: 'Administrador da plataforma',
};

export const PLAN_LABEL: Record<PlanKey, string> = {
  start: 'Start',
  pro: 'Pro',
  business: 'Business',
};

/** Nomes curtos dos módulos, para listas compactas (ex.: tabela de tenants). */
export const MODULE_SHORT: Record<ModuleKey, string> = {
  catalog: 'Catálogo',
  inventory: 'Estoque',
  pos: 'PDV',
  sales: 'Vendas',
  customers: 'Clientes',
  finance: 'Financeiro',
  reports: 'Relatórios',
  loyalty: 'Fidelidade',
  fiscal: 'Fiscal',
  ecommerce: 'E-commerce',
};

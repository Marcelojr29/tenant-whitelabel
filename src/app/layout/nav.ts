import type { ModuleKey, Permission } from '@core/models';
import type { IconName } from '@shared/ui/icon';

export interface NavItem {
  label: string;
  path: string;
  icon: IconName;
  /** Módulo do tenant exigido (omitido = sempre disponível). */
  module?: ModuleKey;
  permission?: Permission;
}

/** Itens do menu lateral, na ordem exibida. Filtrados por módulo ativo e permissão do usuário. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: 'dashboard', permission: 'dashboard:read' },
  {
    label: 'Produtos',
    path: '/produtos',
    icon: 'products',
    module: 'catalog',
    permission: 'products:read',
  },
  {
    label: 'Estoque',
    path: '/estoque',
    icon: 'inventory',
    module: 'inventory',
    permission: 'inventory:read',
  },
  { label: 'Frente de caixa', path: '/pdv', icon: 'pos', module: 'pos', permission: 'pos:read' },
  { label: 'Vendas', path: '/vendas', icon: 'sales', module: 'sales', permission: 'sales:read' },
  {
    label: 'Clientes',
    path: '/clientes',
    icon: 'customers',
    module: 'customers',
    permission: 'customers:read',
  },
  {
    label: 'Financeiro',
    path: '/financeiro',
    icon: 'finance',
    module: 'finance',
    permission: 'finance:read',
  },
  {
    label: 'Relatórios',
    path: '/relatorios',
    icon: 'reports',
    module: 'reports',
    permission: 'reports:read',
  },
  { label: 'Configurações', path: '/configuracoes', icon: 'settings', permission: 'settings:read' },
];

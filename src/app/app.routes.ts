import { Routes } from '@angular/router';
import { authGuard, guestGuard, moduleGuard, permissionGuard } from '@core/guards/guards';

/**
 * Rotas lazy por feature. Cada rota protegida combina:
 *  - authGuard: exige login;
 *  - moduleGuard: o módulo precisa estar ativo no plano do tenant;
 *  - permissionGuard: o perfil do usuário precisa da permissão.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('@layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('@features/auth/login.page').then((m) => m.LoginPage),
      },
    ],
  },
  {
    path: 'pdv',
    canActivate: [authGuard, moduleGuard('pos'), permissionGuard('pos:read')],
    loadComponent: () => import('@layout/pdv-layout').then((m) => m.PdvLayout),
    children: [
      { path: '', loadComponent: () => import('@features/pos/pos.page').then((m) => m.PosPage) },
    ],
  },
  {
    path: 'plataforma',
    canActivate: [authGuard, permissionGuard('platform:read')],
    loadComponent: () => import('@layout/platform-layout').then((m) => m.PlatformLayout),
    children: [
      {
        path: 'tenants',
        loadComponent: () => import('@features/platform/tenants.page').then((m) => m.TenantsPage),
      },
      {
        path: 'planos',
        loadComponent: () => import('@features/platform/plans.page').then((m) => m.PlansPage),
      },
      {
        path: 'faturamento',
        loadComponent: () => import('@features/platform/invoices.page').then((m) => m.InvoicesPage),
      },
      {
        path: 'marca-padrao',
        loadComponent: () =>
          import('@features/platform/default-branding.page').then((m) => m.DefaultBrandingPage),
      },
      {
        path: 'auditoria',
        loadComponent: () =>
          import('@features/platform/audit-logs.page').then((m) => m.AuditLogsPage),
      },
      {
        path: 'suporte',
        loadComponent: () => import('@features/platform/support.page').then((m) => m.SupportPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'tenants' },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('@layout/shell-layout').then((m) => m.ShellLayout),
    children: [
      {
        path: 'dashboard',
        canActivate: [permissionGuard('dashboard:read')],
        loadComponent: () =>
          import('@features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'produtos',
        canActivate: [moduleGuard('catalog'), permissionGuard('products:read')],
        loadComponent: () => import('@features/products/products.page').then((m) => m.ProductsPage),
      },
      {
        path: 'produtos/novo',
        canActivate: [moduleGuard('catalog'), permissionGuard('products:write')],
        loadComponent: () =>
          import('@features/products/product-form.page').then((m) => m.ProductFormPage),
      },
      {
        path: 'produtos/:id',
        canActivate: [moduleGuard('catalog'), permissionGuard('products:write')],
        loadComponent: () =>
          import('@features/products/product-form.page').then((m) => m.ProductFormPage),
      },
      {
        path: 'estoque',
        canActivate: [moduleGuard('inventory'), permissionGuard('inventory:read')],
        loadComponent: () =>
          import('@features/inventory/inventory.page').then((m) => m.InventoryPage),
      },
      {
        path: 'vendas',
        canActivate: [moduleGuard('sales'), permissionGuard('sales:read')],
        loadComponent: () => import('@features/sales/sales.page').then((m) => m.SalesPage),
      },
      {
        path: 'clientes',
        canActivate: [moduleGuard('customers'), permissionGuard('customers:read')],
        loadComponent: () =>
          import('@features/customers/customers.page').then((m) => m.CustomersPage),
      },
      {
        path: 'financeiro',
        canActivate: [moduleGuard('finance'), permissionGuard('finance:read')],
        loadComponent: () => import('@features/finance/finance.page').then((m) => m.FinancePage),
      },
      {
        path: 'relatorios',
        canActivate: [moduleGuard('reports'), permissionGuard('reports:read')],
        loadComponent: () => import('@features/reports/reports.page').then((m) => m.ReportsPage),
      },
      {
        path: 'configuracoes',
        canActivate: [permissionGuard('settings:read')],
        loadComponent: () => import('@features/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'acesso-negado',
        loadComponent: () => import('@features/errors/forbidden.page').then((m) => m.ForbiddenPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('@features/errors/not-found.page').then((m) => m.NotFoundPage),
  },
];

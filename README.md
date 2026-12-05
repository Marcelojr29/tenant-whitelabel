# Tenant White Label — Front-end (Angular 22)

Front-end de um sistema **white label para varejo**: o mesmo código atende vários clientes (tenants), cada um com
sua marca (nome, logo, cor), módulos e usuários. O tenant é descoberto pelo domínio acessado.

## Stack

Angular 22 (standalone, signals, zoneless, OnPush) · Signal Forms · Tailwind CSS v4 (tokens em `src/styles.css`) ·
`@angular/cdk` (diálogos) · `@lucide/angular` (ícones) · Chart.js (carregado sob demanda) · Inter (`@fontsource-variable/inter`) · Vitest.

## Começando

```bash
npm install
npm start          # ng serve em http://localhost:4200 — já com backend falso (dados fictícios)
npm run build      # build de produção
npm test           # testes (vitest)
```

Logins de demonstração (senha `123456`): `gerente@modaaurora.com.br` (proprietário), `caixa@modaaurora.com.br` (PDV),
`estoque@modaaurora.com.br`, `admin@plataforma.com` (super admin).
O segundo tenant de exemplo é `pdv.bompreco.com.br` (cor e módulos diferentes) — acesse por um host com esse nome ou altere `devTenantHost`.

## Telas

Login (70% marca / 30% formulário) · Dashboard · Produtos · Cadastro de produto · Estoque · Frente de caixa (PDV) · Vendas ·
Clientes · Financeiro (contas a pagar/receber, fluxo de caixa, comissões) · Relatórios (Curva ABC, vendas por período, margem, vendedores, lojas, giro de estoque, exportar PDF/CSV) ·
Configurações (marca com pré-visualização e módulos, empresa, filiais, usuários, formas de pagamento, impostos, integrações) ·
Super admin (tenants, planos e assinaturas, faturamento, marca padrão, logs de auditoria, suporte).

## Estrutura

```
src/app
├── core/        modelos (payloads), api/ (services HTTP), http/ (interceptors), auth/, tenant/, guards/, mock/
├── shared/      ui/ (biblioteca de componentes), format.ts, labels.ts, forms.ts
├── layout/      auth-layout, shell-layout (sidebar), pdv-layout, platform-layout
└── features/    uma pasta por tela (auth, dashboard, products, inventory, pos, sales, customers, finance, reports, settings, platform)
```

Aliases: `@core/*`, `@shared/*`, `@layout/*`, `@features/*`, `@env/*`.

## Conectando a API real

O contrato completo (endpoints, query params, payloads JSON, erros, headers) está em [`docs/API-CONTRACT.md`](docs/API-CONTRACT.md).
Em `src/environments/environment.development.ts`, `useMocks: true` liga o backend falso; troque para `false` e aponte `apiUrl`.
Em produção (`environment.ts`) os mocks ficam desligados e nem entram no bundle inicial.

## White label em resumo

- `provideAppInitializer` chama `GET /tenant/config?host=<domínio>` antes de renderizar e aplica `--color-primary` (todas as
  cores derivadas usam `color-mix`).
- Cada rota protegida combina `authGuard` + `moduleGuard` (módulo ativo no plano) + `permissionGuard` (perfil).
- O menu lateral só mostra o que o tenant contratou e o usuário pode acessar.

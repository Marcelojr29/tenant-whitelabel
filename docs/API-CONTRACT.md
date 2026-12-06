# Contrato da API

Este documento descreve o que o front-end Angular **espera** da API. A fonte de verdade dos tipos é
`src/app/core/models/*.ts`; os serviços HTTP ficam em `src/app/core/api/*.api.ts`.
Enquanto a API real não existe, um backend falso em memória (`src/app/core/mock/`) responde exatamente
estes endpoints — ele serve como exemplo executável do contrato (e é coberto por testes).

## Convenções

| Tema                 | Regra                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------- |
| Base URL             | `environment.apiUrl` (padrão `/api/v1`)                                                |
| Formato              | JSON, UTF-8 (exceto upload de logo: `multipart/form-data`)                             |
| Dinheiro             | `number` em reais, com até 2 casas (`179.8`). Nunca string.                            |
| Datas                | `IsoDate` = `yyyy-MM-dd`; `IsoDateTime` = ISO 8601 em UTC (`2026-12-05T14:32:00.000Z`) |
| IDs                  | `string` opaca (o front não interpreta)                                                |
| Quantidades          | inteiros                                                                               |
| Textos opcionais     | `null` quando vazio (nunca `""`)                                                       |
| Idioma das mensagens | pt-BR (são exibidas ao usuário)                                                        |

### Cabeçalhos enviados pelo front

| Cabeçalho       | Quando                                         | Valor                  |
| --------------- | ---------------------------------------------- | ---------------------- |
| `Authorization` | toda rota, exceto as públicas                  | `Bearer <accessToken>` |
| `X-Tenant-Id`   | toda chamada depois que o tenant foi carregado | `TenantConfig.id`      |

Rotas públicas (sem Bearer): `GET /tenant/config`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/forgot-password`.

O servidor **deve** validar que o usuário do token pertence ao tenant de `X-Tenant-Id` e filtrar todos os dados por tenant.

### Paginação

Listagens aceitam `page` (a partir de 1), `pageSize` (padrão 20, máx. 100), `q` (busca livre), `sort` e `order` (`asc|desc`) e respondem:

```json
{ "items": [ ... ], "total": 248, "page": 1, "pageSize": 20 }
```

### Erros

Qualquer status ≥ 400 com o corpo:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Dados inválidos.",
  "details": { "salePrice": ["O preço de venda deve ser maior que zero."] }
}
```

`details` (opcional) mapeia nome do campo → mensagens, usado em `422`. O front mostra `message` ao usuário.

| Status | Uso                                                                                                            | `code`s que o front conhece                                       |
| ------ | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 401    | Token ausente/expirado. O front tenta `POST /auth/refresh` **uma vez**, repete a chamada e, se falhar, desloga | `UNAUTHENTICATED`, `INVALID_CREDENTIALS`                          |
| 403    | Sem permissão                                                                                                  | —                                                                 |
| 404    | Registro inexistente                                                                                           | `NOT_FOUND`, `TENANT_NOT_FOUND`                                   |
| 409    | Conflito de estado                                                                                             | `INSUFFICIENT_STOCK`, `REGISTER_ALREADY_OPEN`, `ALREADY_CANCELED` |
| 422    | Validação                                                                                                      | `VALIDATION_ERROR`, `PAYMENT_MISMATCH`, `MODULE_NOT_IN_PLAN`      |
| ≥ 500  | Erro do servidor                                                                                               | o front mostra um aviso genérico                                  |

## Endpoints

Permissões usam `<recurso>:<read|write>` (`write` implica `read`). Todas as rotas exigem token, salvo indicação.

### Tenant e autenticação

| Método e caminho                | Descrição                                                                 | Corpo → Resposta                     |
| ------------------------------- | ------------------------------------------------------------------------- | ------------------------------------ |
| `GET /tenant/config?host=` 🔓   | Configuração do tenant pelo domínio acessado (1ª chamada do app)          | → `TenantConfig`                     |
| `POST /auth/login` 🔓           | Login                                                                     | `LoginRequest` → `LoginResponse`     |
| `POST /auth/refresh` 🔓         | Renova tokens                                                             | `RefreshRequest` → `RefreshResponse` |
| `POST /auth/logout`             | Revoga o refresh token                                                    | `{ refreshToken }` → vazio           |
| `GET /auth/me`                  | Usuário atual                                                             | → `AuthUser`                         |
| `POST /auth/forgot-password` 🔓 | Envia e-mail de redefinição (responder 200 mesmo se o e-mail não existir) | `{ email }` → vazio                  |

```jsonc
// GET /tenant/config?host=loja.modaaurora.com.br
{
  "id": "tn_1", "slug": "modaaurora", "domain": "loja.modaaurora.com.br", "plan": "pro",
  "branding": {
    "displayName": "Moda Aurora", "logoUrl": null, "primaryColor": "#1D4ED8",
    "loginTitle": "Sua loja inteira em um só lugar.",
    "loginSubtitle": "Vendas, estoque, clientes e financeiro conectados.",
    "loginHighlights": ["Frente de caixa", "Controle de estoque", "Relatórios em tempo real"]
  },
  "modules": ["catalog", "inventory", "pos", "sales", "customers", "finance", "reports"],
  "currency": "BRL", "locale": "pt-BR"
}

// POST /auth/login
{ "email": "gerente@modaaurora.com.br", "password": "••••••", "rememberMe": true }
// 200
{
  "accessToken": "eyJ…", "refreshToken": "eyJ…", "expiresIn": 3600,
  "user": {
    "id": "u_1", "name": "Marina Costa", "email": "gerente@modaaurora.com.br", "role": "owner",
    "permissions": ["dashboard:read", "products:write", "pos:write"],
    "storeIds": ["st_centro", "st_shopping"], "avatarUrl": null
  }
}
```

Perfis (`role`): `owner | manager | cashier | stock | finance | platform_admin`. Após o login: `platform_admin` → `/plataforma/tenants`, `cashier` → `/pdv`, demais → `/dashboard`.
Módulos (`ModuleKey`): `catalog | inventory | pos | sales | customers | finance | reports | loyalty | fiscal | ecommerce`. Um módulo desligado esconde o menu e bloqueia a rota.

### Dados de referência

`GET /stores`, `GET /suppliers`, `GET /categories`, `GET /brands` → listas simples (`Store[]`, `Supplier[]`, `Category[]`, `Brand[]`). Usadas em selects.

### Dashboard — `dashboard:read`

`GET /dashboard/summary?storeId=` → `DashboardSummary` (vendas/pedidos/ticket do dia com `deltaPct` vs. ontem, `lowStockCount`, `salesLast7Days`, `topProducts`, `recentSales`, `lowStock`).

### Busca global — qualquer usuário autenticado

`GET /search?q=` → `SearchResults` (`products`, `customers`, `sales`, cada lista com poucos itens). Alimenta a busca do topo.

### Produtos — `products:read|write`

| Método e caminho                                       | Descrição                                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `GET /products?q=&categoryId=&status=&page=&pageSize=` | `Page<ProductListItem>`; `status`: `active                                            | inactive | out_of_stock` |
| `GET /products/counts`                                 | `{ all, active, outOfStock, inactive }` (chips de filtro)                             |
| `GET /products/:id`                                    | `Product`                                                                             |
| `POST /products`                                       | `ProductInput` → `Product`                                                            |
| `PUT /products/:id`                                    | `ProductInput` → `Product` (variações com `id` são atualizadas; sem `id` são criadas) |
| `PATCH /products/:id/status`                           | `{ "active": false }` → `Product`                                                     |
| `DELETE /products/:id`                                 | vazio                                                                                 |

```jsonc
// POST /products
{
  "name": "Camiseta Básica Algodão",
  "description": "",
  "categoryId": "cat_camisetas",
  "brandId": null,
  "unit": "UN",
  "costPrice": 24.5,
  "salePrice": 59.9,
  "minStock": 10,
  "active": true,
  "images": [],
  "fiscal": { "ncm": "6109.10.00", "cfop": "5102" },
  "variants": [
    {
      "sku": "CAM-0012-P-PRE",
      "barcode": "7891234560012",
      "attributes": { "Tamanho": "P", "Cor": "Preta" },
      "salePrice": null,
      "initialStock": 20,
    },
  ],
}
```

`initialStock` só vale na criação (entra na loja principal do tenant). Upload de imagens do produto **ainda não tem endpoint definido** (o campo `images` guarda URLs).

Além do CRUD acima:
`POST /products/images` (`multipart`, campo `file`) → `ProductImageUploadResponse` (`{ url }`) ·
`POST /products/import` (`multipart`, campo `file`: planilha `.csv`/`.xlsx`) → `ProductImportResult` (`created`, `updated`, `errors[]` com `line` e `message`).

### Estoque — `inventory:read|write`

| Método e caminho                                     | Descrição                                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `GET /inventory/positions?q=&storeId=&status=&page=` | `Page<StockPosition>` (uma linha por variação, com `byStore[]`); `status`: `normal | low         | out`         |
| `GET /inventory/summary`                             | `{ totalUnits, totalCostValue, belowMinimum }`                                     |
| `GET /inventory/movements?storeId=&type=&page=`      | `Page<StockMovement>`; `type`: `entry                                              | transfer_in | transfer_out | sale | adjustment | return` |
| `POST /inventory/entries`                            | `StockEntryRequest` — entrada (NF, fornecedor, itens com custo)                    |
| `POST /inventory/transfers`                          | `StockTransferRequest` — `409 INSUFFICIENT_STOCK` se a origem não tem saldo        |
| `POST /inventory/adjustments`                        | `StockAdjustmentRequest` — informa a **contagem**; o servidor calcula a diferença  |

### PDV (frente de caixa) — `pos:read|write`

| Método e caminho                       | Descrição                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `GET /pos/products/search?q=&storeId=` | `PosProduct[]` (máx. 20). `q` = nome, SKU ou código de barras exato; `stock` é o saldo **da loja**    |
| `GET /pos/registers?storeId=`          | `CashRegister[]`                                                                                      |
| `GET /pos/register/current?storeId=`   | `CashRegisterSession` aberta do operador, ou `null`                                                   |
| `POST /pos/register/open`              | `{ registerId, storeId, openingAmount }` → `CashRegisterSession` (`409 REGISTER_ALREADY_OPEN`)        |
| `POST /pos/register/movements`         | sangria/suprimento: `{ sessionId, type: "withdrawal"\|"supply", amount, reason }` → sessão atualizada |
| `POST /pos/register/close`             | `{ sessionId, countedAmount, note }`                                                                  |
| `POST /pos/checkout`                   | `CheckoutRequest` → `{ sale: Sale }`                                                                  |

```jsonc
// POST /pos/checkout
{
  "sessionId": "cs_1",
  "storeId": "st_centro",
  "customerId": null,
  "cpfOnReceipt": null,
  "items": [{ "variantId": "va_0020_m", "quantity": 2, "unitPrice": 89.9, "discount": 0 }],
  "discount": 0,
  "payments": [{ "method": "pix", "amount": 179.8, "installments": null }],
  "emitFiscalDocument": false,
}
```

O servidor deve recalcular preços/estoque e rejeitar com `422 PAYMENT_MISMATCH` se `Σ payments ≠ total` e `409 INSUFFICIENT_STOCK` sem saldo. O troco de dinheiro é calculado só no front (o pagamento enviado é o valor líquido).

### Vendas — `sales:read|write`

`GET /sales?q=&from=&to=&status=&paymentMethod=&storeId=&page=` → `Page<SaleListItem>` · `GET /sales/:id` → `Sale` ·
`POST /sales/:id/cancel` `{ reason }` (devolve estoque; `409 ALREADY_CANCELED`) ·
`POST /sales/:id/refund` `{ items:[{variantId,quantity}], reason, refundMethod }`.
`status`: `paid | pending | canceled | refunded`. `paymentMethod`: `cash | pix | credit_card | debit_card | boleto | store_credit`.

### Clientes — `customers:read|write`

`GET /customers?q=&segment=&page=` (`segment`: `new | loyal | vip | inactive`) · `GET /customers/:id` ·
`POST /customers` / `PUT /customers/:id` (`CustomerInput`) · `GET /customers/:id/sales?limit=5` → `CustomerPurchase[]` ·
`POST /customers/:id/coupons` (`SendCouponRequest`).

### Financeiro — `finance:read|write`

`GET /finance/entries?type=&status=&q=&from=&to=&storeId=&page=` (`type`: `payable | receivable`; `status`: `pending | paid | overdue`) ·
`POST /finance/entries` (`FinancialEntryInput`; `recurrence: "monthly"` gera 12 parcelas) ·
`PATCH /finance/entries/:id/settle` (`SettleEntryRequest`) · `GET /finance/summary` · `GET /finance/cashflow?weeks=4` → `CashflowPoint[]` ·
`GET /finance/commissions?from=&to=&storeId=` → `CommissionRow[]` (vendedor, vendas, faturamento, `ratePct`, `commission`).
`overdue` é derivado pelo servidor (`pending` com vencimento passado).

### Relatórios — `reports:read`

`GET /reports/abc` → `AbcRow[]` · `GET /reports/sales-by-store` → `StoreSales[]` · `GET /reports/sellers` → `SellerPerformance[]` ·
`GET /reports/sales-by-period` → `SalesByPeriodPoint[]` (um ponto por dia) · `GET /reports/margin` → `MarginRow[]` · `GET /reports/stock-turnover` → `StockTurnoverRow[]`.
Todos aceitam `from`, `to` (`YYYY-MM-DD`) e `storeId`. "Exportar PDF" é feito no navegador (impressão); o CSV também é gerado no front.
Todos recebem `from`, `to` (obrigatórios) e `storeId` (opcional). Classe ABC: acumulado ≤ 80% = A, ≤ 95% = B, resto = C.

### Configurações — `settings:read|write`

`GET|PUT /settings/company` (`CompanySettings`) · `GET|PUT /settings/branding` (`BrandingSettings`, valida `primaryColor` `#RRGGBB`) ·
`POST /settings/branding/logo` (`multipart`, campo `file`) → `{ url }` · `GET|PUT /settings/modules` (`PUT { enabled: ModuleKey[] }`; `422 MODULE_NOT_IN_PLAN`) ·
`GET|POST /settings/users`, `PUT /settings/users/:id` (`UserInput`; `password` só é enviada ao criar/trocar) ·
`GET|POST /settings/stores`, `PUT /settings/stores/:id` (`StoreSetting` / `StoreInput` — filiais) ·
`GET|PUT /settings/payment-methods` (`PUT { methods: PaymentMethodSetting[] }`) ·
`GET|PUT /settings/taxes` (`TaxSettings`) ·
`GET /settings/integrations` → `IntegrationSetting[]` (a chave de API volta sempre mascarada) · `PUT /settings/integrations/:key` (`IntegrationUpdate`; envie `apiKey` só ao trocá-la).

### Plataforma (super admin) — `platform:read|write`

`GET /platform/tenants?q=&status=&plan=&page=` · `POST /platform/tenants` (`TenantCreateRequest`) · `PATCH /platform/tenants/:id` (`TenantUpdateRequest`) ·
`GET /platform/stats` · `GET /platform/plans` (`PlanSummary[]`, com `tenantsCount`). `status`: `active | trial | past_due | suspended`; `plan`: `start | pro | business`.

`GET /platform/invoices?status=&page=` → `Page<Invoice>` (`status`: `paid | open | overdue`) ·
`GET|PUT /platform/default-branding` (`DefaultBranding`, aplicada a tenants novos) ·
`GET /platform/audit-logs?q=&page=` → `Page<AuditLog>` ·
`GET /platform/tickets?status=&page=` → `Page<SupportTicket>` · `PATCH /platform/tickets/:id` (`TicketUpdateRequest`; `status`: `open | in_progress | resolved`).

## Como trocar o mock pela API real

1. Em `src/environments/environment.development.ts` defina `useMocks: false` e `apiUrl` com a URL da API.
2. Em `ng serve`, `localhost` usa `devTenantHost` para resolver o tenant; ajuste para um domínio cadastrado na API (ou use `/etc/hosts`).
3. Em produção o front usa `location.hostname` direto em `GET /tenant/config?host=`.
4. Se um campo da API divergir, ajuste o tipo em `core/models` — o compilador aponta todas as telas afetadas.

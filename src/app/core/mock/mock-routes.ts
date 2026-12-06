import type {
  AbcRow,
  CommissionRow,
  DefaultBranding,
  IntegrationKey,
  IntegrationUpdate,
  MarginRow,
  PaymentMethodSetting,
  ProductImportResult,
  SalesByPeriodPoint,
  SearchResults,
  StockTurnoverRow,
  StoreInput,
  StoreSetting,
  TaxSettings,
  TicketUpdateRequest,
  AuthUser,
  BrandingSettings,
  CancelSaleRequest,
  CashMovementRequest,
  CashRegisterSession,
  CheckoutRequest,
  CloseRegisterRequest,
  CompanySettings,
  Customer,
  CustomerInput,
  CustomerListItem,
  DashboardSummary,
  FinancialEntry,
  FinancialEntryInput,
  LoginRequest,
  LoginResponse,
  ModuleKey,
  ModuleSetting,
  OpenRegisterRequest,
  Page,
  PosProduct,
  Product,
  ProductInput,
  ProductListItem,
  ProductStatus,
  RefreshRequest,
  RefreshResponse,
  RefundRequest,
  Sale,
  SaleListItem,
  SellerPerformance,
  SettleEntryRequest,
  StockAdjustmentRequest,
  StockEntryRequest,
  StockMovement,
  StockPosition,
  StockStatus,
  StockTransferRequest,
  StoreSales,
  TenantCreateRequest,
  TenantSummary,
  TenantUpdateRequest,
  UpdateModulesRequest,
  UserAccount,
  UserInput,
} from '@core/models';
import * as db from './mock-db';
import { MockError, MockQuery, MockRequest, MockRouter, validationError } from './mock-router';

/* ------------------------------ Helpers ------------------------------ */

const round2 = (n: number) => Math.round(n * 100) / 100;

function paginate<T>(items: T[], query: MockQuery): Page<T> {
  const pageSize = Math.min(query.num('pageSize') ?? 20, 100);
  const page = Math.max(query.num('page') ?? 1, 1);
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

function matches(text: string | null | undefined, q: string | undefined): boolean {
  if (!q) return true;
  return (text ?? '').toLowerCase().includes(q.toLowerCase());
}

function body<T>(req: MockRequest): T {
  return req.body as T;
}

function toAuthUser(user: db.MockUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: user.permissions,
    storeIds: user.storeIds,
    avatarUrl: null,
  };
}

function issueTokens(userId: string): RefreshResponse {
  const stamp = Date.now();
  return {
    accessToken: `mock-access.${userId}.${stamp}`,
    refreshToken: `mock-refresh.${userId}.${stamp}`,
    expiresIn: 3600,
  };
}

function userFromToken(token: string | null, kind: 'access' | 'refresh'): db.MockUser {
  const m = new RegExp(`^mock-${kind}\\.([^.]+)\\.`).exec(token ?? '');
  const user = m ? db.users.find((u) => u.id === m[1]) : undefined;
  if (!user) throw new MockError(401, 'UNAUTHENTICATED', 'Sessão expirada. Entre novamente.');
  return user;
}

const currentUser = (req: MockRequest) => userFromToken(req.token, 'access');

function notFound(what: string): never {
  throw new MockError(404, 'NOT_FOUND', `${what} não encontrado.`);
}

function productStatus(product: Product): ProductStatus {
  if (!product.active) return 'inactive';
  return db.productStock(product) === 0 ? 'out_of_stock' : 'active';
}

function toListItem(product: Product): ProductListItem {
  const category = db.CATEGORIES.find((c) => c.id === product.categoryId);
  return {
    id: product.id,
    name: product.name,
    sku: product.variants[0]?.sku ?? '—',
    categoryName: category?.name ?? '—',
    salePrice: product.salePrice,
    stock: db.productStock(product),
    minStock: product.minStock,
    status: productStatus(product),
    thumbnailUrl: product.images[0] ?? null,
  };
}

function toSaleListItem(sale: Sale): SaleListItem {
  return {
    id: sale.id,
    number: sale.number,
    createdAt: sale.createdAt,
    customerName: sale.customer?.name ?? null,
    storeName: sale.storeName,
    paymentMethod: sale.payments[0]?.method ?? 'cash',
    total: sale.total,
    status: sale.status,
  };
}

function toCustomerListItem(c: Customer): CustomerListItem {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    lastPurchaseAt: c.lastPurchaseAt,
    totalSpent: c.totalSpent,
    segment: c.segment,
  };
}

function toUserAccount(u: db.MockUser): UserAccount {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
    storeIds: u.storeIds,
  };
}

function storeName(storeId: string): string {
  return db.STORES.find((s) => s.id === storeId)?.name ?? storeId;
}

function addStock(variantId: string, storeId: string, delta: number) {
  const byStore = db.variantStock.get(variantId);
  if (!byStore) throw new MockError(404, 'NOT_FOUND', 'Variação não encontrada.');
  byStore[storeId] = (byStore[storeId] ?? 0) + delta;
  const found = db.findVariant(variantId);
  if (found) db.refreshVariantStock(found.product);
}

function pushMovement(m: Omit<StockMovement, 'id' | 'createdAt' | 'storeName'>) {
  db.movements.unshift({
    ...m,
    id: db.uid('mv'),
    storeName: storeName(m.storeId),
    createdAt: db.isoNow(),
  });
}

function inRange(iso: string, from?: string, to?: string): boolean {
  const day = iso.slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
}

const sessions: CashRegisterSession[] = [];

/* ------------------------------ Rotas ------------------------------ */

export function buildMockRouter(): MockRouter {
  const r = new MockRouter();

  /* ---- Tenant e autenticação ---- */
  r.get(
    '/tenant/config',
    (req) => {
      const host = req.query.str('host') ?? '';
      const config = db.TENANT_CONFIGS.find((t) => t.domain === host);
      if (!config)
        throw new MockError(404, 'TENANT_NOT_FOUND', 'Loja não encontrada para este endereço.');
      return config;
    },
    true,
  );

  r.post(
    '/auth/login',
    (req): LoginResponse => {
      const { email, password } = body<LoginRequest>(req);
      const user = db.users.find((u) => u.email.toLowerCase() === (email ?? '').toLowerCase());
      if (!user || user.password !== password || !user.active) {
        throw new MockError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');
      }
      return { ...issueTokens(user.id), user: toAuthUser(user) };
    },
    true,
  );

  r.post(
    '/auth/refresh',
    (req): RefreshResponse => {
      const user = userFromToken(body<RefreshRequest>(req).refreshToken, 'refresh');
      return issueTokens(user.id);
    },
    true,
  );

  r.post('/auth/forgot-password', () => undefined, true);
  r.post('/auth/logout', () => undefined);
  r.get('/auth/me', (req) => toAuthUser(currentUser(req)));

  /* ---- Referências ---- */
  r.get('/stores', () => db.STORES);
  r.get('/suppliers', () => db.SUPPLIERS);
  r.get('/categories', () => db.CATEGORIES);
  r.get('/brands', () => db.BRANDS);

  /* ---- Dashboard ---- */
  r.get('/dashboard/summary', (req): DashboardSummary => {
    const storeId = req.query.str('storeId');
    const paid = db.sales.filter((s) => s.status === 'paid' && (!storeId || s.storeId === storeId));
    const day = (offset: number) => db.dateOffset(offset);
    const totalOn = (date: string) => paid.filter((s) => s.createdAt.slice(0, 10) === date);
    const sum = (list: Sale[]) => round2(list.reduce((a, s) => a + s.total, 0));
    const delta = (now: number, before: number) =>
      before > 0 ? round2(((now - before) / before) * 100) : null;

    const today = totalOn(day(0));
    const yesterday = totalOn(day(-1));
    const ticket = (list: Sale[]) => (list.length ? round2(sum(list) / list.length) : 0);

    const qtyByProduct = new Map<string, { name: string; quantity: number }>();
    for (const sale of paid) {
      for (const item of sale.items) {
        const found = db.findVariant(item.variantId);
        if (!found) continue;
        const entry = qtyByProduct.get(found.product.id) ?? {
          name: found.product.name,
          quantity: 0,
        };
        entry.quantity += item.quantity;
        qtyByProduct.set(found.product.id, entry);
      }
    }

    const lowStock = db.products
      .filter((p) => p.active)
      .flatMap((p) => p.variants.map((v) => ({ p, v, qty: db.stockOfVariant(v.id, storeId) })))
      .filter(({ p, qty }) => qty <= p.minStock)
      .sort((a, b) => a.qty - b.qty);

    return {
      salesToday: { value: sum(today), deltaPct: delta(sum(today), sum(yesterday)) },
      ordersToday: { value: today.length, deltaPct: delta(today.length, yesterday.length) },
      averageTicket: { value: ticket(today), deltaPct: delta(ticket(today), ticket(yesterday)) },
      lowStockCount: lowStock.length,
      salesLast7Days: Array.from({ length: 7 }, (_, i) => {
        const date = day(i - 6);
        return { date, total: sum(totalOn(date)) };
      }),
      topProducts: [...qtyByProduct.entries()]
        .sort((a, b) => b[1].quantity - a[1].quantity)
        .slice(0, 5)
        .map(([productId, v]) => ({ productId, name: v.name, quantity: v.quantity })),
      recentSales: db.sales
        .filter((s) => !storeId || s.storeId === storeId)
        .slice(0, 5)
        .map(toSaleListItem),
      lowStock: lowStock.slice(0, 4).map(({ p, v, qty }) => ({
        variantId: v.id,
        name: [p.name, db.variantLabel(v)].filter(Boolean).join(' · '),
        sku: v.sku,
        quantity: qty,
        minStock: p.minStock,
      })),
    };
  });

  /* ---- Produtos ---- */
  r.get('/products/counts', () => {
    const statuses = db.products.map(productStatus);
    const count = (s: ProductStatus) => statuses.filter((x) => x === s).length;
    return {
      all: statuses.length,
      active: count('active'),
      outOfStock: count('out_of_stock'),
      inactive: count('inactive'),
    };
  });

  r.get('/products', (req) => {
    const q = req.query.str('q');
    const categoryId = req.query.str('categoryId');
    const status = req.query.str('status') as ProductStatus | undefined;
    const items = db.products
      .filter((p) => !categoryId || p.categoryId === categoryId)
      .filter((p) => !status || productStatus(p) === status)
      .filter(
        (p) =>
          !q ||
          matches(p.name, q) ||
          p.variants.some((v) => matches(v.sku, q) || matches(v.barcode, q)),
      )
      .map(toListItem)
      .sort((a, b) => a.name.localeCompare(b.name));
    return paginate(items, req.query);
  });

  r.get(
    '/products/:id',
    (req) => db.products.find((p) => p.id === req.params['id']) ?? notFound('Produto'),
  );

  const validateProduct = (input: ProductInput) => {
    const details: Record<string, string[]> = {};
    if (!input.name?.trim()) details['name'] = ['Informe o nome do produto.'];
    if (!(input.salePrice > 0))
      details['salePrice'] = ['O preço de venda deve ser maior que zero.'];
    if (!input.categoryId) details['categoryId'] = ['Selecione a categoria.'];
    if (!input.variants?.length) details['variants'] = ['Adicione ao menos uma variação.'];
    if (Object.keys(details).length) validationError(details);
  };

  r.post('/products', (req) => {
    const input = body<ProductInput>(req);
    validateProduct(input);
    const id = db.uid('pr');
    const product: Product = {
      ...input,
      id,
      createdAt: db.isoNow(),
      updatedAt: db.isoNow(),
      variants: input.variants.map((v) => {
        const variantId = db.uid('va');
        db.variantStock.set(variantId, {
          st_centro: v.initialStock ?? 0,
          st_shopping: 0,
          st_norte: 0,
        });
        return {
          id: variantId,
          sku: v.sku,
          barcode: v.barcode,
          attributes: v.attributes,
          salePrice: v.salePrice,
          stock: v.initialStock ?? 0,
        };
      }),
    };
    db.products.unshift(product);
    return product;
  });

  r.put('/products/:id', (req) => {
    const product = db.products.find((p) => p.id === req.params['id']) ?? notFound('Produto');
    const input = body<ProductInput>(req);
    validateProduct(input);
    Object.assign(product, { ...input, variants: product.variants, updatedAt: db.isoNow() });
    product.variants = input.variants.map((v) => {
      const existing = v.id ? product.variants.find((x) => x.id === v.id) : undefined;
      if (existing)
        return {
          ...existing,
          sku: v.sku,
          barcode: v.barcode,
          attributes: v.attributes,
          salePrice: v.salePrice,
        };
      const variantId = db.uid('va');
      db.variantStock.set(variantId, {
        st_centro: v.initialStock ?? 0,
        st_shopping: 0,
        st_norte: 0,
      });
      return {
        id: variantId,
        sku: v.sku,
        barcode: v.barcode,
        attributes: v.attributes,
        salePrice: v.salePrice,
        stock: v.initialStock ?? 0,
      };
    });
    db.refreshVariantStock(product);
    return product;
  });

  r.patch('/products/:id/status', (req) => {
    const product = db.products.find((p) => p.id === req.params['id']) ?? notFound('Produto');
    product.active = body<{ active: boolean }>(req).active;
    return product;
  });

  r.delete('/products/:id', (req) => {
    const index = db.products.findIndex((p) => p.id === req.params['id']);
    if (index < 0) notFound('Produto');
    db.products.splice(index, 1);
    return undefined;
  });

  /* ---- Estoque ---- */
  r.get('/inventory/positions', (req) => {
    const q = req.query.str('q');
    const storeId = req.query.str('storeId');
    const status = req.query.str('status') as StockStatus | undefined;
    const rows: StockPosition[] = db.products
      .flatMap((p) =>
        p.variants.map((v) => {
          const total = db.stockOfVariant(v.id, storeId);
          const st: StockStatus = total === 0 ? 'out' : total <= p.minStock ? 'low' : 'normal';
          return {
            variantId: v.id,
            productId: p.id,
            productName: p.name,
            variantLabel: db.variantLabel(v),
            sku: v.sku,
            byStore: db.STORES.map((s) => ({
              storeId: s.id,
              quantity: db.stockOfVariant(v.id, s.id),
            })),
            total,
            minStock: p.minStock,
            status: st,
          };
        }),
      )
      .filter((row) => !status || row.status === status)
      .filter((row) => !q || matches(row.productName, q) || matches(row.sku, q));
    return paginate(rows, req.query);
  });

  r.get('/inventory/summary', () => {
    let totalUnits = 0;
    let totalCostValue = 0;
    let belowMinimum = 0;
    for (const p of db.products) {
      for (const v of p.variants) {
        const qty = db.stockOfVariant(v.id);
        totalUnits += qty;
        totalCostValue += qty * p.costPrice;
        if (p.active && qty <= p.minStock) belowMinimum += 1;
      }
    }
    return { totalUnits, totalCostValue: round2(totalCostValue), belowMinimum };
  });

  r.get('/inventory/movements', (req) => {
    const storeId = req.query.str('storeId');
    const type = req.query.str('type');
    const items = db.movements.filter(
      (m) => (!storeId || m.storeId === storeId) && (!type || m.type === type),
    );
    return paginate(items, req.query);
  });

  r.post('/inventory/entries', (req) => {
    const input = body<StockEntryRequest>(req);
    if (!input.items?.length) validationError({ items: ['Adicione ao menos um item.'] });
    for (const item of input.items) addStock(item.variantId, input.storeId, item.quantity);
    pushMovement({
      type: 'entry',
      storeId: input.storeId,
      reference: input.invoiceNumber,
      description: input.invoiceNumber
        ? `Entrada NF ${input.invoiceNumber}`
        : 'Entrada de mercadoria',
      quantity: input.items.reduce((s, i) => s + i.quantity, 0),
    });
    return undefined;
  });

  r.post('/inventory/transfers', (req) => {
    const input = body<StockTransferRequest>(req);
    if (input.fromStoreId === input.toStoreId)
      validationError({ toStoreId: ['Escolha lojas diferentes.'] });
    if (!input.items?.length) validationError({ items: ['Adicione ao menos um item.'] });
    for (const item of input.items) {
      if (db.stockOfVariant(item.variantId, input.fromStoreId) < item.quantity) {
        throw new MockError(409, 'INSUFFICIENT_STOCK', 'Estoque insuficiente na loja de origem.');
      }
    }
    for (const item of input.items) {
      addStock(item.variantId, input.fromStoreId, -item.quantity);
      addStock(item.variantId, input.toStoreId, item.quantity);
    }
    const qty = input.items.reduce((s, i) => s + i.quantity, 0);
    const description = `Transferência ${storeName(input.fromStoreId)} → ${storeName(input.toStoreId)}`;
    pushMovement({
      type: 'transfer_out',
      storeId: input.fromStoreId,
      reference: null,
      description,
      quantity: -qty,
    });
    pushMovement({
      type: 'transfer_in',
      storeId: input.toStoreId,
      reference: null,
      description,
      quantity: qty,
    });
    return undefined;
  });

  r.post('/inventory/adjustments', (req) => {
    const input = body<StockAdjustmentRequest>(req);
    for (const item of input.items ?? []) {
      const diff = item.countedQuantity - db.stockOfVariant(item.variantId, input.storeId);
      if (diff === 0) continue;
      addStock(item.variantId, input.storeId, diff);
      pushMovement({
        type: 'adjustment',
        storeId: input.storeId,
        reference: null,
        description: 'Ajuste de inventário',
        quantity: diff,
      });
    }
    return undefined;
  });

  /* ---- PDV ---- */
  r.get('/pos/products/search', (req) => {
    const q = req.query.str('q') ?? '';
    const storeId = req.query.str('storeId') ?? 'st_centro';
    if (q.length < 2) return [];
    const results: PosProduct[] = db.products
      .filter((p) => p.active)
      .flatMap((p) =>
        p.variants
          .filter((v) => matches(p.name, q) || matches(v.sku, q) || v.barcode === q)
          .map((v) => ({
            variantId: v.id,
            productId: p.id,
            name: p.name,
            variantLabel: db.variantLabel(v),
            sku: v.sku,
            barcode: v.barcode,
            unitPrice: v.salePrice ?? p.salePrice,
            stock: db.stockOfVariant(v.id, storeId),
          })),
      );
    return results.slice(0, 20);
  });

  r.get('/pos/registers', (req) =>
    db.REGISTERS.filter((x) => x.storeId === req.query.str('storeId')),
  );

  r.get('/pos/register/current', (req) => {
    const user = currentUser(req);
    const storeId = req.query.str('storeId');
    return (
      sessions.find(
        (s) => s.status === 'open' && s.operatorId === user.id && s.storeId === storeId,
      ) ?? null
    );
  });

  r.post('/pos/register/open', (req) => {
    const user = currentUser(req);
    const input = body<OpenRegisterRequest>(req);
    if (sessions.some((s) => s.status === 'open' && s.registerId === input.registerId)) {
      throw new MockError(409, 'REGISTER_ALREADY_OPEN', 'Este caixa já está aberto.');
    }
    if (!(input.openingAmount >= 0))
      validationError({ openingAmount: ['Informe o valor de abertura.'] });
    const register = db.REGISTERS.find((x) => x.id === input.registerId) ?? notFound('Caixa');
    const session: CashRegisterSession = {
      id: db.uid('cs'),
      registerId: register.id,
      registerName: register.name,
      storeId: input.storeId,
      operatorId: user.id,
      operatorName: user.name,
      openedAt: db.isoNow(),
      openingAmount: input.openingAmount,
      status: 'open',
      expectedAmount: input.openingAmount,
    };
    sessions.push(session);
    return session;
  });

  const sessionById = (id: string) =>
    sessions.find((s) => s.id === id && s.status === 'open') ?? notFound('Sessão de caixa');

  r.post('/pos/register/movements', (req) => {
    const input = body<CashMovementRequest>(req);
    const session = sessionById(input.sessionId);
    if (!(input.amount > 0)) validationError({ amount: ['Informe um valor maior que zero.'] });
    session.expectedAmount = round2(
      session.expectedAmount + (input.type === 'supply' ? input.amount : -input.amount),
    );
    return session;
  });

  r.post('/pos/register/close', (req) => {
    const input = body<CloseRegisterRequest>(req);
    const session = sessionById(input.sessionId);
    session.status = 'closed';
    return session;
  });

  r.post('/pos/checkout', (req) => {
    const user = currentUser(req);
    const input = body<CheckoutRequest>(req);
    const session = sessionById(input.sessionId);
    if (!input.items?.length) validationError({ items: ['O carrinho está vazio.'] });

    const lines = input.items.map((item) => {
      const found = db.findVariant(item.variantId) ?? notFound('Produto');
      if (db.stockOfVariant(item.variantId, input.storeId) < item.quantity) {
        throw new MockError(
          409,
          'INSUFFICIENT_STOCK',
          `Estoque insuficiente para ${found.product.name}.`,
        );
      }
      return {
        found,
        item,
        total: round2(item.quantity * item.unitPrice - item.discount),
      };
    });
    const subtotal = round2(lines.reduce((s, l) => s + l.item.quantity * l.item.unitPrice, 0));
    const total = round2(lines.reduce((s, l) => s + l.total, 0) - input.discount);
    const paid = round2(input.payments.reduce((s, p) => s + p.amount, 0));
    if (Math.abs(paid - total) > 0.009) {
      throw new MockError(
        422,
        'PAYMENT_MISMATCH',
        'A soma dos pagamentos difere do total da venda.',
      );
    }

    const buyer = input.customerId
      ? db.customers.find((c) => c.id === input.customerId)
      : undefined;
    const number = db.nextSaleNumber();
    const sale: Sale = {
      id: `sa_${number.slice(1)}`,
      number,
      createdAt: db.isoNow(),
      storeId: input.storeId,
      storeName: storeName(input.storeId),
      registerName: session.registerName,
      customer: buyer ? { id: buyer.id, name: buyer.name, document: buyer.document } : null,
      sellerId: user.id,
      sellerName: user.name,
      items: lines.map((l) => ({
        variantId: l.item.variantId,
        productName: l.found.product.name,
        sku: l.found.variant.sku,
        quantity: l.item.quantity,
        unitPrice: l.item.unitPrice,
        discount: l.item.discount,
        total: l.total,
      })),
      subtotal,
      discount: input.discount,
      total,
      payments: input.payments,
      status: 'paid',
      fiscalDocument: null,
    };
    for (const l of lines) {
      addStock(l.item.variantId, input.storeId, -l.item.quantity);
      pushMovement({
        type: 'sale',
        storeId: input.storeId,
        reference: number,
        description: `Venda ${number}`,
        quantity: -l.item.quantity,
      });
    }
    session.expectedAmount = round2(
      session.expectedAmount +
        input.payments.filter((p) => p.method === 'cash').reduce((s, p) => s + p.amount, 0),
    );
    if (buyer) {
      buyer.totalSpent = round2(buyer.totalSpent + total);
      buyer.purchaseCount += 1;
      buyer.averageTicket = round2(buyer.totalSpent / buyer.purchaseCount);
      buyer.lastPurchaseAt = sale.createdAt;
    }
    db.sales.unshift(sale);
    return { sale };
  });

  /* ---- Vendas ---- */
  r.get('/sales', (req) => {
    const q = req.query.str('q');
    const from = req.query.str('from');
    const to = req.query.str('to');
    const status = req.query.str('status');
    const method = req.query.str('paymentMethod');
    const storeId = req.query.str('storeId');
    const items = db.sales
      .filter((s) => inRange(s.createdAt, from, to))
      .filter((s) => !status || s.status === status)
      .filter((s) => !storeId || s.storeId === storeId)
      .filter((s) => !method || s.payments.some((p) => p.method === method))
      .filter((s) => !q || matches(s.number, q) || matches(s.customer?.name, q))
      .map(toSaleListItem);
    return paginate(items, req.query);
  });

  r.get(
    '/sales/:id',
    (req) => db.sales.find((s) => s.id === req.params['id']) ?? notFound('Venda'),
  );

  r.post('/sales/:id/cancel', (req) => {
    const sale = db.sales.find((s) => s.id === req.params['id']) ?? notFound('Venda');
    if (!body<CancelSaleRequest>(req).reason?.trim())
      validationError({ reason: ['Informe o motivo do cancelamento.'] });
    if (sale.status === 'canceled')
      throw new MockError(409, 'ALREADY_CANCELED', 'Esta venda já foi cancelada.');
    sale.status = 'canceled';
    for (const item of sale.items) addStock(item.variantId, sale.storeId, item.quantity);
    return sale;
  });

  r.post('/sales/:id/refund', (req) => {
    const sale = db.sales.find((s) => s.id === req.params['id']) ?? notFound('Venda');
    const input = body<RefundRequest>(req);
    if (!input.items?.length) validationError({ items: ['Selecione ao menos um item.'] });
    for (const item of input.items) {
      addStock(item.variantId, sale.storeId, item.quantity);
      pushMovement({
        type: 'return',
        storeId: sale.storeId,
        reference: sale.number,
        description: `Devolução ${sale.number}`,
        quantity: item.quantity,
      });
    }
    sale.status = 'refunded';
    return sale;
  });

  /* ---- Clientes ---- */
  const validateCustomer = (input: CustomerInput) => {
    const details: Record<string, string[]> = {};
    if (!input.name?.trim()) details['name'] = ['Informe o nome.'];
    if (input.email && !/^\S+@\S+\.\S+$/.test(input.email)) details['email'] = ['E-mail inválido.'];
    if (Object.keys(details).length) validationError(details);
  };

  r.get('/customers', (req) => {
    const q = req.query.str('q');
    const segment = req.query.str('segment');
    const items = db.customers
      .filter((c) => !segment || c.segment === segment)
      .filter(
        (c) =>
          !q ||
          matches(c.name, q) ||
          matches(c.email, q) ||
          matches(c.phone, q) ||
          matches(c.document, q),
      )
      .sort((a, b) => (b.lastPurchaseAt ?? '').localeCompare(a.lastPurchaseAt ?? ''))
      .map(toCustomerListItem);
    return paginate(items, req.query);
  });

  r.get(
    '/customers/:id',
    (req) => db.customers.find((c) => c.id === req.params['id']) ?? notFound('Cliente'),
  );

  r.post('/customers', (req) => {
    const input = body<CustomerInput>(req);
    validateCustomer(input);
    const created: Customer = {
      ...input,
      id: db.uid('cu'),
      segment: 'new',
      totalSpent: 0,
      purchaseCount: 0,
      averageTicket: 0,
      lastPurchaseAt: null,
      cashbackBalance: 0,
      loyaltyPoints: 0,
      createdAt: db.isoNow(),
    };
    db.customers.unshift(created);
    return created;
  });

  r.put('/customers/:id', (req) => {
    const customer = db.customers.find((c) => c.id === req.params['id']) ?? notFound('Cliente');
    const input = body<CustomerInput>(req);
    validateCustomer(input);
    return Object.assign(customer, input);
  });

  r.get('/customers/:id/sales', (req) => {
    const limit = req.query.num('limit') ?? 5;
    return db.sales
      .filter((s) => s.customer?.id === req.params['id'])
      .slice(0, limit)
      .map((s) => ({ saleId: s.id, number: s.number, createdAt: s.createdAt, total: s.total }));
  });

  r.post('/customers/:id/coupons', () => undefined);

  /* ---- Financeiro ---- */
  r.get('/finance/entries', (req) => {
    const type = req.query.str('type');
    const status = req.query.str('status');
    const q = req.query.str('q');
    const from = req.query.str('from');
    const to = req.query.str('to');
    const items = db.entries
      .filter((e) => !type || e.type === type)
      .filter((e) => !status || e.status === status)
      .filter((e) => inRange(e.dueDate, from, to))
      .filter((e) => !q || matches(e.description, q) || matches(e.counterparty, q))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return paginate(items, req.query);
  });

  r.post('/finance/entries', (req) => {
    const input = body<FinancialEntryInput>(req);
    const details: Record<string, string[]> = {};
    if (!input.description?.trim()) details['description'] = ['Informe a descrição.'];
    if (!(input.amount > 0)) details['amount'] = ['O valor deve ser maior que zero.'];
    if (!input.dueDate) details['dueDate'] = ['Informe o vencimento.'];
    if (Object.keys(details).length) validationError(details);
    const copies = input.recurrence === 'monthly' ? 12 : 1;
    const created: FinancialEntry[] = Array.from({ length: copies }, (_, i) => {
      const due = new Date(`${input.dueDate}T12:00:00`);
      due.setMonth(due.getMonth() + i);
      return {
        id: db.uid('fe'),
        type: input.type,
        description: input.description,
        category: input.category,
        counterparty: input.counterparty,
        dueDate: due.toISOString().slice(0, 10),
        amount: input.amount,
        status: 'pending',
        paidAt: null,
        storeId: input.storeId,
      };
    });
    db.entries.push(...created);
    return created[0];
  });

  r.patch('/finance/entries/:id/settle', (req) => {
    const entry = db.entries.find((e) => e.id === req.params['id']) ?? notFound('Lançamento');
    const input = body<SettleEntryRequest>(req);
    entry.status = 'paid';
    entry.paidAt = `${input.paidAt}T12:00:00.000Z`;
    return entry;
  });

  const openEntries = (type: FinancialEntry['type']) =>
    db.entries.filter(
      (e) => e.type === type && e.status !== 'paid' && e.dueDate <= db.dateOffset(30),
    );

  r.get('/finance/summary', () => {
    const sum = (list: FinancialEntry[]) => round2(list.reduce((s, e) => s + e.amount, 0));
    const receivable30d = sum(openEntries('receivable'));
    const payable30d = sum(openEntries('payable'));
    return { receivable30d, payable30d, projectedBalance: round2(receivable30d - payable30d) };
  });

  r.get('/finance/cashflow', (req) => {
    const weeks = req.query.num('weeks') ?? 4;
    return Array.from({ length: weeks }, (_, w) => {
      const start = db.dateOffset(w * 7);
      const end = db.dateOffset(w * 7 + 6);
      const within = db.entries.filter((e) => e.dueDate >= start && e.dueDate <= end);
      const sum = (type: FinancialEntry['type']) =>
        round2(within.filter((e) => e.type === type).reduce((s, e) => s + e.amount, 0));
      return { label: `Sem ${w + 1}`, inflow: sum('receivable'), outflow: sum('payable') };
    });
  });

  /* ---- Relatórios ---- */
  const reportSales = (req: MockRequest) => {
    const from = req.query.str('from');
    const to = req.query.str('to');
    const storeId = req.query.str('storeId');
    return db.sales.filter(
      (s) =>
        s.status === 'paid' &&
        inRange(s.createdAt, from, to) &&
        (!storeId || s.storeId === storeId),
    );
  };

  r.get('/reports/abc', (req): AbcRow[] => {
    const revenue = new Map<string, { name: string; value: number }>();
    for (const sale of reportSales(req)) {
      for (const item of sale.items) {
        const found = db.findVariant(item.variantId);
        if (!found) continue;
        const row = revenue.get(found.product.id) ?? { name: found.product.name, value: 0 };
        row.value += item.total;
        revenue.set(found.product.id, row);
      }
    }
    const sorted = [...revenue.entries()].sort((a, b) => b[1].value - a[1].value);
    const total = sorted.reduce((s, [, v]) => s + v.value, 0) || 1;
    let cumulative = 0;
    return sorted.map(([productId, v]) => {
      cumulative += v.value;
      const cumulativePct = round2((cumulative / total) * 100);
      return {
        productId,
        productName: v.name,
        revenue: round2(v.value),
        sharePct: round2((v.value / total) * 100),
        cumulativePct,
        abcClass: cumulativePct <= 80 ? 'A' : cumulativePct <= 95 ? 'B' : 'C',
      };
    });
  });

  r.get('/reports/sales-by-store', (req): StoreSales[] =>
    db.STORES.map((store) => {
      const list = reportSales(req).filter((s) => s.storeId === store.id);
      return {
        storeId: store.id,
        storeName: store.name,
        revenue: round2(list.reduce((a, s) => a + s.total, 0)),
        salesCount: list.length,
      };
    }).sort((a, b) => b.revenue - a.revenue),
  );

  r.get('/reports/sellers', (req): SellerPerformance[] =>
    db.SELLERS.map((seller) => {
      const list = reportSales(req).filter((s) => s.sellerId === seller.id);
      return {
        sellerId: seller.id,
        sellerName: seller.name,
        salesCount: list.length,
        revenue: round2(list.reduce((a, s) => a + s.total, 0)),
      };
    }).sort((a, b) => b.revenue - a.revenue),
  );

  /* ---- Configurações ---- */
  const ownTenant = () => db.TENANT_CONFIGS[0];

  r.get('/settings/company', () => db.company);
  r.put('/settings/company', (req) => Object.assign(db.company, body<CompanySettings>(req)));

  r.get('/settings/branding', (): BrandingSettings => ({
    ...ownTenant().branding,
    domain: ownTenant().domain,
  }));
  r.put('/settings/branding', (req): BrandingSettings => {
    const input = body<BrandingSettings>(req);
    if (!/^#[0-9a-fA-F]{6}$/.test(input.primaryColor))
      validationError({ primaryColor: ['Use uma cor no formato #RRGGBB.'] });
    if (!input.displayName?.trim())
      validationError({ displayName: ['Informe o nome de exibição.'] });
    const { domain, ...branding } = input;
    ownTenant().branding = branding;
    ownTenant().domain = domain;
    return input;
  });
  r.post('/settings/branding/logo', (req) => {
    const file = (req.body as FormData).get('file');
    if (!(file instanceof File)) validationError({ file: ['Envie um arquivo de imagem.'] });
    return { url: URL.createObjectURL(file as File) };
  });

  const moduleSettings = (): ModuleSetting[] => {
    const plan = db.PLANS.find((p) => p.key === ownTenant().plan);
    const keys = new Set<ModuleKey>(db.PLANS.flatMap((p) => p.modules));
    return [...keys].map((key) => ({
      key,
      enabled: ownTenant().modules.includes(key),
      includedInPlan: plan?.modules.includes(key) ?? false,
    }));
  };
  r.get('/settings/modules', () => moduleSettings());
  r.put('/settings/modules', (req) => {
    const { enabled } = body<UpdateModulesRequest>(req);
    const allowed = new Set(
      moduleSettings()
        .filter((m) => m.includedInPlan)
        .map((m) => m.key),
    );
    if (enabled.some((m) => !allowed.has(m))) {
      throw new MockError(
        422,
        'MODULE_NOT_IN_PLAN',
        'Um dos módulos não está incluído no plano contratado.',
      );
    }
    ownTenant().modules = enabled;
    return moduleSettings();
  });

  r.get('/settings/users', () =>
    db.users.filter((u) => u.role !== 'platform_admin').map(toUserAccount),
  );
  r.post('/settings/users', (req) => {
    const input = body<UserInput>(req);
    if (!input.name?.trim() || !input.email?.trim() || !input.password) {
      validationError({ name: ['Informe nome, e-mail e senha.'] });
    }
    const user: db.MockUser = {
      ...input,
      id: db.uid('u'),
      password: input.password ?? '',
      permissions: ['dashboard:read'],
    };
    db.users.push(user);
    return toUserAccount(user);
  });
  r.put('/settings/users/:id', (req) => {
    const user = db.users.find((u) => u.id === req.params['id']) ?? notFound('Usuário');
    const { password, ...rest } = body<UserInput>(req);
    Object.assign(user, rest);
    if (password) user.password = password;
    return toUserAccount(user);
  });

  /* ---- Plataforma (platform_admin) ---- */
  r.get('/platform/tenants', (req) => {
    const q = req.query.str('q');
    const status = req.query.str('status');
    const plan = req.query.str('plan');
    const items = db.platformTenants
      .filter((t) => !status || t.status === status)
      .filter((t) => !plan || t.plan === plan)
      .filter((t) => !q || matches(t.companyName, q) || matches(t.domain, q));
    return paginate(items, req.query);
  });

  r.post('/platform/tenants', (req) => {
    const input = body<TenantCreateRequest>(req);
    const details: Record<string, string[]> = {};
    if (!input.companyName?.trim()) details['companyName'] = ['Informe o nome da empresa.'];
    if (!/^[a-z0-9-]{3,}$/.test(input.slug ?? ''))
      details['slug'] = ['Use ao menos 3 letras minúsculas, números ou hífen.'];
    if (db.platformTenants.some((t) => t.domain === input.domain))
      details['domain'] = ['Este domínio já está em uso.'];
    if (!/^\S+@\S+\.\S+$/.test(input.adminEmail ?? ''))
      details['adminEmail'] = ['E-mail inválido.'];
    if (Object.keys(details).length) validationError(details);
    const created: TenantSummary = {
      id: db.uid('tn'),
      companyName: input.companyName,
      domain: input.domain,
      plan: input.plan,
      modules: input.modules,
      usersCount: 1,
      status: 'trial',
      primaryColor: input.primaryColor,
      createdAt: db.isoNow(),
    };
    db.platformTenants.unshift(created);
    return created;
  });

  r.patch('/platform/tenants/:id', (req) => {
    const tenant = db.platformTenants.find((t) => t.id === req.params['id']) ?? notFound('Tenant');
    return Object.assign(tenant, body<TenantUpdateRequest>(req));
  });

  r.get('/platform/stats', () => {
    const count = (s: TenantSummary['status']) =>
      db.platformTenants.filter((t) => t.status === s).length;
    const mrr = db.platformTenants
      .filter((t) => t.status === 'active')
      .reduce((sum, t) => sum + (db.PLANS.find((p) => p.key === t.plan)?.priceMonthly ?? 0), 0);
    return {
      activeTenants: count('active'),
      monthlyRecurringRevenue: mrr,
      trialTenants: count('trial'),
      pastDueTenants: count('past_due'),
    };
  });

  r.get('/platform/plans', () =>
    db.PLANS.map((plan) => ({
      ...plan,
      tenantsCount: db.platformTenants.filter((t) => t.plan === plan.key).length,
    })),
  );

  /* ---- Busca global ---- */
  r.get('/search', (req): SearchResults => {
    const q = req.query.str('q');
    if (!q || q.length < 2) return { products: [], sales: [], customers: [] };
    return {
      products: db.products
        .filter((p) => matches(p.name, q) || p.variants.some((v) => matches(v.sku, q)))
        .slice(0, 5)
        .map((p) => ({ id: p.id, name: p.name, sku: p.variants[0]?.sku ?? '—' })),
      sales: db.sales
        .filter((s) => matches(s.number, q) || matches(s.customer?.name, q))
        .slice(0, 5)
        .map((s) => ({ id: s.id, number: s.number, customerName: s.customer?.name ?? null })),
      customers: db.customers
        .filter((c) => matches(c.name, q) || matches(c.document, q))
        .slice(0, 5)
        .map((c) => ({ id: c.id, name: c.name })),
    };
  });

  /* ---- Produtos: imagem e importação ---- */
  r.post('/products/images', (req) => {
    const file = (req.body as FormData).get('file');
    if (!(file instanceof File)) validationError({ file: ['Envie uma imagem PNG ou JPG.'] });
    if ((file as File).size > 5 * 1024 * 1024)
      validationError({ file: ['A imagem deve ter até 5 MB.'] });
    return { url: URL.createObjectURL(file as File) };
  });

  r.post('/products/import', async (req): Promise<ProductImportResult> => {
    const file = (req.body as FormData).get('file');
    if (!(file instanceof File)) validationError({ file: ['Envie um arquivo CSV.'] });
    const text = await (file as File).text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const sep = (lines[0] ?? '').includes(';') ? ';' : ',';
    const header = (lines[0] ?? '').split(sep).map((h) => h.trim().toLowerCase());
    const col = (cells: string[], name: string) => cells[header.indexOf(name)]?.trim() ?? '';
    if (!header.includes('nome') || !header.includes('sku') || !header.includes('preco'))
      validationError({ file: ['O CSV precisa das colunas nome, sku e preco.'] });
    const result: ProductImportResult = { imported: 0, skipped: 0, errors: [] };
    lines.slice(1).forEach((line, i) => {
      const cells = line.split(sep);
      const lineNo = i + 2;
      const price = Number(col(cells, 'preco').replace(',', '.'));
      const sku = col(cells, 'sku');
      if (!col(cells, 'nome') || !sku || !(price > 0)) {
        result.errors.push({
          line: lineNo,
          message: 'Nome, SKU e preço válidos são obrigatórios.',
        });
        return;
      }
      if (db.products.some((p) => p.variants.some((v) => v.sku === sku))) {
        result.skipped++;
        return;
      }
      const category =
        db.CATEGORIES.find((c) => c.name.toLowerCase() === col(cells, 'categoria').toLowerCase()) ??
        db.CATEGORIES[0];
      const variantId = db.uid('va');
      const stock = Number(col(cells, 'estoque')) || 0;
      db.variantStock.set(variantId, { st_centro: stock, st_shopping: 0, st_norte: 0 });
      const attributes: Record<string, string> = {};
      if (col(cells, 'tamanho')) attributes['Tamanho'] = col(cells, 'tamanho');
      if (col(cells, 'cor')) attributes['Cor'] = col(cells, 'cor');
      db.products.unshift({
        id: db.uid('pr'),
        name: col(cells, 'nome'),
        description: '',
        categoryId: category.id,
        brandId: null,
        unit: 'UN',
        costPrice: Number(col(cells, 'custo').replace(',', '.')) || 0,
        salePrice: price,
        minStock: 5,
        active: true,
        images: [],
        fiscal: { ncm: db.taxSettings.defaultNcm, cfop: db.taxSettings.defaultCfop },
        variants: [
          {
            id: variantId,
            sku,
            barcode: col(cells, 'codigo_barras') || null,
            attributes,
            salePrice: null,
            stock,
          },
        ],
        createdAt: db.isoNow(),
        updatedAt: db.isoNow(),
      });
      result.imported++;
    });
    return result;
  });

  /* ---- Financeiro: comissões ---- */
  const COMMISSION_RATE: Record<string, number> = { u_ana: 2, u_bruno: 2, u_camila: 2.5 };
  r.get('/finance/commissions', (req): CommissionRow[] => {
    const from = req.query.str('from');
    const to = req.query.str('to');
    return db.SELLERS.map((seller) => {
      const list = db.sales.filter(
        (s) => s.status === 'paid' && s.sellerId === seller.id && inRange(s.createdAt, from, to),
      );
      const revenue = round2(list.reduce((a, s) => a + s.total, 0));
      const ratePct = COMMISSION_RATE[seller.id] ?? 2;
      return {
        sellerId: seller.id,
        sellerName: seller.name,
        salesCount: list.length,
        revenue,
        ratePct,
        commission: round2((revenue * ratePct) / 100),
      };
    }).sort((a, b) => b.commission - a.commission);
  });

  /* ---- Relatórios: período, margem e giro ---- */
  r.get('/reports/sales-by-period', (req): SalesByPeriodPoint[] => {
    const byDay = new Map<string, { revenue: number; count: number }>();
    for (const sale of reportSales(req)) {
      const day = sale.createdAt.slice(0, 10);
      const row = byDay.get(day) ?? { revenue: 0, count: 0 };
      row.revenue += sale.total;
      row.count++;
      byDay.set(day, row);
    }
    return [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({
        date,
        revenue: round2(v.revenue),
        salesCount: v.count,
        averageTicket: round2(v.revenue / v.count),
      }));
  });

  const soldByProduct = (req: MockRequest) => {
    const map = new Map<string, { name: string; qty: number; revenue: number; cost: number }>();
    for (const sale of reportSales(req)) {
      for (const item of sale.items) {
        const found = db.findVariant(item.variantId);
        if (!found) continue;
        const row = map.get(found.product.id) ?? {
          name: found.product.name,
          qty: 0,
          revenue: 0,
          cost: 0,
        };
        row.qty += item.quantity;
        row.revenue += item.total;
        row.cost += found.product.costPrice * item.quantity;
        map.set(found.product.id, row);
      }
    }
    return map;
  };

  r.get('/reports/margin', (req): MarginRow[] =>
    [...soldByProduct(req).entries()]
      .map(([productId, v]) => ({
        productId,
        productName: v.name,
        quantity: v.qty,
        revenue: round2(v.revenue),
        cost: round2(v.cost),
        margin: round2(v.revenue - v.cost),
        marginPct: v.revenue ? round2(((v.revenue - v.cost) / v.revenue) * 100) : 0,
      }))
      .sort((a, b) => b.margin - a.margin),
  );

  r.get('/reports/stock-turnover', (req): StockTurnoverRow[] => {
    const from = req.query.str('from');
    const to = req.query.str('to');
    const days = Math.max(
      1,
      from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1 : 7,
    );
    return [...soldByProduct(req).entries()]
      .map(([productId, v]) => {
        const product = db.products.find((p) => p.id === productId);
        const stock = product ? db.productStock(product) : 0;
        const averageStock = Math.max(1, round2(stock + v.qty / 2));
        return {
          productId,
          productName: v.name,
          soldUnits: v.qty,
          averageStock,
          turnover: round2(v.qty / averageStock),
          coverageDays: v.qty > 0 ? Math.round(stock / (v.qty / days)) : null,
        };
      })
      .sort((a, b) => b.turnover - a.turnover);
  });

  /* ---- Configurações: filiais, pagamentos, impostos, integrações ---- */
  const validateStore = (input: StoreInput) => {
    const details: Record<string, string[]> = {};
    if (!input.name?.trim()) details['name'] = ['Informe o nome da filial.'];
    if (!/^[A-Za-z0-9]{2,5}$/.test(input.code ?? ''))
      details['code'] = ['Use de 2 a 5 letras ou números.'];
    if (Object.keys(details).length) validationError(details);
  };
  r.get('/settings/stores', () => db.storeSettings);
  r.post('/settings/stores', (req): StoreSetting => {
    const input = body<StoreInput>(req);
    validateStore(input);
    const store: StoreSetting = { ...input, code: input.code.toUpperCase(), id: db.uid('st') };
    db.storeSettings.push(store);
    db.STORES.push({ id: store.id, name: store.name, code: store.code, active: store.active });
    return store;
  });
  r.put('/settings/stores/:id', (req): StoreSetting => {
    const input = body<StoreInput>(req);
    validateStore(input);
    const store = db.storeSettings.find((s) => s.id === req.params['id']) ?? notFound('Filial');
    Object.assign(store, input, { code: input.code.toUpperCase() });
    const ref = db.STORES.find((s) => s.id === store.id);
    if (ref) Object.assign(ref, { name: store.name, code: store.code, active: store.active });
    return store;
  });

  r.get('/settings/payment-methods', () => db.paymentMethodSettings);
  r.put('/settings/payment-methods', (req) => {
    const { methods } = body<{ methods: PaymentMethodSetting[] }>(req);
    if (!methods.some((m) => m.enabled))
      validationError({ methods: ['Mantenha ao menos uma forma de pagamento ativa.'] });
    if (methods.some((m) => m.maxInstallments < 1 || m.maxInstallments > 12))
      validationError({ methods: ['O número de parcelas deve ficar entre 1 e 12.'] });
    db.paymentMethodSettings.splice(0, db.paymentMethodSettings.length, ...methods);
    return db.paymentMethodSettings;
  });

  r.get('/settings/taxes', () => db.taxSettings);
  r.put('/settings/taxes', (req) => {
    const input = body<TaxSettings>(req);
    const pcts = [input.icmsPct, input.pisPct, input.cofinsPct, input.issPct];
    if (pcts.some((p) => !(p >= 0 && p <= 100)))
      validationError({ icmsPct: ['Os percentuais devem ficar entre 0 e 100.'] });
    return Object.assign(db.taxSettings, input);
  });

  const publicIntegration = ({ apiKey: _apiKey, ...rest }: (typeof db.integrations)[number]) =>
    rest;
  r.get('/settings/integrations', () => db.integrations.map(publicIntegration));
  r.put('/settings/integrations/:key', (req) => {
    const item =
      db.integrations.find((i) => i.key === (req.params['key'] as IntegrationKey)) ??
      notFound('Integração');
    const input = body<IntegrationUpdate>(req);
    if (input.enabled && !item.apiKey && !input.apiKey)
      validationError({ apiKey: ['Informe a chave de API para ativar.'] });
    if (input.apiKey) {
      item.apiKey = input.apiKey;
      item.apiKeyMasked = `••••${input.apiKey.slice(-4)}`;
    }
    item.enabled = input.enabled;
    return publicIntegration(item);
  });

  /* ---- Plataforma: faturas, marca padrão, logs e suporte ---- */
  r.get('/platform/invoices', (req) => {
    const status = req.query.str('status');
    const q = req.query.str('q');
    const items = db.invoices
      .filter((i) => !status || i.status === status)
      .filter((i) => !q || matches(i.companyName, q))
      .sort(
        (a, b) =>
          b.reference.localeCompare(a.reference) || a.companyName.localeCompare(b.companyName),
      );
    return paginate(items, req.query);
  });

  r.get('/platform/default-branding', () => db.defaultBranding);
  r.put('/platform/default-branding', (req): DefaultBranding => {
    const input = body<DefaultBranding>(req);
    if (!/^#[0-9a-fA-F]{6}$/.test(input.primaryColor))
      validationError({ primaryColor: ['Use uma cor no formato #RRGGBB.'] });
    return Object.assign(db.defaultBranding, input);
  });

  r.get('/platform/audit-logs', (req) => {
    const q = req.query.str('q');
    const items = db.auditLogs.filter(
      (l) => !q || matches(l.actor, q) || matches(l.action, q) || matches(l.target, q),
    );
    return paginate(items, req.query);
  });

  r.get('/platform/tickets', (req) => {
    const status = req.query.str('status');
    const q = req.query.str('q');
    const items = db.tickets
      .filter((t) => !status || t.status === status)
      .filter((t) => !q || matches(t.subject, q) || matches(t.companyName, q));
    return paginate(items, req.query);
  });
  r.patch('/platform/tickets/:id', (req) => {
    const ticket = db.tickets.find((t) => t.id === req.params['id']) ?? notFound('Chamado');
    return Object.assign(ticket, body<TicketUpdateRequest>(req));
  });

  return r;
}

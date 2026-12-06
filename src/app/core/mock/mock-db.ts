import type {
  CashRegister,
  Category,
  Brand,
  Customer,
  FinancialEntry,
  Permission,
  PaymentMethod,
  PlanSummary,
  Product,
  ProductVariant,
  Sale,
  SaleItem,
  Store,
  StockMovement,
  Supplier,
  TenantConfig,
  TenantSummary,
  UserAccount,
  CompanySettings,
  AuditLog,
  DefaultBranding,
  IntegrationSetting,
  Invoice,
  PaymentMethodSetting,
  StoreSetting,
  SupportTicket,
  TaxSettings,
} from '@core/models';

/* ------------------------------------------------------------------ *
 * Banco de dados falso em memória. Existe só para o front funcionar
 * enquanto a API real não está pronta. Reinicia a cada reload da página.
 * ------------------------------------------------------------------ */

let counter = 1000;
export const uid = (prefix: string): string => `${prefix}_${(++counter).toString(36)}`;

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const NOW = new Date();

export function isoNow(): string {
  return new Date().toISOString();
}

/** Data (YYYY-MM-DD) relativa a hoje. */
export function dateOffset(days: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoDaysAgo(days: number, hour: number, minute: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/* ------------------------------ Referências ------------------------------ */

export const STORES: Store[] = [
  { id: 'st_centro', name: 'Loja Centro', code: 'CEN', active: true },
  { id: 'st_shopping', name: 'Loja Shopping', code: 'SHO', active: true },
  { id: 'st_norte', name: 'Loja Norte', code: 'NOR', active: true },
];
const STORE_IDS = STORES.map((s) => s.id);

export const REGISTERS: CashRegister[] = [
  { id: 'cx_centro_1', name: 'Caixa 01', storeId: 'st_centro' },
  { id: 'cx_centro_2', name: 'Caixa 02', storeId: 'st_centro' },
  { id: 'cx_shopping_1', name: 'Caixa 01', storeId: 'st_shopping' },
  { id: 'cx_norte_1', name: 'Caixa 01', storeId: 'st_norte' },
];

export const SUPPLIERS: Supplier[] = [
  { id: 'su_textil', name: 'Têxtil Norte Ltda', document: '12345678000190' },
  { id: 'su_calcados', name: 'Calçados Sul S.A.', document: '98765432000110' },
];

export const CATEGORIES: Category[] = [
  { id: 'ca_camisetas', name: 'Camisetas', parentId: null },
  { id: 'ca_calcados', name: 'Calçados', parentId: null },
  { id: 'ca_calcas', name: 'Calças', parentId: null },
  { id: 'ca_jaquetas', name: 'Jaquetas', parentId: null },
  { id: 'ca_bermudas', name: 'Bermudas', parentId: null },
  { id: 'ca_acessorios', name: 'Acessórios', parentId: null },
];

export const BRANDS: Brand[] = [
  { id: 'br_propria', name: 'Marca Própria' },
  { id: 'br_urban', name: 'Urban Co' },
  { id: 'br_corre', name: 'Corre+' },
];

/* -------------------------------- Produtos -------------------------------- */

interface SeedVariant {
  attrs: Record<string, string>;
  stock: [number, number, number];
}
interface SeedProduct {
  name: string;
  sku: string;
  categoryId: string;
  brandId: string;
  cost: number;
  price: number;
  min: number;
  ncm: string;
  active?: boolean;
  variants: SeedVariant[];
}

const T = (s: string) => ({ Tamanho: s });
const SEEDS: SeedProduct[] = [
  {
    name: 'Camiseta Básica Algodão',
    sku: 'CAM-0012',
    categoryId: 'ca_camisetas',
    brandId: 'br_propria',
    cost: 24,
    price: 59.9,
    min: 10,
    ncm: '6109.10.00',
    variants: [
      { attrs: { ...T('P'), Cor: 'Preta' }, stock: [2, 5, 8] },
      { attrs: { ...T('M'), Cor: 'Preta' }, stock: [48, 22, 31] },
      { attrs: { ...T('G'), Cor: 'Preta' }, stock: [31, 18, 10] },
      { attrs: { ...T('GG'), Cor: 'Preta' }, stock: [12, 6, 4] },
    ],
  },
  {
    name: 'Tênis Corrida Pro',
    sku: 'TEN-0031',
    categoryId: 'ca_calcados',
    brandId: 'br_corre',
    cost: 190,
    price: 349,
    min: 5,
    ncm: '6404.11.00',
    variants: [
      { attrs: T('40'), stock: [4, 2, 3] },
      { attrs: T('41'), stock: [3, 3, 2] },
      { attrs: T('42'), stock: [1, 0, 3] },
      { attrs: T('43'), stock: [5, 2, 0] },
    ],
  },
  {
    name: 'Jeans Slim Azul',
    sku: 'JEA-0107',
    categoryId: 'ca_calcas',
    brandId: 'br_urban',
    cost: 85,
    price: 189.9,
    min: 8,
    ncm: '6203.42.00',
    variants: [
      { attrs: T('38'), stock: [3, 6, 0] },
      { attrs: T('40'), stock: [9, 7, 5] },
      { attrs: T('42'), stock: [6, 4, 6] },
    ],
  },
  {
    name: 'Boné Aba Curva',
    sku: 'BON-0045',
    categoryId: 'ca_acessorios',
    brandId: 'br_urban',
    cost: 18,
    price: 49.9,
    min: 10,
    ncm: '6505.00.19',
    variants: [
      { attrs: { Cor: 'Preto' }, stock: [0, 0, 0] },
      { attrs: { Cor: 'Azul' }, stock: [12, 8, 4] },
    ],
  },
  {
    name: 'Meia Esportiva Cano Médio (par)',
    sku: 'MEI-0220',
    categoryId: 'ca_acessorios',
    brandId: 'br_corre',
    cost: 6,
    price: 19.9,
    min: 50,
    ncm: '6115.95.00',
    variants: [{ attrs: {}, stock: [210, 120, 95] }],
  },
  {
    name: 'Jaqueta Corta-vento',
    sku: 'JAQ-0009',
    categoryId: 'ca_jaquetas',
    brandId: 'br_urban',
    cost: 120,
    price: 279,
    min: 6,
    ncm: '6201.30.00',
    variants: [
      { attrs: T('M'), stock: [10, 8, 6] },
      { attrs: T('G'), stock: [16, 9, 12] },
    ],
  },
  {
    name: 'Bermuda Moletom Cinza',
    sku: 'BER-0066',
    categoryId: 'ca_bermudas',
    brandId: 'br_propria',
    cost: 42,
    price: 99.9,
    min: 8,
    ncm: '6103.43.00',
    variants: [
      { attrs: T('M'), stock: [0, 0, 0] },
      { attrs: T('G'), stock: [6, 4, 3] },
    ],
  },
  {
    name: 'Mochila Urbana 20L',
    sku: 'MOC-0014',
    categoryId: 'ca_acessorios',
    brandId: 'br_urban',
    cost: 70,
    price: 159.9,
    min: 5,
    ncm: '4202.92.00',
    active: false,
    variants: [{ attrs: {}, stock: [22, 10, 8] }],
  },
  {
    name: 'Cinto Couro Marrom',
    sku: 'CIN-0008',
    categoryId: 'ca_acessorios',
    brandId: 'br_propria',
    cost: 16,
    price: 39.9,
    min: 6,
    ncm: '4203.30.00',
    variants: [{ attrs: T('M'), stock: [14, 9, 5] }],
  },
  {
    name: 'Camiseta Polo Piquet',
    sku: 'CAM-0020',
    categoryId: 'ca_camisetas',
    brandId: 'br_propria',
    cost: 38,
    price: 89.9,
    min: 8,
    ncm: '6105.10.00',
    variants: [
      { attrs: T('M'), stock: [20, 12, 9] },
      { attrs: T('G'), stock: [15, 10, 7] },
    ],
  },
];

export const products: Product[] = [];
/** variantId -> { storeId -> quantidade } */
export const variantStock = new Map<string, Record<string, number>>();

SEEDS.forEach((seed, i) => {
  const productId = `pr_${i + 1}`;
  const variants: ProductVariant[] = seed.variants.map((v, j) => {
    const variantId = `va_${i + 1}_${j + 1}`;
    const suffix = Object.values(v.attrs)
      .map((x) => x.slice(0, 3).toUpperCase())
      .join('-');
    const byStore: Record<string, number> = {
      st_centro: v.stock[0],
      st_shopping: v.stock[1],
      st_norte: v.stock[2],
    };
    variantStock.set(variantId, byStore);
    return {
      id: variantId,
      sku: suffix ? `${seed.sku}-${suffix}` : seed.sku,
      barcode: `789${String(1000000 + i * 100 + j).padStart(10, '0')}`,
      attributes: v.attrs,
      salePrice: null,
      stock: v.stock[0] + v.stock[1] + v.stock[2],
    };
  });
  products.push({
    id: productId,
    name: seed.name,
    description: `${seed.name} — linha ${seed.sku}.`,
    categoryId: seed.categoryId,
    brandId: seed.brandId,
    unit: 'UN',
    costPrice: seed.cost,
    salePrice: seed.price,
    minStock: seed.min,
    active: seed.active ?? true,
    images: [],
    fiscal: { ncm: seed.ncm, cfop: '5102' },
    variants,
    createdAt: isoDaysAgo(120, 10, 0),
    updatedAt: isoDaysAgo(10, 15, 30),
  });
});

export function variantLabel(variant: ProductVariant): string | null {
  const parts = Object.values(variant.attributes);
  return parts.length ? parts.join(' · ') : null;
}

export function stockOfVariant(variantId: string, storeId?: string): number {
  const byStore = variantStock.get(variantId) ?? {};
  if (storeId) return byStore[storeId] ?? 0;
  return Object.values(byStore).reduce((a, b) => a + b, 0);
}

export function productStock(product: Product): number {
  return product.variants.reduce((sum, v) => sum + stockOfVariant(v.id), 0);
}

export function findVariant(
  variantId: string,
): { product: Product; variant: ProductVariant } | null {
  for (const product of products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

export function refreshVariantStock(product: Product): void {
  for (const v of product.variants) v.stock = stockOfVariant(v.id);
}

/* ------------------------------ Movimentações ------------------------------ */

export const movements: StockMovement[] = [
  {
    id: 'mv_1',
    type: 'entry',
    description: 'Entrada NF 4521',
    reference: 'NF 4521',
    quantity: 120,
    storeId: 'st_centro',
    storeName: 'Loja Centro',
    createdAt: isoDaysAgo(0, 9, 12),
  },
  {
    id: 'mv_2',
    type: 'transfer_out',
    description: 'Transferência Centro → Shopping',
    reference: null,
    quantity: -10,
    storeId: 'st_centro',
    storeName: 'Loja Centro',
    createdAt: isoDaysAgo(0, 8, 40),
  },
  {
    id: 'mv_3',
    type: 'transfer_in',
    description: 'Transferência Centro → Shopping',
    reference: null,
    quantity: 10,
    storeId: 'st_shopping',
    storeName: 'Loja Shopping',
    createdAt: isoDaysAgo(0, 8, 40),
  },
  {
    id: 'mv_4',
    type: 'sale',
    description: 'Venda #10482',
    reference: '#10482',
    quantity: -2,
    storeId: 'st_centro',
    storeName: 'Loja Centro',
    createdAt: isoDaysAgo(1, 18, 3),
  },
  {
    id: 'mv_5',
    type: 'adjustment',
    description: 'Contagem de inventário',
    reference: null,
    quantity: -1,
    storeId: 'st_norte',
    storeName: 'Loja Norte',
    createdAt: isoDaysAgo(1, 11, 20),
  },
  {
    id: 'mv_6',
    type: 'return',
    description: 'Devolução #10431',
    reference: '#10431',
    quantity: 1,
    storeId: 'st_centro',
    storeName: 'Loja Centro',
    createdAt: isoDaysAgo(2, 15, 47),
  },
];

/* -------------------------------- Clientes -------------------------------- */

function customer(
  n: number,
  name: string,
  segment: Customer['segment'],
  spent: number,
  count: number,
  lastDaysAgo: number | null,
): Customer {
  const slug = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, '.');
  return {
    id: `cu_${n}`,
    name,
    email: `${slug}@email.com`,
    phone: `(92) 99100-${String(n).padStart(4, '0')}`,
    document: String(10000000000 + n * 7919).slice(0, 11),
    birthDate: null,
    address: null,
    segment,
    totalSpent: spent,
    purchaseCount: count,
    averageTicket: count ? Math.round((spent / count) * 100) / 100 : 0,
    lastPurchaseAt: lastDaysAgo === null ? null : isoDaysAgo(lastDaysAgo, 14, 5),
    cashbackBalance: segment === 'vip' ? 32.5 : segment === 'loyal' ? 12 : 0,
    loyaltyPoints: Math.round(spent / 2),
    createdAt: isoDaysAgo(400 - n * 20, 10, 0),
  };
}

export const customers: Customer[] = [
  customer(1, 'Maria Souza', 'vip', 2923.2, 18, 0),
  customer(2, 'João Pereira', 'loyal', 1480, 9, 0),
  customer(3, 'Ana Lima', 'loyal', 865.5, 6, 0),
  customer(4, 'Carlos Mota', 'new', 1240, 1, 0),
  customer(5, 'Paula Ramos', 'vip', 3310.9, 21, 1),
  customer(6, 'Rafael Dias', 'new', 538.7, 2, 1),
  customer(7, 'Luiza Prado', 'inactive', 412, 3, 85),
  customer(8, 'Marcos Vieira', 'loyal', 1097.3, 7, 7),
  customer(9, 'Beatriz Nunes', 'new', 189.9, 1, 3),
  customer(10, 'Felipe Araújo', 'inactive', 650, 4, 120),
];

/* --------------------------------- Vendas --------------------------------- */

export const SELLERS = [
  { id: 'u_ana', name: 'Ana' },
  { id: 'u_bruno', name: 'Bruno' },
  { id: 'u_camila', name: 'Camila' },
];

const rand = rng(42);
const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length)];
const METHODS: PaymentMethod[] = [
  'pix',
  'pix',
  'credit_card',
  'credit_card',
  'debit_card',
  'cash',
  'boleto',
];
const allVariants = products.flatMap((product) =>
  product.variants.map((variant) => ({ product, variant })),
);

export const sales: Sale[] = [];
let saleNumber = 10400;
const volume = [3, 4, 3, 5, 5, 7, 6]; // do dia mais antigo (6 dias atrás) até hoje

for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
  const count = volume[6 - daysAgo];
  for (let k = 0; k < count; k++) {
    const store = pick(STORES);
    const seller = pick(SELLERS);
    const buyer = rand() < 0.65 ? pick(customers) : null;
    const items: SaleItem[] = [];
    const lines = 1 + Math.floor(rand() * 3);
    for (let n = 0; n < lines; n++) {
      const { product, variant } = pick(allVariants);
      const quantity = 1 + Math.floor(rand() * 2);
      const unitPrice = variant.salePrice ?? product.salePrice;
      items.push({
        variantId: variant.id,
        productName: product.name,
        sku: variant.sku,
        quantity,
        unitPrice,
        discount: 0,
        total: Math.round(quantity * unitPrice * 100) / 100,
      });
    }
    const subtotal = Math.round(items.reduce((s, i) => s + i.total, 0) * 100) / 100;
    const discount = saleNumber % 5 === 0 ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
    const total = Math.round((subtotal - discount) * 100) / 100;
    const method = pick(METHODS);
    const createdAt =
      daysAgo === 0
        ? new Date(NOW.getTime() - (count - k) * 37 * 60000).toISOString()
        : isoDaysAgo(daysAgo, 9 + Math.floor(rand() * 10), Math.floor(rand() * 60));
    saleNumber += 1;
    sales.push({
      id: `sa_${saleNumber}`,
      number: `#${saleNumber}`,
      createdAt,
      storeId: store.id,
      storeName: store.name,
      registerName: 'Caixa 01',
      customer: buyer ? { id: buyer.id, name: buyer.name, document: buyer.document } : null,
      sellerId: seller.id,
      sellerName: seller.name,
      items,
      subtotal,
      discount,
      total,
      payments: [
        {
          method,
          amount: total,
          installments: method === 'credit_card' ? 1 + Math.floor(rand() * 3) : null,
        },
      ],
      status: method === 'boleto' ? 'pending' : daysAgo > 0 && k % 11 === 10 ? 'canceled' : 'paid',
      fiscalDocument: null,
    });
  }
}
sales.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export function nextSaleNumber(): string {
  saleNumber += 1;
  return `#${saleNumber}`;
}

/* --------------------------------- Financeiro --------------------------------- */

function entry(
  n: number,
  type: FinancialEntry['type'],
  description: string,
  category: string,
  counterparty: string | null,
  dueOffset: number,
  amount: number,
  paid = false,
): FinancialEntry {
  const dueDate = dateOffset(dueOffset);
  return {
    id: `fe_${n}`,
    type,
    description,
    category,
    counterparty,
    dueDate,
    amount,
    status: paid ? 'paid' : dueOffset < 0 ? 'overdue' : 'pending',
    paidAt: paid ? isoDaysAgo(Math.abs(dueOffset), 10, 0) : null,
    storeId: null,
  };
}

export const entries: FinancialEntry[] = [
  entry(
    1,
    'payable',
    'Fornecedor Têxtil Norte · NF 4521',
    'Compras',
    'Têxtil Norte Ltda',
    -1,
    8400,
  ),
  entry(2, 'payable', 'Aluguel Loja Centro', 'Despesa fixa', null, 3, 6500),
  entry(3, 'payable', 'Energia elétrica', 'Despesa fixa', null, 5, 1320),
  entry(4, 'payable', 'Folha de pagamento', 'Pessoal', null, 5, 9800),
  entry(5, 'payable', 'Fornecedor Calçados Sul · NF 887', 'Compras', 'Calçados Sul S.A.', 10, 4220),
  entry(6, 'payable', 'Internet e telefonia', 'Despesa fixa', null, 15, 480),
  entry(7, 'payable', 'Taxa de maquininha', 'Taxas', null, -2, 1140, true),
  entry(8, 'receivable', 'Cartão de crédito · repasse semanal', 'Vendas', null, 2, 14200),
  entry(9, 'receivable', 'Boleto · Carlos Mota (#10479)', 'Vendas', 'Carlos Mota', 6, 1240),
  entry(10, 'receivable', 'Cartão de crédito · repasse semanal', 'Vendas', null, 9, 15800),
  entry(11, 'receivable', 'Pix · fechamento do mês', 'Vendas', null, 12, 9680),
  entry(12, 'receivable', 'Cartão de débito · repasse', 'Vendas', null, -3, 5600, true),
];

/* --------------------------- Tenants, usuários, plataforma --------------------------- */

export const TENANT_CONFIGS: TenantConfig[] = [
  {
    id: 'tn_aurora',
    slug: 'modaaurora',
    domain: 'loja.modaaurora.com.br',
    plan: 'pro',
    branding: {
      displayName: 'Moda Aurora',
      logoUrl: null,
      primaryColor: '#1D4ED8',
      loginTitle: 'Sua loja inteira em um só lugar.',
      loginSubtitle:
        'Vendas, estoque, clientes e financeiro conectados, com a identidade da sua marca em cada tela.',
      loginHighlights: ['Frente de caixa', 'Controle de estoque', 'Relatórios em tempo real'],
    },
    modules: ['catalog', 'inventory', 'pos', 'sales', 'customers', 'finance', 'reports', 'loyalty'],
    currency: 'BRL',
    locale: 'pt-BR',
  },
  {
    id: 'tn_bompreco',
    slug: 'bompreco',
    domain: 'pdv.bompreco.com.br',
    plan: 'business',
    branding: {
      displayName: 'Bom Preço',
      logoUrl: null,
      primaryColor: '#0F766E',
      loginTitle: 'Mais agilidade no caixa, menos filas.',
      loginSubtitle: 'Gestão completa do seu supermercado em um só painel.',
      loginHighlights: ['PDV rápido', 'Estoque por loja', 'Fiscal integrado'],
    },
    modules: [
      'catalog',
      'inventory',
      'pos',
      'sales',
      'customers',
      'finance',
      'reports',
      'loyalty',
      'fiscal',
    ],
    currency: 'BRL',
    locale: 'pt-BR',
  },
];

const ALL_PERMISSIONS: Permission[] = [
  'dashboard:write',
  'products:write',
  'inventory:write',
  'pos:write',
  'sales:write',
  'customers:write',
  'finance:write',
  'reports:read',
  'settings:write',
];

export interface MockUser extends UserAccount {
  password: string;
  permissions: Permission[];
}

export const users: MockUser[] = [
  {
    id: 'u_gerente',
    name: 'Marina Costa',
    email: 'gerente@modaaurora.com.br',
    password: '123456',
    role: 'owner',
    active: true,
    storeIds: STORE_IDS,
    permissions: ALL_PERMISSIONS,
  },
  {
    id: 'u_caixa',
    name: 'Ana Ribeiro',
    email: 'caixa@modaaurora.com.br',
    password: '123456',
    role: 'cashier',
    active: true,
    storeIds: ['st_centro'],
    permissions: ['pos:write', 'sales:read', 'customers:read', 'products:read'],
  },
  {
    id: 'u_estoque',
    name: 'Bruno Lima',
    email: 'estoque@modaaurora.com.br',
    password: '123456',
    role: 'stock',
    active: true,
    storeIds: STORE_IDS,
    permissions: ['dashboard:read', 'products:write', 'inventory:write'],
  },
  {
    id: 'u_admin',
    name: 'Admin da Plataforma',
    email: 'admin@plataforma.com',
    password: '123456',
    role: 'platform_admin',
    active: true,
    storeIds: [],
    permissions: ['platform:write'],
  },
];

export const PLANS: Omit<PlanSummary, 'tenantsCount'>[] = [
  {
    key: 'start',
    name: 'Start',
    priceMonthly: 149,
    modules: ['catalog', 'inventory', 'pos', 'sales'],
    maxUsers: 5,
    maxStores: 1,
  },
  {
    key: 'pro',
    name: 'Pro',
    priceMonthly: 399,
    modules: ['catalog', 'inventory', 'pos', 'sales', 'customers', 'finance', 'reports', 'loyalty'],
    maxUsers: 20,
    maxStores: 5,
  },
  {
    key: 'business',
    name: 'Business',
    priceMonthly: 899,
    modules: [
      'catalog',
      'inventory',
      'pos',
      'sales',
      'customers',
      'finance',
      'reports',
      'loyalty',
      'fiscal',
      'ecommerce',
    ],
    maxUsers: 100,
    maxStores: 30,
  },
];

function tenant(
  n: number,
  companyName: string,
  domain: string,
  plan: TenantSummary['plan'],
  modules: TenantSummary['modules'],
  usersCount: number,
  status: TenantSummary['status'],
  color: string,
): TenantSummary {
  return {
    id: `tn_${n}`,
    companyName,
    domain,
    plan,
    modules,
    usersCount,
    status,
    primaryColor: color,
    createdAt: isoDaysAgo(30 * n, 12, 0),
  };
}

export const platformTenants: TenantSummary[] = [
  tenant(
    1,
    'Moda Aurora',
    'loja.modaaurora.com.br',
    'pro',
    ['catalog', 'inventory', 'pos', 'fiscal'],
    14,
    'active',
    '#B91C1C',
  ),
  tenant(
    2,
    'Supermercado Bom Preço',
    'pdv.bompreco.com.br',
    'business',
    ['catalog', 'inventory', 'pos', 'fiscal', 'loyalty'],
    42,
    'active',
    '#0F766E',
  ),
  tenant(
    3,
    'Calçados Passo Certo',
    'app.passocerto.com.br',
    'pro',
    ['catalog', 'inventory', 'pos'],
    9,
    'active',
    '#1D4ED8',
  ),
  tenant(
    4,
    'Casa & Cia',
    'gestao.casaecia.com.br',
    'start',
    ['catalog', 'pos'],
    3,
    'trial',
    '#7C3AED',
  ),
  tenant(
    5,
    'Farmácia Vida',
    'sistema.farmaciavida.com.br',
    'business',
    ['catalog', 'inventory', 'pos', 'fiscal'],
    21,
    'active',
    '#0F766E',
  ),
  tenant(
    6,
    'Papelaria Central',
    'loja.papelariacentral.com.br',
    'start',
    ['catalog', 'inventory', 'pos'],
    4,
    'past_due',
    '#D97706',
  ),
  tenant(
    7,
    'Pet Mania',
    'app.petmania.com.br',
    'pro',
    ['catalog', 'inventory', 'pos', 'ecommerce'],
    11,
    'active',
    '#0F172A',
  ),
];

/* --------------------------------- Configurações --------------------------------- */

export const company: CompanySettings = {
  legalName: 'Aurora Comércio de Vestuário Ltda',
  tradeName: 'Moda Aurora',
  document: '12345678000190',
  email: 'contato@modaaurora.com.br',
  phone: '(92) 3000-0000',
  address: {
    zipCode: '69010-000',
    street: 'Av. Eduardo Ribeiro',
    number: '100',
    complement: null,
    district: 'Centro',
    city: 'Manaus',
    state: 'AM',
  },
};

/* ------------------- Configurações avançadas e plataforma ------------------- */

export const storeSettings: StoreSetting[] = STORES.map((store, i) => ({
  ...store,
  phone: `(92) 3000-00${i + 1}0`,
  address: {
    zipCode: '69000-000',
    street: ['Av. Eduardo Ribeiro', 'Av. Djalma Batista', 'Av. Torquato Tapajós'][i],
    number: String(100 * (i + 1)),
    complement: null,
    district: ['Centro', 'Chapada', 'Flores'][i],
    city: 'Manaus',
    state: 'AM',
  },
}));

export const paymentMethodSettings: PaymentMethodSetting[] = [
  { method: 'cash', enabled: true, maxInstallments: 1, feePct: 0 },
  { method: 'pix', enabled: true, maxInstallments: 1, feePct: 0.99 },
  { method: 'credit_card', enabled: true, maxInstallments: 6, feePct: 3.49 },
  { method: 'debit_card', enabled: true, maxInstallments: 1, feePct: 1.89 },
  { method: 'boleto', enabled: false, maxInstallments: 1, feePct: 2.5 },
  { method: 'store_credit', enabled: true, maxInstallments: 1, feePct: 0 },
];

export const taxSettings: TaxSettings = {
  regime: 'simples',
  defaultNcm: '6109.10.00',
  defaultCfop: '5102',
  icmsPct: 18,
  pisPct: 0.65,
  cofinsPct: 3,
  issPct: 2,
  emitFiscalByDefault: false,
};

export const integrations: (IntegrationSetting & { apiKey: string | null })[] = [
  {
    key: 'fiscal',
    name: 'Emissor fiscal',
    description: 'Emissão de NF-e e NFC-e pelo provedor escolhido.',
    enabled: false,
    apiKey: null,
    apiKeyMasked: null,
  },
  {
    key: 'payments',
    name: 'Maquininha / gateway',
    description: 'Conciliação automática de cartão e Pix.',
    enabled: true,
    apiKey: 'live-key-a91f',
    apiKeyMasked: '••••a91f',
  },
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    description: 'Envio de cupons e avisos de pedido aos clientes.',
    enabled: false,
    apiKey: null,
    apiKeyMasked: null,
  },
  {
    key: 'ecommerce',
    name: 'E-commerce',
    description: 'Sincroniza catálogo e estoque com a loja virtual.',
    enabled: false,
    apiKey: null,
    apiKeyMasked: null,
  },
  {
    key: 'accounting',
    name: 'Contabilidade',
    description: 'Exporta lançamentos e notas para o escritório contábil.',
    enabled: true,
    apiKey: 'acc-77c2',
    apiKeyMasked: '••••77c2',
  },
];

export const defaultBranding: DefaultBranding = {
  primaryColor: '#1D4ED8',
  loginTitle: 'Sua loja inteira em um só lugar.',
  loginSubtitle:
    'Vendas, estoque, clientes e financeiro conectados, com a identidade da sua marca em cada tela.',
  loginHighlights: ['Frente de caixa', 'Controle de estoque', 'Relatórios em tempo real'],
};

export const invoices: Invoice[] = [];
export const auditLogs: AuditLog[] = [];
export const tickets: SupportTicket[] = [];

/** Preenche faturas, logs e chamados a partir dos tenants (roda uma vez ao carregar o módulo). */
(function seedPlatform() {
  const ACTIONS = [
    ['Marina Costa', 'user.login', 'gerente@modaaurora.com.br'],
    ['Admin Plataforma', 'tenant.created', 'Pet Mania'],
    ['Admin Plataforma', 'plan.changed', 'Casa & Cia → Start'],
    ['Ana Ribeiro', 'sale.canceled', 'Pedido #10476'],
    ['Admin Plataforma', 'tenant.suspended', 'Papelaria Central'],
    ['Bruno Lima', 'stock.adjusted', 'Tênis Corrida Pro 42'],
    ['Marina Costa', 'branding.updated', 'Moda Aurora'],
    ['Admin Plataforma', 'user.login', 'admin@plataforma.com'],
    ['Camila Prado', 'user.created', 'caixa2@bompreco.com.br'],
    ['Admin Plataforma', 'invoice.issued', 'Faturas de dezembro'],
  ];
  for (let i = 0; i < 24; i++) {
    const [actor, action, target] = ACTIONS[i % ACTIONS.length];
    auditLogs.push({
      id: `lg_${i + 1}`,
      at: isoDaysAgo(Math.floor(i / 4), 8 + (i % 10), (i * 7) % 60),
      actor,
      action,
      target,
      ip: `187.45.${10 + (i % 20)}.${20 + i}`,
    });
  }
  const subjects = [
    ['Não consigo emitir NFC-e', 'high'],
    ['Como cadastrar nova filial?', 'low'],
    ['Maquininha não concilia no financeiro', 'normal'],
    ['Importação de planilha falhou', 'normal'],
    ['Trocar cor da marca não atualiza o login', 'low'],
    ['Usuário bloqueado após troca de senha', 'high'],
  ] as const;
  subjects.forEach(([subject, priority], i) => {
    tickets.push({
      id: `tk_${i + 1}`,
      subject,
      companyName: platformTenants[i % platformTenants.length].companyName,
      priority,
      status: i % 3 === 0 ? 'open' : i % 3 === 1 ? 'in_progress' : 'resolved',
      createdAt: isoDaysAgo(i, 10, 15),
    });
  });
  platformTenants.forEach((t, i) => {
    const price = PLANS.find((p) => p.key === t.plan)?.priceMonthly ?? 0;
    for (let m = 0; m < 3; m++) {
      const overdue = t.status === 'past_due' && m === 0;
      invoices.push({
        id: `in_${i + 1}_${m + 1}`,
        tenantId: t.id,
        companyName: t.companyName,
        reference: monthRef(m),
        amount: price,
        dueDate: dateOffset(10 - m * 30),
        status: overdue ? 'overdue' : m === 0 && t.status !== 'trial' ? 'open' : 'paid',
      });
    }
  });
})();

function monthRef(monthsAgo: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

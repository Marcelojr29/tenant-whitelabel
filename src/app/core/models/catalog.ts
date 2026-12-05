import type { Id, IsoDateTime, Money, PageQuery } from './common';

export type ProductStatus = 'active' | 'inactive' | 'out_of_stock';
export type UnitOfMeasure = 'UN' | 'KG' | 'L' | 'M' | 'CX' | 'PAR';

export interface Category {
  id: Id;
  name: string;
  parentId: Id | null;
}

export interface Brand {
  id: Id;
  name: string;
}

export interface ProductFiscalData {
  /** NCM com pontos, ex.: '6109.10.00' */
  ncm: string;
  cfop: string;
}

export interface ProductVariant {
  id: Id;
  sku: string;
  barcode: string | null;
  /** Atributos livres da variação, ex.: { Tamanho: 'M', Cor: 'Preta' } */
  attributes: Record<string, string>;
  /** Preço próprio da variação; null herda o preço do produto. */
  salePrice: Money | null;
  /** Estoque total (todas as lojas). */
  stock: number;
}

/** Item das listagens: GET /products */
export interface ProductListItem {
  id: Id;
  name: string;
  sku: string;
  categoryName: string;
  salePrice: Money;
  stock: number;
  minStock: number;
  status: ProductStatus;
  thumbnailUrl: string | null;
}

/** Detalhe: GET /products/:id */
export interface Product {
  id: Id;
  name: string;
  description: string;
  categoryId: Id;
  brandId: Id | null;
  unit: UnitOfMeasure;
  costPrice: Money;
  salePrice: Money;
  minStock: number;
  active: boolean;
  images: string[];
  fiscal: ProductFiscalData;
  variants: ProductVariant[];
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface VariantInput {
  /** Presente ao editar uma variação existente. */
  id?: Id;
  sku: string;
  barcode: string | null;
  attributes: Record<string, string>;
  salePrice: Money | null;
  /** Estoque inicial; só considerado na criação. */
  initialStock?: number;
}

/** Corpo de POST /products e PUT /products/:id */
export interface ProductInput {
  name: string;
  description: string;
  categoryId: Id;
  brandId: Id | null;
  unit: UnitOfMeasure;
  costPrice: Money;
  salePrice: Money;
  minStock: number;
  active: boolean;
  images: string[];
  fiscal: ProductFiscalData;
  variants: VariantInput[];
}

/** Query de GET /products */
export interface ProductListQuery extends PageQuery {
  categoryId?: Id;
  status?: ProductStatus;
}

/** GET /products/counts — contadores dos chips de filtro. */
export interface ProductStatusCounts {
  all: number;
  active: number;
  outOfStock: number;
  inactive: number;
}

/** PATCH /products/:id/status */
export interface ProductStatusRequest {
  active: boolean;
}

/** Resposta de POST /products/images (multipart/form-data, campo 'file'). */
export interface ProductImageUploadResponse {
  url: string;
}

/** Erro de uma linha na importação de planilha. */
export interface ProductImportLineError {
  /** Número da linha no arquivo (cabeçalho = 1). */
  line: number;
  message: string;
}

/**
 * Resposta de POST /products/import (multipart/form-data, campo 'file', CSV UTF-8 separado por vírgula ou ponto e vírgula).
 * Colunas: nome, sku, categoria, custo, preco, estoque, codigo_barras, tamanho, cor.
 */
export interface ProductImportResult {
  imported: number;
  skipped: number;
  errors: ProductImportLineError[];
}

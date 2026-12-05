/** Identificador de qualquer entidade (UUID ou string opaca gerada pela API). */
export type Id = string;

/** Valor monetário: número decimal em reais (BRL) com 2 casas. Ex.: 59.9 */
export type Money = number;

/** Data e hora em ISO 8601, UTC. Ex.: '2026-12-05T17:05:00Z' */
export type IsoDateTime = string;

/** Data sem hora: 'YYYY-MM-DD' */
export type IsoDate = string;

/** Envelope de toda listagem paginada. `page` começa em 1. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Query string comum a listagens. */
export interface PageQuery {
  page?: number;
  pageSize?: number;
  /** Busca textual livre. */
  q?: string;
  /** Campo de ordenação, ex.: 'name'. */
  sort?: string;
  order?: 'asc' | 'desc';
}

/** Corpo de erro devolvido pela API em respostas 4xx/5xx. */
export interface ApiErrorBody {
  /** Código estável para o front tratar, ex.: 'VALIDATION_ERROR', 'INVALID_CREDENTIALS'. */
  code: string;
  /** Mensagem legível, já em português. */
  message: string;
  /** Erros de validação por campo: { email: ['E-mail inválido'] }. */
  details?: Record<string, string[]>;
}

/** Erro normalizado pelo front (corpo + status HTTP). */
export interface ApiError extends ApiErrorBody {
  status: number;
}

/** Filtros de período usados por relatórios e listagens. */
export interface DateRangeQuery {
  from?: IsoDate;
  to?: IsoDate;
  storeId?: Id;
}

export interface Address {
  zipCode: string;
  street: string;
  number: string;
  complement: string | null;
  district: string;
  city: string;
  /** UF, ex.: 'AM' */
  state: string;
}

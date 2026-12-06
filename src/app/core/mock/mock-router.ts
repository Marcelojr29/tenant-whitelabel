export class MockError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

/** Atalho para erro de validação 422 no formato ApiErrorBody. */
export function validationError(
  details: Record<string, string[]>,
  message = 'Dados inválidos.',
): never {
  throw new MockError(422, 'VALIDATION_ERROR', message, details);
}

export class MockQuery {
  constructor(private readonly raw: URLSearchParams) {}

  str(key: string): string | undefined {
    const value = this.raw.get(key);
    return value === null || value === '' ? undefined : value;
  }

  num(key: string): number | undefined {
    const value = this.str(key);
    return value === undefined || Number.isNaN(Number(value)) ? undefined : Number(value);
  }
}

export interface MockRequest {
  method: string;
  path: string;
  params: Record<string, string>;
  query: MockQuery;
  body: unknown;
  /** Bearer token enviado pelo front (null se ausente). */
  token: string | null;
}

export type MockHandler = (req: MockRequest) => unknown;

interface Route {
  method: string;
  regex: RegExp;
  keys: string[];
  handler: MockHandler;
  isPublic: boolean;
}

export class MockRouter {
  private readonly routes: Route[] = [];

  add(method: string, pattern: string, handler: MockHandler, isPublic = false): this {
    const keys: string[] = [];
    const source = pattern.replace(/:([A-Za-z]+)/g, (_match, key: string) => {
      keys.push(key);
      return '([^/]+)';
    });
    this.routes.push({ method, regex: new RegExp(`^${source}$`), keys, handler, isPublic });
    return this;
  }

  get(pattern: string, handler: MockHandler, isPublic = false) {
    return this.add('GET', pattern, handler, isPublic);
  }
  post(pattern: string, handler: MockHandler, isPublic = false) {
    return this.add('POST', pattern, handler, isPublic);
  }
  put(pattern: string, handler: MockHandler) {
    return this.add('PUT', pattern, handler);
  }
  patch(pattern: string, handler: MockHandler) {
    return this.add('PATCH', pattern, handler);
  }
  delete(pattern: string, handler: MockHandler) {
    return this.add('DELETE', pattern, handler);
  }

  match(method: string, path: string): { route: Route; params: Record<string, string> } | null {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const m = route.regex.exec(path);
      if (!m) continue;
      const params: Record<string, string> = {};
      route.keys.forEach((key, i) => (params[key] = decodeURIComponent(m[i + 1])));
      return { route, params };
    }
    return null;
  }
}

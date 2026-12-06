import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '@env/environment';
import { mockBackendInterceptor } from './mock-backend.interceptor';

/** Garante que o contrato dos mocks (login, produtos, checkout) continua coerente com os modelos. */
describe('mock backend', () => {
  let http: HttpClient;
  const base = environment.apiUrl;
  const original = { useMocks: environment.useMocks, mockLatencyMs: environment.mockLatencyMs };

  beforeEach(() => {
    Object.assign(environment, { useMocks: true, mockLatencyMs: 0 });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([mockBackendInterceptor]))],
    });
    http = TestBed.inject(HttpClient);
  });

  afterEach(() => Object.assign(environment, original));

  const login = () =>
    firstValueFrom(
      http.post<{ accessToken: string }>(`${base}/auth/login`, {
        email: 'gerente@modaaurora.com.br',
        password: '123456',
      }),
    );
  const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

  it('resolves the tenant config by host (public route)', async () => {
    const config = await firstValueFrom(
      http.get<{ branding: { primaryColor: string } }>(`${base}/tenant/config`, {
        params: { host: 'loja.modaaurora.com.br' },
      }),
    );
    expect(config.branding.primaryColor).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('rejects wrong credentials with 401 INVALID_CREDENTIALS', async () => {
    await expect(
      firstValueFrom(http.post(`${base}/auth/login`, { email: 'x@y.com', password: 'nope' })),
    ).rejects.toMatchObject({
      status: 401,
      error: { code: 'INVALID_CREDENTIALS' },
    });
  });

  it('requires a token on protected routes', async () => {
    await expect(firstValueFrom(http.get(`${base}/products`))).rejects.toMatchObject({
      status: 401,
    });
  });

  it('lists products as a paginated envelope', async () => {
    const { accessToken } = await login();
    const page = await firstValueFrom(
      http.get<{ items: unknown[]; total: number; page: number; pageSize: number }>(
        `${base}/products`,
        { ...auth(accessToken), params: { pageSize: 5 } },
      ),
    );
    expect(page.items.length).toBeLessThanOrEqual(5);
    expect(page.total).toBeGreaterThan(0);
    expect(page.page).toBe(1);
  });

  it('validates the product payload with 422 + field details', async () => {
    const { accessToken } = await login();
    await expect(
      firstValueFrom(
        http.post(`${base}/products`, { name: '', salePrice: 0, variants: [] }, auth(accessToken)),
      ),
    ).rejects.toMatchObject({
      status: 422,
      error: { code: 'VALIDATION_ERROR', details: { name: expect.any(Array) } },
    });
  });

  it('serves the extra reports (period, margin, turnover) and commissions', async () => {
    const { accessToken } = await login();
    const opts = { ...auth(accessToken), params: { from: '2020-01-01', to: '2099-12-31' } };
    const period = await firstValueFrom(
      http.get<{ date: string; revenue: number }[]>(`${base}/reports/sales-by-period`, opts),
    );
    expect(Array.isArray(period)).toBe(true);
    const margin = await firstValueFrom(
      http.get<{ marginPct: number }[]>(`${base}/reports/margin`, opts),
    );
    expect(margin.length).toBeGreaterThan(0);
    const turnover = await firstValueFrom(
      http.get<unknown[]>(`${base}/reports/stock-turnover`, opts),
    );
    expect(Array.isArray(turnover)).toBe(true);
    const commissions = await firstValueFrom(
      http.get<{ commission: number }[]>(`${base}/finance/commissions`, opts),
    );
    expect(commissions.every((c) => c.commission >= 0)).toBe(true);
  });

  it('manages stores, payment methods, taxes and integrations in settings', async () => {
    const { accessToken } = await login();
    const created = await firstValueFrom(
      http.post<{ id: string; name: string }>(
        `${base}/settings/stores`,
        { name: 'Loja Teste', code: 'TST', active: true, phone: null, address: null },
        auth(accessToken),
      ),
    );
    const stores = await firstValueFrom(
      http.get<{ id: string }[]>(`${base}/settings/stores`, auth(accessToken)),
    );
    expect(stores.some((s) => s.id === created.id)).toBe(true);

    const methods = await firstValueFrom(
      http.get<{ method: string; enabled: boolean }[]>(
        `${base}/settings/payment-methods`,
        auth(accessToken),
      ),
    );
    expect(methods.some((m) => m.method === 'pix')).toBe(true);

    const taxes = await firstValueFrom(
      http.get<{ regime: string }>(`${base}/settings/taxes`, auth(accessToken)),
    );
    expect(['simples', 'presumido', 'real']).toContain(taxes.regime);

    const integrations = await firstValueFrom(
      http.get<{ key: string }[]>(`${base}/settings/integrations`, auth(accessToken)),
    );
    const updated = await firstValueFrom(
      http.put<{ enabled: boolean; apiKeyMasked: string | null }>(
        `${base}/settings/integrations/${integrations[0].key}`,
        { enabled: true, apiKey: 'abc12345' },
        auth(accessToken),
      ),
    );
    expect(updated.enabled).toBe(true);
    expect(updated.apiKeyMasked).toContain('2345');
  });

  it('serves the platform admin areas (plans, invoices, audit logs, tickets, default branding)', async () => {
    const { accessToken } = await firstValueFrom(
      http.post<{ accessToken: string }>(`${base}/auth/login`, {
        email: 'admin@plataforma.com',
        password: '123456',
      }),
    );
    const plans = await firstValueFrom(
      http.get<{ tenantsCount: number }[]>(`${base}/platform/plans`, auth(accessToken)),
    );
    expect(plans.length).toBeGreaterThan(0);
    for (const path of ['invoices', 'audit-logs', 'tickets']) {
      const page = await firstValueFrom(
        http.get<{ items: unknown[]; total: number }>(
          `${base}/platform/${path}`,
          auth(accessToken),
        ),
      );
      expect(page.total).toBeGreaterThan(0);
    }
    const branding = await firstValueFrom(
      http.get<{ primaryColor: string }>(`${base}/platform/default-branding`, auth(accessToken)),
    );
    expect(branding.primaryColor).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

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
});

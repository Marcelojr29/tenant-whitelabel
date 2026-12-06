import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TenantService } from '@core/tenant/tenant.service';
import { App } from './app';

function setup(config: unknown) {
  const tenant = { config: signal(config), loadError: signal<string | null>(null) };
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      { provide: TenantService, useValue: tenant },
    ],
  });
  return TestBed.createComponent(App);
}

describe('App', () => {
  it('should create the app', () => {
    expect(setup(null).componentInstance).toBeTruthy();
  });

  it('shows the "tenant not found" screen while there is no tenant config', async () => {
    const fixture = setup(null);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain(
      'Loja não encontrada',
    );
  });

  it('renders the app (no error screen) once the tenant is resolved', async () => {
    const fixture = setup({ id: 'tn_1' });
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')).toBeNull();
  });
});

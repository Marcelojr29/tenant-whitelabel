import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';
import { TenantApi } from '@core/api/tenant.api';
import { errorMessage } from '@core/http/api-error';
import type { ModuleKey, TenantBranding, TenantConfig } from '@core/models';

export const DEFAULT_BRANDING: TenantBranding = {
  displayName: 'Sistema de Gestão',
  logoUrl: null,
  primaryColor: '#1D4ED8',
  loginTitle: 'Sua loja inteira em um só lugar.',
  loginSubtitle: 'Vendas, estoque, clientes e financeiro conectados.',
  loginHighlights: [],
};

/** Escolhe branco ou escuro para texto sobre a cor primária (contraste WCAG). */
export function readableTextColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum =
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255);
  return lum > 0.5 ? '#0f172a' : '#ffffff';
}

/**
 * Fonte única da verdade sobre "qual loja/tenant é esta".
 * É carregado antes do app renderizar (provideAppInitializer) a partir do domínio acessado.
 */
@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly api = inject(TenantApi);
  private readonly doc = inject(DOCUMENT);

  private readonly _config = signal<TenantConfig | null>(null);
  readonly config = this._config.asReadonly();
  readonly branding = computed(() => this._config()?.branding ?? DEFAULT_BRANDING);
  readonly modules = computed(() => new Set<ModuleKey>(this._config()?.modules ?? []));
  readonly loadError = signal<string | null>(null);

  hasModule(key: ModuleKey): boolean {
    return this.modules().has(key);
  }

  /** Busca a configuração do tenant pelo hostname e aplica o tema. */
  async load(): Promise<void> {
    try {
      const config = await firstValueFrom(this.api.getConfig(this.resolveHost()));
      this._config.set(config);
      this.applyBranding(config.branding);
    } catch (error) {
      this.loadError.set(errorMessage(error));
      this.applyBranding(DEFAULT_BRANDING);
    }
  }

  /** Atualiza a marca em memória (usado após salvar em Configurações e na pré-visualização). */
  setBranding(branding: TenantBranding) {
    this._config.update((c) => (c ? { ...c, branding } : c));
    this.applyBranding(branding);
  }

  setModules(modules: ModuleKey[]) {
    this._config.update((c) => (c ? { ...c, modules } : c));
  }

  /** Aplica cor/título da marca no documento. Também usado para pré-visualizar sem salvar. */
  applyBranding(branding: TenantBranding) {
    const root = this.doc.documentElement.style;
    root.setProperty('--color-primary', branding.primaryColor);
    root.setProperty('--color-primary-fg', readableTextColor(branding.primaryColor));
    this.doc.title = branding.displayName;
  }

  private resolveHost(): string {
    const host = this.doc.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    return isLocal && environment.devTenantHost ? environment.devTenantHost : host;
  }
}

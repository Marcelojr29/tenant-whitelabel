import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormField, form, pattern, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { TenantBranding } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { TenantService, readableTextColor } from '@core/tenant/tenant.service';
import { fieldError } from '@shared/forms';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { Field, UiInput } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';

interface BrandingModel {
  displayName: string;
  domain: string;
  primaryColor: string;
  loginTitle: string;
  loginSubtitle: string;
  highlight1: string;
  highlight2: string;
  highlight3: string;
}

/** Marca do tenant: nome, domínio, cor, logo e textos do login, com pré-visualização ao vivo. */
@Component({
  selector: 'twl-branding-tab',
  imports: [FormField, Card, Field, UiInput, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <ui-card title="Identidade visual">
        <form class="grid gap-4 sm:grid-cols-2" novalidate (submit)="onSubmit($event)">
          <ui-field label="Nome de exibição" forId="displayName" [error]="err(f.displayName)"
            ><input uiInput id="displayName" [formField]="f.displayName"
          /></ui-field>
          <ui-field
            label="Domínio"
            forId="domain"
            hint="Endereço em que a loja é acessada."
            [error]="err(f.domain)"
            ><input uiInput id="domain" [formField]="f.domain"
          /></ui-field>

          <ui-field label="Cor primária" forId="primaryColor" [error]="err(f.primaryColor)">
            <div class="flex items-center gap-2">
              <input
                type="color"
                aria-label="Selecionar cor"
                class="h-11 w-14 cursor-pointer rounded-[10px] border border-field bg-surface p-1"
                [value]="model().primaryColor"
                (input)="setColor($any($event.target).value)"
              />
              <input uiInput id="primaryColor" [formField]="f.primaryColor" />
            </div>
          </ui-field>

          <ui-field label="Logo" forId="logo" hint="PNG ou SVG, fundo transparente.">
            <div class="flex items-center gap-3">
              @if (logoUrl()) {
                <img
                  [src]="logoUrl()"
                  alt="Logo atual"
                  class="h-11 max-w-24 rounded border border-line object-contain"
                />
              }
              <label
                class="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-line-strong px-3 text-sm font-medium hover:bg-canvas"
              >
                <ui-icon name="upload" [size]="16" />
                {{ uploading() ? 'Enviando…' : 'Enviar logo' }}
                <input
                  id="logo"
                  type="file"
                  accept="image/*"
                  class="sr-only"
                  (change)="onLogo($event)"
                />
              </label>
            </div>
          </ui-field>

          <ui-field
            class="sm:col-span-2"
            label="Título do login"
            forId="loginTitle"
            [error]="err(f.loginTitle)"
            ><input uiInput id="loginTitle" [formField]="f.loginTitle"
          /></ui-field>
          <ui-field class="sm:col-span-2" label="Subtítulo do login" forId="loginSubtitle"
            ><input uiInput id="loginSubtitle" [formField]="f.loginSubtitle"
          /></ui-field>
          <ui-field label="Destaque 1" forId="h1" [optional]="true"
            ><input uiInput id="h1" [formField]="f.highlight1"
          /></ui-field>
          <ui-field label="Destaque 2" forId="h2" [optional]="true"
            ><input uiInput id="h2" [formField]="f.highlight2"
          /></ui-field>
          <ui-field label="Destaque 3" forId="h3" [optional]="true"
            ><input uiInput id="h3" [formField]="f.highlight3"
          /></ui-field>

          <div class="flex justify-end sm:col-span-2">
            <button uiButton type="submit" [disabled]="f().submitting()">Salvar marca</button>
          </div>
        </form>
      </ui-card>

      <ui-card title="Pré-visualização do login" class="h-fit">
        <div class="overflow-hidden rounded-xl border border-line">
          <div class="p-5" [style.background]="model().primaryColor" [style.color]="textColor()">
            <p class="m-0 text-sm font-bold">{{ model().displayName || 'Sua marca' }}</p>
            <p class="m-0 mt-6 text-xl leading-tight font-bold">
              {{ model().loginTitle || 'Título do login' }}
            </p>
            <p class="m-0 mt-1.5 text-xs opacity-85">{{ model().loginSubtitle }}</p>
          </div>
          <div class="flex items-center justify-between gap-3 p-4 text-xs text-muted">
            <span>Botões e links usarão esta cor.</span>
            <span
              class="rounded-lg px-3 py-1.5 text-xs font-semibold"
              [style.background]="model().primaryColor"
              [style.color]="textColor()"
              >Entrar</span
            >
          </div>
        </div>
      </ui-card>
    </div>
  `,
})
export class BrandingTab {
  private readonly api = inject(SettingsApi);
  private readonly tenant = inject(TenantService);
  private readonly toast = inject(ToastService);
  protected readonly err = fieldError;

  private readonly current = rxResource({ stream: () => this.api.branding() });
  protected readonly model = signal<BrandingModel>({
    displayName: '',
    domain: '',
    primaryColor: '#1D4ED8',
    loginTitle: '',
    loginSubtitle: '',
    highlight1: '',
    highlight2: '',
    highlight3: '',
  });
  protected readonly logoUrl = signal<string | null>(null);
  protected readonly uploading = signal(false);
  protected readonly textColor = () => readableTextColor(this.model().primaryColor);

  protected readonly f = form(this.model, (p) => {
    required(p.displayName, { message: 'Informe o nome de exibição.' });
    required(p.domain, { message: 'Informe o domínio.' });
    required(p.loginTitle, { message: 'Informe o título do login.' });
    pattern(p.primaryColor, /^#[0-9a-fA-F]{6}$/, { message: 'Use o formato #RRGGBB.' });
  });

  /** Marca salva (para desfazer a pré-visualização se o usuário sair sem salvar). */
  private saved: TenantBranding = this.tenant.branding();

  constructor() {
    effect(() => {
      const b = this.current.value();
      if (!b) return;
      this.saved = {
        displayName: b.displayName,
        logoUrl: b.logoUrl,
        primaryColor: b.primaryColor,
        loginTitle: b.loginTitle,
        loginSubtitle: b.loginSubtitle,
        loginHighlights: b.loginHighlights,
      };
      this.logoUrl.set(b.logoUrl);
      this.model.set({
        displayName: b.displayName,
        domain: b.domain,
        primaryColor: b.primaryColor,
        loginTitle: b.loginTitle,
        loginSubtitle: b.loginSubtitle,
        highlight1: b.loginHighlights[0] ?? '',
        highlight2: b.loginHighlights[1] ?? '',
        highlight3: b.loginHighlights[2] ?? '',
      });
    });

    // Pré-visualiza a cor no sistema inteiro enquanto o usuário edita.
    effect(() => {
      const color = this.model().primaryColor;
      if (/^#[0-9a-fA-F]{6}$/.test(color))
        this.tenant.applyBranding({
          ...this.saved,
          primaryColor: color,
          displayName: this.model().displayName || this.saved.displayName,
        });
    });

    inject(DestroyRef).onDestroy(() => this.tenant.applyBranding(this.tenant.branding()));
  }

  protected setColor(value: string) {
    this.model.update((m) => ({ ...m, primaryColor: value.toUpperCase() }));
  }

  protected async onLogo(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.uploading.set(true);
    try {
      const res = await firstValueFrom(this.api.uploadLogo(file));
      this.logoUrl.set(res.url);
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.uploading.set(false);
    }
  }

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const m = this.model();
      const loginHighlights = [m.highlight1, m.highlight2, m.highlight3]
        .map((h) => h.trim())
        .filter(Boolean);
      try {
        const res = await firstValueFrom(
          this.api.updateBranding({
            displayName: m.displayName.trim(),
            logoUrl: this.logoUrl(),
            primaryColor: m.primaryColor,
            domain: m.domain.trim(),
            loginTitle: m.loginTitle.trim(),
            loginSubtitle: m.loginSubtitle.trim(),
            loginHighlights,
          }),
        );
        const branding: TenantBranding = {
          displayName: res.displayName,
          logoUrl: res.logoUrl,
          primaryColor: res.primaryColor,
          loginTitle: res.loginTitle,
          loginSubtitle: res.loginSubtitle,
          loginHighlights: res.loginHighlights,
        };
        this.saved = branding;
        this.tenant.setBranding(branding);
        this.toast.success('Marca atualizada.');
      } catch (error) {
        this.toast.error(errorMessage(error));
      }
      return undefined;
    });
  }
}

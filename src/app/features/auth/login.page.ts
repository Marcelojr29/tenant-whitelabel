import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField, email, form, required, submit } from '@angular/forms/signals';
import { environment } from '@env/environment';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '@core/api/auth.api';
import { AuthService, homePathFor } from '@core/auth/auth.service';
import { errorMessage } from '@core/http/api-error';
import { ToastService } from '@core/notifications/toast.service';
import { fieldError } from '@shared/forms';
import { Button } from '@shared/ui/button';
import { Field, UiInput } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';

@Component({
  selector: 'twl-login-page',
  imports: [FormField, Field, UiInput, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!forgotMode()) {
      <h2 class="m-0 text-[28px] font-bold tracking-tight">Entrar</h2>
      <p class="m-0 mt-1.5 mb-7 text-sm text-muted">Acesse sua conta para continuar.</p>

      <form class="flex flex-col gap-4" novalidate (submit)="onSubmit($event)">
        <ui-field label="E-mail" forId="email" [error]="err(loginForm.email)">
          <input
            uiInput
            id="email"
            type="email"
            autocomplete="username"
            placeholder="voce@empresa.com.br"
            [formField]="loginForm.email"
          />
        </ui-field>

        <ui-field label="Senha" forId="password" [error]="err(loginForm.password)">
          <input
            uiInput
            id="password"
            type="password"
            autocomplete="current-password"
            placeholder="Sua senha"
            [formField]="loginForm.password"
          />
        </ui-field>

        <div class="flex items-center justify-between text-[13px]">
          <label class="flex cursor-pointer items-center gap-2 text-ink-2">
            <input
              type="checkbox"
              class="h-4 w-4 accent-[var(--color-primary)]"
              [formField]="loginForm.rememberMe"
            />
            Manter conectado
          </label>
          <button
            type="button"
            class="font-medium text-primary hover:underline"
            (click)="forgotMode.set(true)"
          >
            Esqueci a senha
          </button>
        </div>

        @if (formError()) {
          <p class="m-0 rounded-lg bg-danger-bg px-3 py-2 text-[13px] text-danger-fg" role="alert">
            {{ formError() }}
          </p>
        }

        <button uiButton size="lg" block type="submit" [disabled]="loginForm().submitting()">
          {{ loginForm().submitting() ? 'Entrando…' : 'Entrar' }}
        </button>
      </form>

      @if (hint) {
        <aside
          class="mt-6 rounded-lg border border-dashed border-line-strong p-3 text-xs text-muted"
        >
          <p class="m-0 mb-1 font-semibold text-ink-2">
            Ambiente de demonstração (dados fictícios)
          </p>
          <p class="m-0">
            gerente&#64;modaaurora.com.br · caixa&#64;modaaurora.com.br ·
            estoque&#64;modaaurora.com.br · admin&#64;plataforma.com
          </p>
          <p class="m-0">Senha: 123456</p>
        </aside>
      }
    } @else {
      <button
        type="button"
        class="mb-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 hover:text-ink"
        (click)="forgotMode.set(false)"
      >
        <ui-icon name="arrow-left" [size]="16" /> Voltar
      </button>
      <h2 class="m-0 text-[28px] font-bold tracking-tight">Recuperar senha</h2>
      <p class="m-0 mt-1.5 mb-7 text-sm text-muted">
        Enviaremos um link de redefinição para o seu e-mail.
      </p>

      <form class="flex flex-col gap-4" novalidate (submit)="onForgot($event)">
        <ui-field label="E-mail" forId="forgot-email" [error]="err(forgotForm.email)">
          <input uiInput id="forgot-email" type="email" [formField]="forgotForm.email" />
        </ui-field>
        <button uiButton size="lg" block type="submit" [disabled]="forgotForm().submitting()">
          Enviar link
        </button>
      </form>
    }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly authApi = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** Query param ?returnUrl= (via withComponentInputBinding). */
  readonly returnUrl = input<string>();

  protected readonly hint = environment.useMocks;
  protected readonly forgotMode = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly err = fieldError;

  private readonly loginModel = signal({ email: '', password: '', rememberMe: false });
  protected readonly loginForm = form(this.loginModel, (p) => {
    required(p.email, { message: 'Informe seu e-mail.' });
    email(p.email, { message: 'Informe um e-mail válido.' });
    required(p.password, { message: 'Informe sua senha.' });
  });

  private readonly forgotModel = signal({ email: '' });
  protected readonly forgotForm = form(this.forgotModel, (p) => {
    required(p.email, { message: 'Informe seu e-mail.' });
    email(p.email, { message: 'Informe um e-mail válido.' });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    this.formError.set(null);
    void submit(this.loginForm, async () => {
      try {
        const res = await firstValueFrom(this.auth.login(this.loginModel()));
        const target = this.returnUrl();
        await this.router.navigateByUrl(target?.startsWith('/') ? target : homePathFor(res.user));
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }

  protected onForgot(event: Event) {
    event.preventDefault();
    void submit(this.forgotForm, async () => {
      try {
        await firstValueFrom(this.authApi.forgotPassword({ email: this.forgotModel().email }));
        this.toast.success('Se o e-mail estiver cadastrado, você receberá o link em instantes.');
        this.forgotMode.set(false);
      } catch (error) {
        this.toast.error(errorMessage(error));
      }
      return undefined;
    });
  }
}

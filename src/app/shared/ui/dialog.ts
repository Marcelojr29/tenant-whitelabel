import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ComponentType } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, Injectable, inject, input } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Button } from './button';
import { Icon } from './icon';

/**
 * Casca visual dos diálogos: título, botão fechar, corpo e rodapé (`[dialogFooter]`).
 * Os diálogos são componentes próprios que usam `<ui-dialog-shell>` no template.
 */
@Component({
  selector: 'ui-dialog-shell',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex max-h-[90vh] flex-col rounded-2xl bg-surface shadow-2xl' },
  template: `
    <header class="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
      <div>
        <h2 class="m-0 text-lg font-semibold">{{ title() }}</h2>
        @if (subtitle()) {
          <p class="m-0 mt-0.5 text-[13px] text-muted">{{ subtitle() }}</p>
        }
      </div>
      <button
        type="button"
        class="rounded-lg p-1.5 text-muted hover:bg-track hover:text-ink"
        aria-label="Fechar"
        (click)="ref.close()"
      >
        <ui-icon name="close" [size]="18" />
      </button>
    </header>
    <div class="flex-1 overflow-y-auto px-6 pb-5"><ng-content /></div>
    <footer class="flex justify-end gap-2.5 border-t border-line px-6 py-4 empty:hidden">
      <ng-content select="[dialogFooter]" />
    </footer>
  `,
})
export class DialogShell {
  protected readonly ref = inject(DialogRef);
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}

export interface ConfirmData {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

@Component({
  selector: 'ui-confirm-dialog',
  imports: [DialogShell, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell [title]="data.title">
      <p class="m-0 text-sm text-ink-2">{{ data.message }}</p>
      <ng-container dialogFooter>
        <button uiButton variant="secondary" type="button" (click)="ref.close(false)">
          Cancelar
        </button>
        <button
          uiButton
          [variant]="data.danger ? 'danger' : 'primary'"
          type="button"
          (click)="ref.close(true)"
        >
          {{ data.confirmLabel ?? 'Confirmar' }}
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
}

/** Abre diálogos acessíveis (foco preso, ESC fecha) usando o CDK Dialog. */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly dialog = inject(Dialog);

  /** Abre um componente como diálogo e devolve o resultado (undefined se fechado sem resultado). */
  async open<R = undefined, D = unknown>(
    component: ComponentType<unknown>,
    data?: D,
    width = '520px',
  ): Promise<R | undefined> {
    const ref = this.dialog.open<R, D>(component, {
      data,
      width,
      maxWidth: '94vw',
      panelClass: 'twl-dialog-panel',
      backdropClass: 'twl-dialog-backdrop',
    });
    return firstValueFrom(ref.closed);
  }

  async confirm(data: ConfirmData): Promise<boolean> {
    return (await this.open<boolean, ConfirmData>(ConfirmDialog, data, '440px')) === true;
  }
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '@core/notifications/toast.service';
import { Icon } from './icon';

/** Renderiza os toasts do `ToastService`. Colocado uma única vez no `App`. */
@Component({
  selector: 'ui-toast-host',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'pointer-events-none fixed right-4 bottom-4 z-[2000] flex w-[min(92vw,380px)] flex-col gap-2',
  },
  template: `
    @for (toast of toasts.toasts(); track toast.id) {
      <div
        class="pointer-events-auto flex items-start gap-3 rounded-xl border bg-surface p-3.5 shadow-lg"
        [class]="
          toast.kind === 'error'
            ? 'border-danger-fg'
            : toast.kind === 'success'
              ? 'border-success-fg'
              : 'border-line-strong'
        "
        [attr.role]="toast.kind === 'error' ? 'alert' : 'status'"
      >
        <ui-icon
          [name]="
            toast.kind === 'error' ? 'alert' : toast.kind === 'success' ? 'check-circle' : 'bell'
          "
          [size]="20"
          [class]="
            toast.kind === 'error'
              ? 'text-danger-fg'
              : toast.kind === 'success'
                ? 'text-success-fg'
                : 'text-info-fg'
          "
        />
        <p class="m-0 flex-1 text-sm">{{ toast.message }}</p>
        <button
          type="button"
          class="text-muted hover:text-ink"
          aria-label="Fechar aviso"
          (click)="toasts.dismiss(toast.id)"
        >
          <ui-icon name="close" [size]="16" />
        </button>
      </div>
    }
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
}

import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TenantService } from '@core/tenant/tenant.service';

/** Logo do tenant (imagem) ou, na falta dela, um quadrado com as iniciais do nome. */
@Component({
  selector: 'twl-brand-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2.5' },
  template: `
    @if (branding().logoUrl) {
      <img
        [src]="branding().logoUrl"
        [alt]="branding().displayName"
        class="h-8 w-auto max-w-[140px] object-contain"
      />
    } @else {
      <span
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold"
        [class]="onDark() ? 'bg-white/20 text-white' : 'bg-primary text-primary-fg'"
        aria-hidden="true"
        >{{ initial() }}</span
      >
    }
    @if (showName()) {
      <span class="flex min-w-0 flex-col leading-tight">
        <span
          class="truncate text-[17px] font-bold tracking-tight"
          [class]="onDark() ? 'text-white' : 'text-ink'"
          >{{ branding().displayName }}</span
        >
        @if (subtitle()) {
          <span class="truncate text-xs font-normal text-muted">{{ subtitle() }}</span>
        }
      </span>
    }
  `,
})
export class BrandMark {
  readonly onDark = input(false);
  readonly showName = input(true);
  /** Linha pequena abaixo do nome (ex.: a loja atual). */
  readonly subtitle = input<string>();

  protected readonly branding = inject(TenantService).branding;
  protected readonly initial = computed(() =>
    this.branding().displayName.trim().charAt(0).toUpperCase(),
  );
}

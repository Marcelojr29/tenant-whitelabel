import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface ChipOption<T extends string | null = string> {
  value: T;
  label: string;
  /** Contador opcional exibido entre parênteses. */
  count?: number | null;
}

/** Chips de filtro/abas em formato de pílula. Uso: `<ui-filter-chips [options]="opts" [(value)]="status" />` */
@Component({
  selector: 'ui-filter-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="label()">
      @for (option of options(); track option.value) {
        <button
          type="button"
          class="inline-flex h-10 items-center rounded-full px-4 text-sm"
          [class]="
            option.value === value()
              ? 'bg-primary-soft font-semibold text-primary'
              : 'border border-line-strong bg-surface font-medium text-ink-2 hover:bg-canvas'
          "
          [attr.aria-pressed]="option.value === value()"
          (click)="value.set(option.value)"
        >
          {{ option.label }}
          @if (option.count !== null && option.count !== undefined) {
            &nbsp;({{ option.count }})
          }
        </button>
      }
    </div>
  `,
})
export class FilterChips<T extends string | null = string> {
  readonly options = input.required<ChipOption<T>[]>();
  readonly value = model.required<T>();
  readonly label = input('Filtro');
}

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Barra horizontal fina (ex.: ranking, curva ABC). `value` de 0 a 100. */
@Component({
  selector: 'ui-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'progressbar',
    '[attr.aria-valuenow]': 'clamped()',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    '[attr.aria-label]': 'label()',
  },
  template: `
    <div class="w-full overflow-hidden rounded-full bg-track" [style.height.px]="height()">
      <div class="h-full rounded-full bg-primary" [style.width.%]="clamped()"></div>
    </div>
  `,
})
export class ProgressBar {
  readonly value = input.required<number>();
  readonly height = input(6);
  readonly label = input<string | null>(null);

  protected readonly clamped = computed(() => Math.max(0, Math.min(100, this.value())));
}

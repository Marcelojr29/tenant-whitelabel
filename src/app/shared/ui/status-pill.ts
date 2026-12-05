import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'violet';

/** Classes completas (o Tailwind precisa enxergá-las literalmente). */
export const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-success-bg text-success-fg',
  warning: 'bg-warning-bg text-warning-fg',
  danger: 'bg-danger-bg text-danger-fg',
  info: 'bg-info-bg text-info-fg',
  neutral: 'bg-neutral-bg text-neutral-fg',
  violet: 'bg-violet-bg text-violet-fg',
};

/** Pílula de status colorida: `<ui-status-pill tone="success">Pago</ui-status-pill>` */
@Component({
  selector: 'ui-status-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `<ng-content />`,
})
export class StatusPill {
  readonly tone = input<Tone>('neutral');

  protected readonly classes = computed(
    () =>
      `inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[this.tone()]}`,
  );
}

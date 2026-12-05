import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card } from './card';

const NOTE_TONES = {
  success: 'text-success-fg',
  danger: 'text-danger-fg',
  warning: 'text-warning-fg',
  neutral: 'text-muted',
} as const;

/** Indicador (KPI): rótulo, valor grande e uma nota colorida (ex.: variação vs. ontem). */
@Component({
  selector: 'ui-kpi-card',
  imports: [Card],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card class="flex flex-col gap-1.5 !p-4 sm:!px-5">
      <span class="text-[13px] font-medium text-muted">{{ label() }}</span>
      <span class="text-[26px] font-bold tracking-tight" [class]="valueClass()">{{ value() }}</span>
      @if (note()) {
        <span class="text-[13px] font-medium" [class]="noteClass()">{{ note() }}</span>
      }
    </ui-card>
  `,
})
export class KpiCard {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly note = input<string | null>(null);
  readonly noteTone = input<keyof typeof NOTE_TONES>('neutral');
  readonly valueTone = input<'default' | 'danger' | 'success'>('default');

  protected readonly noteClass = computed(() => NOTE_TONES[this.noteTone()]);
  protected readonly valueClass = computed(() =>
    this.valueTone() === 'danger'
      ? 'text-danger-fg'
      : this.valueTone() === 'success'
        ? 'text-success-fg'
        : '',
  );
}

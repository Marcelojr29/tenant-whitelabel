import { ChangeDetectionStrategy, Component, input, linkedSignal, model } from '@angular/core';
import { isoDay } from '../format';
import { UiInput } from './field';

export interface DateRange {
  from: string;
  to: string;
}

export type PeriodPreset = 'today' | '7d' | '30d' | 'month' | 'last_month' | 'custom';

const LABELS: Record<PeriodPreset, string> = {
  today: 'Hoje',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  month: 'Este mês',
  last_month: 'Mês passado',
  custom: 'Personalizado',
};

/** Intervalo (YYYY-MM-DD) de cada atalho de período. */
export function rangeOf(preset: Exclude<PeriodPreset, 'custom'>): DateRange {
  const now = new Date();
  const first = (y: number, m: number) => new Date(y, m, 1);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  switch (preset) {
    case 'today':
      return { from: isoDay(), to: isoDay() };
    case '7d':
      return { from: isoDay(-6), to: isoDay() };
    case '30d':
      return { from: isoDay(-29), to: isoDay() };
    case 'month':
      return { from: iso(first(now.getFullYear(), now.getMonth())), to: isoDay() };
    case 'last_month':
      return {
        from: iso(first(now.getFullYear(), now.getMonth() - 1)),
        to: iso(new Date(now.getFullYear(), now.getMonth(), 0)),
      };
  }
}

/**
 * Seletor de período: atalhos (hoje, 7 dias, mês…) mais datas livres em "Personalizado".
 * `[(range)]` recebe `{ from, to }`; o atalho inicial vem de `initial`.
 */
@Component({
  selector: 'ui-period-select',
  imports: [UiInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap items-center gap-2' },
  template: `
    <label class="sr-only" for="period-preset">Período</label>
    <select uiInput id="period-preset" class="!w-auto" (change)="choose($any($event.target).value)">
      @for (p of presets; track p.value) {
        <option [value]="p.value" [selected]="p.value === preset()">Período: {{ p.label }}</option>
      }
    </select>
    @if (preset() === 'custom') {
      <label class="sr-only" for="period-from">De</label>
      <input
        uiInput
        id="period-from"
        type="date"
        class="!w-auto"
        [value]="range().from"
        (change)="range.set({ from: $any($event.target).value, to: range().to })"
      />
      <label class="sr-only" for="period-to">Até</label>
      <input
        uiInput
        id="period-to"
        type="date"
        class="!w-auto"
        [value]="range().to"
        (change)="range.set({ from: range().from, to: $any($event.target).value })"
      />
    }
  `,
})
export class PeriodSelect {
  readonly range = model.required<DateRange>();
  readonly initial = input<Exclude<PeriodPreset, 'custom'>>('7d');

  protected readonly presets = (Object.keys(LABELS) as PeriodPreset[]).map((value) => ({
    value,
    label: LABELS[value],
  }));
  protected readonly preset = linkedSignal<PeriodPreset>(() => this.initial());

  protected choose(value: PeriodPreset) {
    this.preset.set(value);
    if (value !== 'custom') this.range.set(rangeOf(value));
  }
}

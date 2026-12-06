import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import type { Chart as ChartJs, ChartConfiguration } from 'chart.js';

/** Lê uma variável CSS do tema (ex.: '--color-primary') para colorir gráficos com a cor do tenant. */
export function cssVar(name: string, fallback = '#1d4ed8'): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/**
 * Wrapper do Chart.js carregado sob demanda (fica fora do bundle inicial).
 * Recebe a configuração pronta; ao mudar `config`, o gráfico é recriado.
 */
@Component({
  selector: 'ui-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `<canvas #canvas role="img" [attr.aria-label]="label()"></canvas>`,
})
export class UiChart {
  readonly config = input.required<ChartConfiguration>();
  readonly label = input('Gráfico');

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: ChartJs | null = null;
  private version = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());

    afterRenderEffect(() => {
      const config = this.config();
      const canvas = this.canvas().nativeElement;
      const current = ++this.version;
      void import('chart.js/auto').then(({ default: Chart }) => {
        if (current !== this.version) return; // uma configuração mais nova já chegou
        this.chart?.destroy();
        this.chart = new Chart(canvas, {
          ...config,
          options: { responsive: true, maintainAspectRatio: false, ...config.options },
        });
      });
    });
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { ChartConfiguration } from 'chart.js';
import { ReportsApi } from '@core/api/reports.api';
import type { AbcClass, AbcRow } from '@core/models';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { BrlPipe, brl, isoDay } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { UiChart, cssVar } from '@shared/ui/chart';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { UiInput } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';
import { ProgressBar } from '@shared/ui/progress-bar';
import { StatusPill, Tone } from '@shared/ui/status-pill';

const ABC_TONE: Record<AbcClass, Tone> = { A: 'success', B: 'warning', C: 'neutral' };

@Component({
  selector: 'twl-reports-page',
  imports: [
    PageHeader,
    Button,
    Icon,
    Card,
    UiChart,
    UiInput,
    DataTable,
    UiCell,
    StatusPill,
    ProgressBar,
    BrlPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Relatórios" eyebrow="Análises do período">
      <button
        uiButton
        variant="secondary"
        type="button"
        [disabled]="!abc.value()?.length"
        (click)="exportAbc()"
      >
        <ui-icon name="download" [size]="17" /> Exportar curva ABC (CSV)
      </button>
    </ui-page-header>

    <div class="flex flex-wrap items-end gap-3">
      <label class="flex flex-col gap-1 text-xs text-muted"
        >De
        <input
          uiInput
          type="date"
          class="!w-auto"
          [value]="from()"
          (change)="from.set($any($event.target).value)"
        />
      </label>
      <label class="flex flex-col gap-1 text-xs text-muted"
        >Até
        <input
          uiInput
          type="date"
          class="!w-auto"
          [value]="to()"
          (change)="to.set($any($event.target).value)"
        />
      </label>
      <label class="sr-only" for="rep-store">Loja</label>
      <select
        uiInput
        id="rep-store"
        class="!w-auto"
        (change)="storeId.set($any($event.target).value)"
      >
        <option value="">Todas as lojas</option>
        @for (s of stores(); track s.id) {
          <option [value]="s.id">{{ s.name }}</option>
        }
      </select>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
      <ui-card title="Vendas por loja">
        @if (storeChart(); as config) {
          <ui-chart [config]="config" label="Faturamento por loja no período" class="h-64" />
        } @else {
          <div class="h-64 animate-pulse rounded-lg bg-track"></div>
        }
      </ui-card>

      <ui-card title="Desempenho de vendedores">
        @if (sellers.value(); as list) {
          <ol class="m-0 flex list-none flex-col gap-3.5 p-0">
            @for (s of list; track s.sellerId) {
              <li>
                <div class="mb-1 flex justify-between text-[13px]">
                  <span class="font-medium">{{ s.sellerName }}</span>
                  <span class="text-muted">{{ s.salesCount }} vendas · {{ s.revenue | brl }}</span>
                </div>
                <ui-progress
                  [value]="list[0].revenue ? (s.revenue / list[0].revenue) * 100 : 0"
                  [label]="s.sellerName"
                />
              </li>
            } @empty {
              <li class="text-sm text-muted">Sem vendas no período.</li>
            }
          </ol>
        } @else {
          <div class="h-48 animate-pulse rounded-lg bg-track"></div>
        }
      </ui-card>
    </div>

    <ui-card title="Curva ABC de produtos" [flush]="true">
      <ui-data-table
        [columns]="abcColumns"
        [rows]="abc.value() ?? []"
        [loading]="abc.isLoading()"
        emptyTitle="Sem vendas no período"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('product') {
              <span class="font-semibold">{{ row.productName }}</span>
            }
            @case ('revenue') {
              {{ row.revenue | brl }}
            }
            @case ('share') {
              {{ row.sharePct }}%
            }
            @case ('cumulative') {
              {{ row.cumulativePct }}%
            }
            @case ('class') {
              <ui-status-pill [tone]="abcTone[row.abcClass]">{{ row.abcClass }}</ui-status-pill>
            }
          }
        </ng-template>
      </ui-data-table>
    </ui-card>
  `,
})
export class ReportsPage {
  private readonly api = inject(ReportsApi);
  protected readonly stores = inject(ReferenceData).stores;

  protected readonly from = signal(isoDay(-30));
  protected readonly to = signal(isoDay());
  protected readonly storeId = signal('');
  protected readonly abcTone: Record<string, Tone> = ABC_TONE;

  private readonly query = computed(() => ({
    from: this.from(),
    to: this.to(),
    storeId: this.storeId() || undefined,
  }));
  protected readonly abc = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.abc(params),
  });
  protected readonly byStore = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.salesByStore(params),
  });
  protected readonly sellers = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.api.sellers(params),
  });

  protected readonly abcColumns: TableColumn[] = [
    { key: 'product', header: 'Produto' },
    { key: 'revenue', header: 'Faturamento', align: 'right' },
    { key: 'share', header: '% do total', align: 'right' },
    { key: 'cumulative', header: '% acumulado', align: 'right' },
    { key: 'class', header: 'Classe', align: 'center' },
  ];

  protected readonly storeChart = computed<ChartConfiguration | null>(() => {
    const data = this.byStore.value();
    if (!data) return null;
    return {
      type: 'bar',
      data: {
        labels: data.map((d) => d.storeName),
        datasets: [
          {
            data: data.map((d) => d.revenue),
            backgroundColor: cssVar('--color-primary'),
            borderRadius: 6,
            maxBarThickness: 48,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (c) => brl(c.parsed.x ?? 0) } },
        },
        scales: {
          x: { beginAtZero: true, ticks: { callback: (v) => brl(Number(v)) } },
          y: { grid: { display: false } },
        },
      },
    };
  });

  /** Gera o CSV da curva ABC no navegador (separador ';' e BOM, para abrir certo no Excel pt-BR). */
  protected exportAbc() {
    const rows = this.abc.value() ?? [];
    const line = (r: AbcRow) =>
      [
        r.productName,
        r.revenue.toFixed(2).replace('.', ','),
        r.sharePct,
        r.cumulativePct,
        r.abcClass,
      ].join(';');
    const csv = ['Produto;Faturamento;% do total;% acumulado;Classe', ...rows.map(line)].join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `curva-abc-${this.from()}-a-${this.to()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { ChartConfiguration } from 'chart.js';
import { ReportsApi } from '@core/api/reports.api';
import type { AbcClass } from '@core/models';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { downloadCsv } from '@shared/csv';
import { BrlPipe, brl, formatDate } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { UiChart, cssVar } from '@shared/ui/chart';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { UiInput } from '@shared/ui/field';
import { FilterChips } from '@shared/ui/filter-chips';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';
import { PeriodSelect, rangeOf } from '@shared/ui/period-select';
import { ProgressBar } from '@shared/ui/progress-bar';
import { StatusPill, Tone } from '@shared/ui/status-pill';

const ABC_TONE: Record<AbcClass, Tone> = { A: 'success', B: 'warning', C: 'neutral' };

type ReportTab = 'abc' | 'period' | 'margin' | 'sellers' | 'stores' | 'turnover';

const TABS: { value: ReportTab; label: string }[] = [
  { value: 'abc', label: 'Curva ABC' },
  { value: 'period', label: 'Vendas por período' },
  { value: 'margin', label: 'Margem por produto' },
  { value: 'sellers', label: 'Desempenho por vendedor' },
  { value: 'stores', label: 'Vendas por loja' },
  { value: 'turnover', label: 'Giro de estoque' },
];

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
    FilterChips,
    PeriodSelect,
    BrlPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Relatórios" eyebrow="Gestão">
      <ui-period-select class="no-print" [(range)]="range" initial="30d" />
      <label class="sr-only" for="rep-store">Loja</label>
      <select
        uiInput
        id="rep-store"
        class="no-print !w-auto"
        (change)="storeId.set($any($event.target).value)"
      >
        <option value="">Todas as lojas</option>
        @for (s of stores(); track s.id) {
          <option [value]="s.id">{{ s.name }}</option>
        }
      </select>
      <button
        uiButton
        variant="secondary"
        type="button"
        class="no-print"
        [disabled]="!exportable()"
        (click)="exportCsv()"
      >
        <ui-icon name="download" [size]="17" /> CSV
      </button>
      <button uiButton type="button" class="no-print" (click)="exportPdf()">
        <ui-icon name="download" [size]="17" /> Exportar PDF
      </button>
    </ui-page-header>

    <ui-filter-chips class="no-print" [options]="tabs" [(value)]="tab" label="Relatórios" />

    @switch (tab()) {
      @case ('abc') {
        <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <ui-card title="Curva ABC de produtos" [flush]="true">
            <span cardActions class="text-[13px] text-muted">Por faturamento</span>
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
                    <div class="flex items-center justify-end gap-2">
                      <ui-progress
                        class="w-20"
                        [value]="row.cumulativePct"
                        [label]="row.productName"
                      />
                      <span class="w-12 text-right">{{ row.cumulativePct }}%</span>
                    </div>
                  }
                  @case ('class') {
                    <ui-status-pill [tone]="abcTone[row.abcClass]">{{
                      row.abcClass
                    }}</ui-status-pill>
                  }
                }
              </ng-template>
            </ui-data-table>
          </ui-card>
          <div class="flex flex-col gap-4">
            <ui-card title="Vendas por loja">
              @if (byStore.value(); as list) {
                <ol class="m-0 flex list-none flex-col gap-3.5 p-0">
                  @for (s of list; track s.storeId) {
                    <li>
                      <div class="mb-1 flex justify-between text-[13px]">
                        <span class="font-medium">{{ s.storeName }}</span>
                        <span class="text-muted">{{ s.revenue | brl }}</span>
                      </div>
                      <ui-progress
                        [value]="list[0].revenue ? (s.revenue / list[0].revenue) * 100 : 0"
                        [label]="s.storeName"
                      />
                    </li>
                  }
                </ol>
              } @else {
                <div class="h-32 animate-pulse rounded-lg bg-track"></div>
              }
            </ui-card>
            <ui-card title="Desempenho por vendedor">
              @if (sellers.value(); as list) {
                <ul class="m-0 flex list-none flex-col gap-2.5 p-0 text-sm">
                  @for (s of list; track s.sellerId) {
                    <li class="flex justify-between">
                      <span class="font-medium">{{ s.sellerName }}</span>
                      <span class="text-muted"
                        >{{ s.salesCount }} vendas ·
                        <strong class="text-ink">{{ s.revenue | brl }}</strong></span
                      >
                    </li>
                  } @empty {
                    <li class="text-muted">Sem vendas no período.</li>
                  }
                </ul>
              } @else {
                <div class="h-32 animate-pulse rounded-lg bg-track"></div>
              }
            </ui-card>
          </div>
        </div>
      }

      @case ('period') {
        <ui-card title="Faturamento por dia">
          @if (periodChart(); as config) {
            <ui-chart [config]="config" label="Faturamento diário no período" class="h-72" />
          } @else {
            <div class="h-72 animate-pulse rounded-lg bg-track"></div>
          }
        </ui-card>
        <ui-card [flush]="true">
          <ui-data-table
            [columns]="periodColumns"
            [rows]="period.value() ?? []"
            [loading]="period.isLoading()"
            emptyTitle="Sem vendas no período"
          >
            <ng-template uiCell let-row let-col="column">
              @switch (col.key) {
                @case ('date') {
                  <span class="font-semibold">{{ formatDate(row.date) }}</span>
                }
                @case ('count') {
                  {{ row.salesCount }}
                }
                @case ('revenue') {
                  {{ row.revenue | brl }}
                }
                @case ('ticket') {
                  {{ row.averageTicket | brl }}
                }
              }
            </ng-template>
          </ui-data-table>
        </ui-card>
      }

      @case ('margin') {
        <ui-card title="Margem por produto" [flush]="true">
          <span cardActions class="text-[13px] text-muted">Receita − custo dos itens vendidos</span>
          <ui-data-table
            [columns]="marginColumns"
            [rows]="margin.value() ?? []"
            [loading]="margin.isLoading()"
            emptyTitle="Sem vendas no período"
          >
            <ng-template uiCell let-row let-col="column">
              @switch (col.key) {
                @case ('product') {
                  <span class="font-semibold">{{ row.productName }}</span>
                }
                @case ('qty') {
                  {{ row.quantity }}
                }
                @case ('revenue') {
                  {{ row.revenue | brl }}
                }
                @case ('cost') {
                  {{ row.cost | brl }}
                }
                @case ('margin') {
                  <span class="font-semibold">{{ row.margin | brl }}</span>
                }
                @case ('pct') {
                  <ui-status-pill
                    [tone]="
                      row.marginPct >= 50 ? 'success' : row.marginPct >= 30 ? 'warning' : 'danger'
                    "
                    >{{ row.marginPct }}%</ui-status-pill
                  >
                }
              }
            </ng-template>
          </ui-data-table>
        </ui-card>
      }

      @case ('sellers') {
        <ui-card title="Desempenho por vendedor">
          @if (sellers.value(); as list) {
            <ol class="m-0 flex list-none flex-col gap-4 p-0">
              @for (s of list; track s.sellerId) {
                <li>
                  <div class="mb-1 flex justify-between text-sm">
                    <span class="font-medium">{{ s.sellerName }}</span>
                    <span class="text-muted"
                      >{{ s.salesCount }} vendas · ticket
                      {{ s.salesCount ? (s.revenue / s.salesCount | brl) : '—' }} ·
                      <strong class="text-ink">{{ s.revenue | brl }}</strong></span
                    >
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
      }

      @case ('stores') {
        <ui-card title="Vendas por loja">
          @if (storeChart(); as config) {
            <ui-chart [config]="config" label="Faturamento por loja no período" class="h-72" />
          } @else {
            <div class="h-72 animate-pulse rounded-lg bg-track"></div>
          }
        </ui-card>
        <ui-card [flush]="true">
          <ui-data-table
            [columns]="storeColumns"
            [rows]="byStore.value() ?? []"
            [loading]="byStore.isLoading()"
            emptyTitle="Sem vendas no período"
          >
            <ng-template uiCell let-row let-col="column">
              @switch (col.key) {
                @case ('store') {
                  <span class="font-semibold">{{ row.storeName }}</span>
                }
                @case ('count') {
                  {{ row.salesCount }}
                }
                @case ('revenue') {
                  {{ row.revenue | brl }}
                }
                @case ('ticket') {
                  {{ row.salesCount ? (row.revenue / row.salesCount | brl) : '—' }}
                }
              }
            </ng-template>
          </ui-data-table>
        </ui-card>
      }

      @case ('turnover') {
        <ui-card title="Giro de estoque" [flush]="true">
          <span cardActions class="text-[13px] text-muted">Unidades vendidas ÷ estoque médio</span>
          <ui-data-table
            [columns]="turnoverColumns"
            [rows]="turnover.value() ?? []"
            [loading]="turnover.isLoading()"
            emptyTitle="Sem vendas no período"
          >
            <ng-template uiCell let-row let-col="column">
              @switch (col.key) {
                @case ('product') {
                  <span class="font-semibold">{{ row.productName }}</span>
                }
                @case ('sold') {
                  {{ row.soldUnits }}
                }
                @case ('avg') {
                  {{ row.averageStock }}
                }
                @case ('turnover') {
                  <span class="font-semibold">{{ row.turnover }}×</span>
                }
                @case ('coverage') {
                  {{ row.coverageDays === null ? '—' : row.coverageDays + ' dias' }}
                }
              }
            </ng-template>
          </ui-data-table>
        </ui-card>
      }
    }
  `,
})
export class ReportsPage {
  private readonly api = inject(ReportsApi);
  protected readonly stores = inject(ReferenceData).stores;

  protected readonly tabs = TABS;
  protected readonly tab = signal<string>('abc');
  protected readonly range = signal(rangeOf('30d'));
  protected readonly storeId = signal('');
  protected readonly abcTone: Record<string, Tone> = ABC_TONE;
  protected readonly formatDate = formatDate;

  private readonly query = computed(() => ({
    from: this.range().from,
    to: this.range().to,
    storeId: this.storeId() || undefined,
  }));
  /** Cada relatório só é buscado quando a aba que o usa está aberta. */
  private readonly paramsFor = (...tabs: ReportTab[]) =>
    tabs.includes(this.tab() as ReportTab) ? this.query() : undefined;

  protected readonly abc = rxResource({
    params: () => this.paramsFor('abc'),
    stream: ({ params }) => this.api.abc(params),
  });
  protected readonly byStore = rxResource({
    params: () => this.paramsFor('abc', 'stores'),
    stream: ({ params }) => this.api.salesByStore(params),
  });
  protected readonly sellers = rxResource({
    params: () => this.paramsFor('abc', 'sellers'),
    stream: ({ params }) => this.api.sellers(params),
  });
  protected readonly period = rxResource({
    params: () => this.paramsFor('period'),
    stream: ({ params }) => this.api.salesByPeriod(params),
  });
  protected readonly margin = rxResource({
    params: () => this.paramsFor('margin'),
    stream: ({ params }) => this.api.margin(params),
  });
  protected readonly turnover = rxResource({
    params: () => this.paramsFor('turnover'),
    stream: ({ params }) => this.api.stockTurnover(params),
  });

  protected readonly abcColumns: TableColumn[] = [
    { key: 'product', header: 'Produto' },
    { key: 'revenue', header: 'Faturamento', align: 'right' },
    { key: 'share', header: '% do total', align: 'right' },
    { key: 'cumulative', header: '% acumulado', align: 'right' },
    { key: 'class', header: 'Classe', align: 'center' },
  ];
  protected readonly periodColumns: TableColumn[] = [
    { key: 'date', header: 'Dia' },
    { key: 'count', header: 'Vendas', align: 'right' },
    { key: 'revenue', header: 'Faturamento', align: 'right' },
    { key: 'ticket', header: 'Ticket médio', align: 'right' },
  ];
  protected readonly marginColumns: TableColumn[] = [
    { key: 'product', header: 'Produto' },
    { key: 'qty', header: 'Qtd.', align: 'right' },
    { key: 'revenue', header: 'Receita', align: 'right' },
    { key: 'cost', header: 'Custo', align: 'right' },
    { key: 'margin', header: 'Margem', align: 'right' },
    { key: 'pct', header: '% margem', align: 'right' },
  ];
  protected readonly storeColumns: TableColumn[] = [
    { key: 'store', header: 'Loja' },
    { key: 'count', header: 'Vendas', align: 'right' },
    { key: 'revenue', header: 'Faturamento', align: 'right' },
    { key: 'ticket', header: 'Ticket médio', align: 'right' },
  ];
  protected readonly turnoverColumns: TableColumn[] = [
    { key: 'product', header: 'Produto' },
    { key: 'sold', header: 'Vendidos', align: 'right' },
    { key: 'avg', header: 'Estoque médio', align: 'right' },
    { key: 'turnover', header: 'Giro', align: 'right' },
    { key: 'coverage', header: 'Cobertura', align: 'right' },
  ];

  protected readonly periodChart = computed<ChartConfiguration | null>(() => {
    const data = this.period.value();
    if (!data) return null;
    return {
      type: 'bar',
      data: {
        labels: data.map((d) => formatDate(d.date).slice(0, 5)),
        datasets: [
          {
            data: data.map((d) => d.revenue),
            backgroundColor: cssVar('--color-primary'),
            borderRadius: 6,
            maxBarThickness: 40,
          },
        ],
      },
      options: {
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (c) => brl(c.parsed.y ?? 0) } },
        },
        scales: {
          y: { beginAtZero: true, ticks: { callback: (v) => brl(Number(v)) } },
          x: { grid: { display: false } },
        },
      },
    };
  });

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

  /** Dados do relatório aberto, no formato do CSV. */
  private readonly csvData = computed<{
    name: string;
    header: string[];
    rows: (string | number)[][];
  } | null>(() => {
    const dec = (n: number) => n.toFixed(2).replace('.', ',');
    switch (this.tab()) {
      case 'abc':
        return {
          name: 'curva-abc',
          header: ['Produto', 'Faturamento', '% do total', '% acumulado', 'Classe'],
          rows: (this.abc.value() ?? []).map((r) => [
            r.productName,
            dec(r.revenue),
            r.sharePct,
            r.cumulativePct,
            r.abcClass,
          ]),
        };
      case 'period':
        return {
          name: 'vendas-por-periodo',
          header: ['Dia', 'Vendas', 'Faturamento', 'Ticket médio'],
          rows: (this.period.value() ?? []).map((r) => [
            formatDate(r.date),
            r.salesCount,
            dec(r.revenue),
            dec(r.averageTicket),
          ]),
        };
      case 'margin':
        return {
          name: 'margem-por-produto',
          header: ['Produto', 'Qtd.', 'Receita', 'Custo', 'Margem', '% margem'],
          rows: (this.margin.value() ?? []).map((r) => [
            r.productName,
            r.quantity,
            dec(r.revenue),
            dec(r.cost),
            dec(r.margin),
            r.marginPct,
          ]),
        };
      case 'sellers':
        return {
          name: 'desempenho-por-vendedor',
          header: ['Vendedor', 'Vendas', 'Faturamento'],
          rows: (this.sellers.value() ?? []).map((r) => [
            r.sellerName,
            r.salesCount,
            dec(r.revenue),
          ]),
        };
      case 'stores':
        return {
          name: 'vendas-por-loja',
          header: ['Loja', 'Vendas', 'Faturamento'],
          rows: (this.byStore.value() ?? []).map((r) => [
            r.storeName,
            r.salesCount,
            dec(r.revenue),
          ]),
        };
      case 'turnover':
        return {
          name: 'giro-de-estoque',
          header: ['Produto', 'Vendidos', 'Estoque médio', 'Giro', 'Cobertura (dias)'],
          rows: (this.turnover.value() ?? []).map((r) => [
            r.productName,
            r.soldUnits,
            r.averageStock,
            r.turnover,
            r.coverageDays ?? '',
          ]),
        };
      default:
        return null;
    }
  });
  protected readonly exportable = computed(() => (this.csvData()?.rows.length ?? 0) > 0);

  protected exportCsv() {
    const data = this.csvData();
    if (!data) return;
    downloadCsv(
      `${data.name}-${this.range().from}-a-${this.range().to}.csv`,
      data.header,
      data.rows,
    );
  }

  /** Abre a impressão do navegador (o CSS de impressão esconde menu e botões; "Salvar como PDF"). */
  protected exportPdf() {
    window.print();
  }
}

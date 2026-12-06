import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import type { ChartConfiguration } from 'chart.js';
import { DashboardApi } from '@core/api/dashboard.api';
import { errorMessage } from '@core/http/api-error';
import { ReferenceData } from '@core/tenant/reference-data.service';
import {
  BrlPipe,
  SALE_STATUS,
  PAYMENT_LABEL,
  brl,
  formatDelta,
  formatTime,
  int,
  weekdayShort,
} from '@shared/format';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { GlobalSearch } from '@shared/ui/global-search';
import { UiChart, cssVar } from '@shared/ui/chart';
import { EmptyState } from '@shared/ui/empty-state';
import { UiInput } from '@shared/ui/field';
import { KpiCard } from '@shared/ui/kpi-card';
import { PageHeader } from '@shared/ui/page-header';
import { ProgressBar } from '@shared/ui/progress-bar';
import { StatusPill, Tone } from '@shared/ui/status-pill';

@Component({
  selector: 'twl-dashboard-page',
  imports: [
    PageHeader,
    KpiCard,
    Card,
    UiChart,
    ProgressBar,
    StatusPill,
    EmptyState,
    UiInput,
    RouterLink,
    BrlPipe,
    DataTable,
    UiCell,
    GlobalSearch,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Dashboard" eyebrow="Início">
      <ui-global-search />
      <label for="store-filter" class="sr-only">Loja</label>
      <select
        uiInput
        id="store-filter"
        class="!w-auto"
        (change)="storeId.set($any($event.target).value)"
      >
        <option value="">Todas as lojas</option>
        @for (store of stores(); track store.id) {
          <option [value]="store.id">{{ store.name }}</option>
        }
      </select>
      <span
        class="inline-flex h-11 items-center rounded-[10px] border border-line-strong bg-surface px-3.5 text-sm font-medium"
        >Hoje · {{ todayShort }}</span
      >
    </ui-page-header>

    @if (summary.error()) {
      <ui-card
        ><p class="m-0 text-sm text-danger-fg" role="alert">{{ errorText() }}</p></ui-card
      >
    } @else {
      @let s = summary.value();
      <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores do dia">
        <ui-kpi-card
          label="Vendas hoje"
          [value]="s ? brl(s.salesToday.value) : '…'"
          [note]="s ? delta(s.salesToday.deltaPct) : null"
          [noteTone]="tone(s?.salesToday?.deltaPct)"
        />
        <ui-kpi-card
          label="Pedidos"
          [value]="s ? int(s.ordersToday.value) : '…'"
          [note]="s ? delta(s.ordersToday.deltaPct) : null"
          [noteTone]="tone(s?.ordersToday?.deltaPct)"
        />
        <ui-kpi-card
          label="Ticket médio"
          [value]="s ? brl(s.averageTicket.value) : '…'"
          [note]="s ? delta(s.averageTicket.deltaPct) : null"
          [noteTone]="tone(s?.averageTicket?.deltaPct)"
        />
        <ui-kpi-card
          label="Estoque crítico"
          [value]="s ? int(s.lowStockCount) + ' itens' : '…'"
          [valueTone]="s && s.lowStockCount > 0 ? 'danger' : 'default'"
          note="Abaixo do mínimo"
        />
      </section>

      <div class="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <ui-card title="Vendas nos últimos 7 dias">
          @if (chartConfig(); as config) {
            <ui-chart [config]="config" label="Gráfico de vendas dos últimos 7 dias" class="h-64" />
          } @else {
            <div class="h-64 animate-pulse rounded-lg bg-track"></div>
          }
        </ui-card>

        <ui-card title="Mais vendidos">
          @if (s && s.topProducts.length) {
            <ol class="m-0 flex list-none flex-col gap-3.5 p-0">
              @for (p of s.topProducts; track p.productId) {
                <li>
                  <div class="mb-1 flex justify-between gap-3 text-[13px]">
                    <span class="truncate font-medium">{{ p.name }}</span>
                    <span class="shrink-0 text-muted">{{ p.quantity }} un.</span>
                  </div>
                  <ui-progress
                    [value]="(p.quantity / s.topProducts[0].quantity) * 100"
                    [label]="p.name"
                  />
                </li>
              }
            </ol>
          } @else if (s) {
            <ui-empty-state title="Sem vendas no período" icon="sales" />
          }
        </ui-card>
      </div>

      <div class="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <ui-card title="Últimas vendas" [flush]="true">
          <a
            cardActions
            routerLink="/vendas"
            class="text-[13px] font-medium text-primary no-underline hover:underline"
            >Ver todas</a
          >
          @if (s && s.recentSales.length) {
            <ui-data-table [columns]="saleColumns" [rows]="s.recentSales" [trackBy]="trackSale">
              <ng-template uiCell let-row let-col="column">
                @switch (col.key) {
                  @case ('number') {
                    <span class="font-semibold">{{ row.number }}</span>
                  }
                  @case ('customer') {
                    {{ row.customerName ?? 'Consumidor final' }}
                  }
                  @case ('payment') {
                    {{ paymentLabel[row.paymentMethod] }}
                  }
                  @case ('total') {
                    <span class="font-semibold">{{ row.total | brl }}</span>
                  }
                  @case ('status') {
                    <ui-status-pill [tone]="saleStatus[row.status].tone">{{
                      saleStatus[row.status].label
                    }}</ui-status-pill>
                  }
                }
              </ng-template>
            </ui-data-table>
          } @else if (s) {
            <ui-empty-state title="Nenhuma venda ainda" icon="sales" />
          }
        </ui-card>

        <ui-card title="Estoque crítico">
          @if (s && s.lowStock.length) {
            <ul class="m-0 flex list-none flex-col gap-3 p-0">
              @for (item of s.lowStock; track item.variantId) {
                <li class="flex items-center justify-between gap-3 text-sm">
                  <div class="min-w-0">
                    <p class="m-0 truncate font-medium">{{ item.name }}</p>
                    <p class="m-0 text-xs text-muted">{{ item.sku }} · mín. {{ item.minStock }}</p>
                  </div>
                  <ui-status-pill [tone]="item.quantity === 0 ? 'danger' : 'warning'">
                    {{ item.quantity === 0 ? 'Zerado' : item.quantity + ' un.' }}
                  </ui-status-pill>
                </li>
              }
            </ul>
          } @else if (s) {
            <ui-empty-state title="Estoque em dia" icon="check-circle" />
          }
        </ui-card>
      </div>
    }
  `,
})
export class DashboardPage {
  private readonly api = inject(DashboardApi);
  protected readonly stores = inject(ReferenceData).stores;

  protected readonly storeId = signal('');
  protected readonly summary = rxResource({
    params: () => ({ storeId: this.storeId() || undefined }),
    stream: ({ params }) => this.api.summary(params.storeId),
  });

  protected readonly today = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  protected readonly todayShort = new Intl.DateTimeFormat('pt-BR').format(new Date());
  protected readonly saleColumns: TableColumn[] = [
    { key: 'number', header: 'Pedido' },
    { key: 'customer', header: 'Cliente' },
    { key: 'payment', header: 'Pagamento' },
    { key: 'total', header: 'Total', align: 'right' },
    { key: 'status', header: 'Status' },
  ];
  protected readonly trackSale = (sale: { id: string }) => sale.id;
  protected readonly errorText = computed(() => errorMessage(this.summary.error()));

  protected readonly brl = brl;
  protected readonly int = int;
  protected readonly time = formatTime;
  protected readonly paymentLabel: Record<string, string> = PAYMENT_LABEL;
  protected readonly saleStatus: Record<string, { label: string; tone: Tone }> = SALE_STATUS;

  protected delta(value: number | null): string | null {
    return formatDelta(value);
  }

  protected tone(value: number | null | undefined): 'success' | 'danger' | 'neutral' {
    return value == null ? 'neutral' : value >= 0 ? 'success' : 'danger';
  }

  protected readonly chartConfig = computed<ChartConfiguration | null>(() => {
    const data = this.summary.value()?.salesLast7Days;
    if (!data) return null;
    return {
      type: 'bar',
      data: {
        labels: data.map((d) => weekdayShort(d.date)),
        datasets: [
          {
            data: data.map((d) => d.total),
            backgroundColor: cssVar('--color-primary'),
            borderRadius: 6,
            maxBarThickness: 36,
          },
        ],
      },
      options: {
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (c) => brl(c.parsed.y ?? 0) } },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: '#EEF0F3' },
            ticks: { callback: (v) => brl(Number(v)) },
          },
          x: { grid: { display: false } },
        },
      },
    };
  });
}

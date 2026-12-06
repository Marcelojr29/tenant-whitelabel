import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { ChartConfiguration } from 'chart.js';
import { FinanceApi } from '@core/api/finance.api';
import { AuthStore } from '@core/auth/auth.store';
import type { CommissionRow, EntryStatus, EntryType, FinancialEntry } from '@core/models';
import { BrlPipe, DateBrPipe, brl } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { UiChart, cssVar } from '@shared/ui/chart';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { DialogService } from '@shared/ui/dialog';
import { UiInput } from '@shared/ui/field';
import { FilterChips } from '@shared/ui/filter-chips';
import { Icon } from '@shared/ui/icon';
import { KpiCard } from '@shared/ui/kpi-card';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { PeriodSelect, rangeOf } from '@shared/ui/period-select';
import { SearchInput } from '@shared/ui/search-input';
import { StatusPill, Tone } from '@shared/ui/status-pill';
import { EntryDialog, SettleDialog } from './finance-dialogs';

const STATUS: Record<EntryStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Pendente', tone: 'warning' },
  paid: { label: 'Pago', tone: 'success' },
  overdue: { label: 'Vencido', tone: 'danger' },
};

@Component({
  selector: 'twl-finance-page',
  imports: [
    PeriodSelect,
    PageHeader,
    Button,
    Icon,
    KpiCard,
    Card,
    UiChart,
    FilterChips,
    SearchInput,
    UiInput,
    DataTable,
    UiCell,
    Pagination,
    StatusPill,
    BrlPipe,
    DateBrPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Financeiro" eyebrow="Gestão">
      @if (canWrite()) {
        <button uiButton type="button" (click)="newEntry()">
          <ui-icon name="plus" [size]="18" /> Novo lançamento
        </button>
      }
    </ui-page-header>

    <section class="grid gap-4 sm:grid-cols-3" aria-label="Resumo financeiro">
      <ui-kpi-card
        label="A receber (30 dias)"
        [value]="summary.value() ? brl(summary.value()!.receivable30d) : '…'"
        valueTone="success"
      />
      <ui-kpi-card
        label="A pagar (30 dias)"
        [value]="summary.value() ? brl(summary.value()!.payable30d) : '…'"
        valueTone="danger"
      />
      <ui-kpi-card
        label="Saldo previsto"
        [value]="summary.value() ? brl(summary.value()!.projectedBalance) : '…'"
        [valueTone]="(summary.value()?.projectedBalance ?? 0) < 0 ? 'danger' : 'default'"
      />
    </section>

    <ui-filter-chips [options]="tabs" [(value)]="tab" label="Seções do financeiro" />

    @switch (tab()) {
      @case ('cashflow') {
        <ui-card title="Fluxo de caixa projetado">
          <label class="sr-only" for="weeks">Semanas</label>
          <select
            cardActions
            uiInput
            id="weeks"
            class="!h-9 !w-auto text-[13px]"
            (change)="weeks.set(+$any($event.target).value)"
          >
            <option value="4">4 semanas</option>
            <option value="8">8 semanas</option>
            <option value="12">12 semanas</option>
          </select>
          @if (chartConfig(); as config) {
            <ui-chart
              [config]="config"
              label="Entradas e saídas previstas por semana"
              class="h-72"
            />
          } @else {
            <div class="h-72 animate-pulse rounded-lg bg-track"></div>
          }
        </ui-card>
        <ui-card [flush]="true">
          <ui-data-table
            [columns]="weekColumns"
            [rows]="cashflow.value() ?? []"
            [loading]="cashflow.isLoading()"
            emptyTitle="Sem lançamentos no período"
          >
            <ng-template uiCell let-row let-col="column">
              @switch (col.key) {
                @case ('label') {
                  <span class="font-semibold">{{ row.label }}</span>
                }
                @case ('inflow') {
                  <span class="text-success-fg">{{ row.inflow | brl }}</span>
                }
                @case ('outflow') {
                  <span class="text-danger-fg">{{ row.outflow | brl }}</span>
                }
                @case ('balance') {
                  <span
                    class="font-semibold"
                    [class]="row.inflow - row.outflow < 0 ? 'text-danger-fg' : ''"
                    >{{ row.inflow - row.outflow | brl }}</span
                  >
                }
              }
            </ng-template>
          </ui-data-table>
        </ui-card>
      }
      @case ('commissions') {
        <div class="flex flex-wrap items-center gap-3">
          <ui-period-select [(range)]="range" initial="30d" />
          <p class="m-0 ml-auto text-sm text-muted">
            Total de comissões:
            <strong class="text-ink">{{ commissionTotal() | brl }}</strong>
          </p>
        </div>
        <ui-card [flush]="true">
          <ui-data-table
            [columns]="commissionColumns"
            [rows]="commissions.value() ?? []"
            [loading]="commissions.isLoading()"
            [trackBy]="trackSeller"
            emptyTitle="Sem vendas no período"
          >
            <ng-template uiCell let-row let-col="column">
              @switch (col.key) {
                @case ('seller') {
                  <span class="font-semibold">{{ row.sellerName }}</span>
                }
                @case ('count') {
                  {{ row.salesCount }}
                }
                @case ('revenue') {
                  {{ row.revenue | brl }}
                }
                @case ('rate') {
                  {{ row.ratePct }}%
                }
                @case ('commission') {
                  <span class="font-semibold">{{ row.commission | brl }}</span>
                }
              }
            </ng-template>
          </ui-data-table>
        </ui-card>
      }
      @default {
        <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <ui-card [flush]="true">
            <div class="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
              <ui-search-input
                class="min-w-48 flex-1"
                [(value)]="search"
                placeholder="Buscar lançamento"
              />
              <label class="sr-only" for="fin-status">Situação</label>
              <select
                uiInput
                id="fin-status"
                class="!w-auto"
                (change)="status.set($any($event.target).value)"
              >
                <option value="">Todas as situações</option>
                <option value="pending">Pendentes</option>
                <option value="overdue">Vencidos</option>
                <option value="paid">Pagos</option>
              </select>
            </div>
            <ui-data-table
              [columns]="columns"
              [rows]="list.value()?.items ?? []"
              [loading]="list.isLoading()"
              [trackBy]="trackById"
              emptyTitle="Nenhum lançamento encontrado"
            >
              <ng-template uiCell let-row let-col="column">
                @switch (col.key) {
                  @case ('due') {
                    {{ row.dueDate | dateBr }}
                  }
                  @case ('description') {
                    <p class="m-0 font-semibold">{{ row.description }}</p>
                    @if (row.counterparty) {
                      <p class="m-0 text-xs text-muted">{{ row.counterparty }}</p>
                    }
                  }
                  @case ('category') {
                    {{ row.category }}
                  }
                  @case ('amount') {
                    <span
                      class="font-semibold"
                      [class]="row.type === 'payable' ? 'text-danger-fg' : 'text-success-fg'"
                      >{{ row.amount | brl }}</span
                    >
                  }
                  @case ('status') {
                    <ui-status-pill [tone]="statusMap[row.status].tone">{{
                      statusMap[row.status].label
                    }}</ui-status-pill>
                  }
                  @case ('actions') {
                    @if (canWrite() && row.status !== 'paid') {
                      <button
                        type="button"
                        class="rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-primary hover:bg-primary-soft"
                        (click)="settle(row)"
                      >
                        {{ row.type === 'payable' ? 'Pagar' : 'Receber' }}
                      </button>
                    }
                  }
                }
              </ng-template>
            </ui-data-table>
            <ui-pagination
              [(page)]="page"
              [pageSize]="pageSize"
              [total]="list.value()?.total ?? 0"
            />
          </ui-card>

          <ui-card title="Fluxo de caixa por semana">
            @if (chartConfig(); as config) {
              <ui-chart
                [config]="config"
                label="Entradas e saídas previstas por semana"
                class="h-64"
              />
            } @else {
              <div class="h-64 animate-pulse rounded-lg bg-track"></div>
            }
          </ui-card>
        </div>
      }
    }
  `,
})
export class FinancePage {
  private readonly api = inject(FinanceApi);
  private readonly dialog = inject(DialogService);
  private readonly auth = inject(AuthStore);
  protected readonly canWrite = computed(() => this.auth.can('finance:write'));

  protected readonly tabs = [
    { value: 'payable', label: 'Contas a pagar' },
    { value: 'receivable', label: 'Contas a receber' },
    { value: 'cashflow', label: 'Fluxo de caixa' },
    { value: 'commissions', label: 'Comissões' },
  ];
  protected readonly statusMap: Record<string, { label: string; tone: Tone }> = STATUS;
  protected readonly brl = brl;
  protected readonly tab = signal('payable');
  protected readonly type = computed<EntryType>(() =>
    this.tab() === 'receivable' ? 'receivable' : 'payable',
  );
  protected readonly status = signal('');
  protected readonly search = signal('');
  protected readonly weeks = signal(4);
  protected readonly range = signal(rangeOf('30d'));
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({
    source: () => [this.type(), this.status(), this.search()],
    computation: () => 1,
  });

  protected readonly columns: TableColumn[] = [
    { key: 'due', header: 'Vencimento' },
    { key: 'description', header: 'Descrição' },
    { key: 'category', header: 'Categoria' },
    { key: 'amount', header: 'Valor', align: 'right' },
    { key: 'status', header: 'Situação' },
    { key: 'actions', header: '', align: 'right', width: '90px' },
  ];
  protected readonly weekColumns: TableColumn[] = [
    { key: 'label', header: 'Semana' },
    { key: 'inflow', header: 'Entradas', align: 'right' },
    { key: 'outflow', header: 'Saídas', align: 'right' },
    { key: 'balance', header: 'Saldo', align: 'right' },
  ];
  protected readonly commissionColumns: TableColumn[] = [
    { key: 'seller', header: 'Vendedor' },
    { key: 'count', header: 'Vendas', align: 'right' },
    { key: 'revenue', header: 'Faturamento', align: 'right' },
    { key: 'rate', header: 'Comissão', align: 'right' },
    { key: 'commission', header: 'A pagar', align: 'right' },
  ];
  protected readonly trackSeller = (row: CommissionRow) => row.sellerId;
  protected readonly trackById = (row: FinancialEntry) => row.id;

  protected readonly summary = rxResource({ stream: () => this.api.summary() });
  protected readonly cashflow = rxResource({
    params: () => (this.tab() === 'cashflow' ? this.weeks() : 4),
    stream: ({ params }) => this.api.cashflow(params),
  });
  protected readonly commissions = rxResource({
    params: () => (this.tab() === 'commissions' ? this.range() : undefined),
    stream: ({ params }) => this.api.commissions(params),
  });
  protected readonly commissionTotal = computed(() =>
    (this.commissions.value() ?? []).reduce((sum, r) => sum + r.commission, 0),
  );
  protected readonly list = rxResource({
    params: () =>
      this.tab() === 'cashflow' || this.tab() === 'commissions'
        ? undefined
        : {
            q: this.search(),
            type: this.type(),
            status: (this.status() || undefined) as EntryStatus | undefined,
            page: this.page(),
            pageSize: this.pageSize,
          },
    stream: ({ params }) => this.api.entries(params),
  });

  protected readonly chartConfig = computed<ChartConfiguration | null>(() => {
    const data = this.cashflow.value();
    if (!data) return null;
    return {
      type: 'bar',
      data: {
        labels: data.map((d) => d.label),
        datasets: [
          {
            label: 'Entradas',
            data: data.map((d) => d.inflow),
            backgroundColor: cssVar('--color-primary'),
            borderRadius: 6,
            maxBarThickness: 32,
          },
          {
            label: 'Saídas',
            data: data.map((d) => d.outflow),
            backgroundColor: cssVar('--color-line-strong', '#CBD0D8'),
            borderRadius: 6,
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        plugins: {
          tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${brl(c.parsed.y ?? 0)}` } },
        },
        scales: {
          y: { beginAtZero: true, ticks: { callback: (v) => brl(Number(v)) } },
          x: { grid: { display: false } },
        },
      },
    };
  });

  protected async newEntry() {
    if (await this.dialog.open<boolean>(EntryDialog, undefined, '600px')) this.reloadAll();
  }

  protected async settle(entry: FinancialEntry) {
    if (await this.dialog.open<boolean, FinancialEntry>(SettleDialog, entry, '520px'))
      this.reloadAll();
  }

  private reloadAll() {
    this.list.reload();
    this.summary.reload();
    this.cashflow.reload();
  }
}

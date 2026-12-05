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
import type { EntryStatus, EntryType, FinancialEntry } from '@core/models';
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
    <ui-page-header title="Financeiro" eyebrow="Contas e fluxo de caixa">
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
        label="Saldo projetado"
        [value]="summary.value() ? brl(summary.value()!.projectedBalance) : '…'"
        [valueTone]="(summary.value()?.projectedBalance ?? 0) < 0 ? 'danger' : 'default'"
      />
    </section>

    <ui-card title="Fluxo de caixa projetado (4 semanas)">
      @if (chartConfig(); as config) {
        <ui-chart [config]="config" label="Entradas e saídas previstas por semana" class="h-60" />
      } @else {
        <div class="h-60 animate-pulse rounded-lg bg-track"></div>
      }
    </ui-card>

    <div class="flex flex-wrap items-center gap-3">
      <ui-filter-chips [options]="typeChips" [(value)]="type" label="Tipo de lançamento" />
      <ui-search-input
        class="ml-auto min-w-56 flex-1 sm:max-w-xs"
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

    <ui-card [flush]="true">
      <ui-data-table
        [columns]="columns"
        [rows]="list.value()?.items ?? []"
        [loading]="list.isLoading()"
        [trackBy]="trackById"
        emptyTitle="Nenhum lançamento encontrado"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('description') {
              <p class="m-0 font-semibold">{{ row.description }}</p>
              <p class="m-0 text-xs text-muted">
                {{ row.category }}
                @if (row.counterparty) {
                  · {{ row.counterparty }}
                }
              </p>
            }
            @case ('type') {
              {{ row.type === 'payable' ? 'A pagar' : 'A receber' }}
            }
            @case ('due') {
              {{ row.dueDate | dateBr }}
            }
            @case ('amount') {
              <span
                class="font-semibold"
                [class]="row.type === 'payable' ? 'text-danger-fg' : 'text-success-fg'"
                >{{ row.type === 'payable' ? '−' : '+' }} {{ row.amount | brl }}</span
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
      <ui-pagination [(page)]="page" [pageSize]="pageSize" [total]="list.value()?.total ?? 0" />
    </ui-card>
  `,
})
export class FinancePage {
  private readonly api = inject(FinanceApi);
  private readonly dialog = inject(DialogService);
  private readonly auth = inject(AuthStore);
  protected readonly canWrite = computed(() => this.auth.can('finance:write'));

  protected readonly typeChips = [
    { value: '', label: 'Todos' },
    { value: 'payable', label: 'A pagar' },
    { value: 'receivable', label: 'A receber' },
  ];
  protected readonly statusMap: Record<string, { label: string; tone: Tone }> = STATUS;
  protected readonly brl = brl;
  protected readonly type = signal('');
  protected readonly status = signal('');
  protected readonly search = signal('');
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({
    source: () => [this.type(), this.status(), this.search()],
    computation: () => 1,
  });

  protected readonly columns: TableColumn[] = [
    { key: 'description', header: 'Descrição' },
    { key: 'type', header: 'Tipo' },
    { key: 'due', header: 'Vencimento' },
    { key: 'amount', header: 'Valor', align: 'right' },
    { key: 'status', header: 'Situação' },
    { key: 'actions', header: '', align: 'right', width: '100px' },
  ];
  protected readonly trackById = (row: FinancialEntry) => row.id;

  protected readonly summary = rxResource({ stream: () => this.api.summary() });
  protected readonly cashflow = rxResource({ stream: () => this.api.cashflow(4) });
  protected readonly list = rxResource({
    params: () => ({
      q: this.search(),
      type: (this.type() || undefined) as EntryType | undefined,
      status: (this.status() || undefined) as EntryStatus | undefined,
      page: this.page(),
      pageSize: this.pageSize,
    }),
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

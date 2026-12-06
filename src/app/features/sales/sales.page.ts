import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SalesApi } from '@core/api/sales.api';
import { AuthStore } from '@core/auth/auth.store';
import { errorMessage } from '@core/http/api-error';
import type { PaymentMethod, Sale, SaleListItem, SaleStatus } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { TenantService } from '@core/tenant/tenant.service';
import { downloadCsv } from '@shared/csv';
import { printReceipt } from '@shared/print';
import { BrlPipe, DateBrPipe, PAYMENT_LABEL, SALE_STATUS, formatDateTime } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { DialogService } from '@shared/ui/dialog';
import { UiInput } from '@shared/ui/field';
import { FilterChips } from '@shared/ui/filter-chips';
import { PageHeader } from '@shared/ui/page-header';
import { Icon } from '@shared/ui/icon';
import { Pagination } from '@shared/ui/pagination';
import { PeriodSelect, rangeOf } from '@shared/ui/period-select';
import { SearchInput } from '@shared/ui/search-input';
import { StatusPill, Tone } from '@shared/ui/status-pill';
import { SaleActionData, SaleActionDialog } from './sale-action-dialog';

@Component({
  selector: 'twl-sales-page',
  imports: [
    PageHeader,
    Card,
    FilterChips,
    SearchInput,
    UiInput,
    DataTable,
    UiCell,
    Pagination,
    StatusPill,
    Button,
    BrlPipe,
    DateBrPipe,
    RouterLink,
    Icon,
    PeriodSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Vendas" eyebrow="Operação">
      <button
        uiButton
        variant="secondary"
        type="button"
        [disabled]="exporting()"
        (click)="exportCsv()"
      >
        <ui-icon name="download" [size]="17" /> {{ exporting() ? 'Exportando…' : 'Exportar' }}
      </button>
      @if (canSell()) {
        <a uiButton routerLink="/pdv"><ui-icon name="plus" [size]="18" /> Nova venda</a>
      }
    </ui-page-header>

    <ui-filter-chips [options]="statusChips" [(value)]="status" label="Filtrar por status" />

    <div class="flex flex-wrap items-center gap-3">
      <ui-search-input
        class="min-w-56 flex-1"
        [(value)]="search"
        placeholder="Buscar por nº do pedido ou cliente"
      />
      <ui-period-select [(range)]="range" initial="30d" />
      <label class="sr-only" for="method">Forma de pagamento</label>
      <select uiInput id="method" class="!w-auto" (change)="method.set($any($event.target).value)">
        <option value="">Todos os pagamentos</option>
        @for (m of methods; track m.value) {
          <option [value]="m.value">{{ m.label }}</option>
        }
      </select>
    </div>

    <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <ui-card [flush]="true">
        @if (list.error()) {
          <p class="m-0 p-5 text-sm text-danger-fg" role="alert">{{ errorText() }}</p>
        }
        <ui-data-table
          [columns]="columns"
          [rows]="list.value()?.items ?? []"
          [loading]="list.isLoading()"
          [clickable]="true"
          [trackBy]="trackById"
          [activeKey]="selectedId()"
          emptyTitle="Nenhuma venda encontrada"
          (rowClick)="selectedId.set($event.id)"
        >
          <ng-template uiCell let-row let-col="column">
            @switch (col.key) {
              @case ('number') {
                <span class="font-semibold">{{ row.number }}</span>
              }
              @case ('date') {
                {{ row.createdAt | dateBr: true }}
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
        <ui-pagination [(page)]="page" [pageSize]="pageSize" [total]="list.value()?.total ?? 0" />
      </ui-card>

      @if (selectedId()) {
        <ui-card [title]="'Venda ' + (detail.value()?.number ?? '')" aria-label="Detalhe da venda">
          @if (detail.isLoading()) {
            <div class="h-40 animate-pulse rounded-lg bg-track"></div>
          } @else if (detail.value(); as sale) {
            <div class="flex flex-col gap-4 text-sm">
              <div class="flex items-center justify-between">
                <ui-status-pill [tone]="saleStatus[sale.status].tone">{{
                  saleStatus[sale.status].label
                }}</ui-status-pill>
                <span class="text-muted">{{ sale.createdAt | dateBr: true }}</span>
              </div>
              <dl class="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt class="text-muted">Cliente</dt>
                <dd class="m-0 text-right">{{ sale.customer?.name ?? 'Consumidor final' }}</dd>
                <dt class="text-muted">Loja</dt>
                <dd class="m-0 text-right">{{ sale.storeName }} · {{ sale.registerName }}</dd>
                <dt class="text-muted">Vendedor</dt>
                <dd class="m-0 text-right">{{ sale.sellerName }}</dd>
              </dl>
              <ul class="m-0 flex list-none flex-col gap-2 border-y border-line-soft p-0 py-3">
                @for (item of sale.items; track item.variantId) {
                  <li class="flex justify-between gap-3">
                    <span class="min-w-0 truncate"
                      >{{ item.quantity }}× {{ item.productName }}</span
                    >
                    <span class="shrink-0 font-medium">{{ item.total | brl }}</span>
                  </li>
                }
              </ul>
              <dl class="m-0 grid grid-cols-[1fr_auto] gap-y-1">
                <dt class="text-muted">Subtotal</dt>
                <dd class="m-0">{{ sale.subtotal | brl }}</dd>
                <dt class="text-muted">Desconto</dt>
                <dd class="m-0">− {{ sale.discount | brl }}</dd>
                <dt class="font-semibold">Total</dt>
                <dd class="m-0 text-base font-bold">{{ sale.total | brl }}</dd>
              </dl>
              <div>
                <p class="m-0 mb-1 text-xs font-semibold text-muted">Pagamentos</p>
                @for (p of sale.payments; track $index) {
                  <p class="m-0 flex justify-between">
                    <span
                      >{{ paymentLabel[p.method] }}
                      @if (p.installments && p.installments > 1) {
                        ({{ p.installments }}x)
                      }
                    </span>
                    <span>{{ p.amount | brl }}</span>
                  </p>
                }
              </div>
              @if (sale.fiscalDocument) {
                <p class="m-0 text-xs text-muted">
                  {{ sale.fiscalDocument.type }} nº {{ sale.fiscalDocument.number }}
                </p>
              }
              <div class="flex flex-wrap gap-2">
                <button uiButton variant="secondary" size="sm" type="button" (click)="print(sale)">
                  <ui-icon name="download" [size]="15" /> Reimprimir cupom
                </button>
                @if (canWrite() && sale.status === 'paid') {
                  <button
                    uiButton
                    variant="secondary"
                    size="sm"
                    type="button"
                    (click)="act('refund', sale)"
                  >
                    Troca / devolução
                  </button>
                  <button
                    uiButton
                    variant="danger"
                    size="sm"
                    type="button"
                    (click)="act('cancel', sale)"
                  >
                    Cancelar venda
                  </button>
                }
              </div>
            </div>
          }
        </ui-card>
      }
    </div>
  `,
})
export class SalesPage {
  private readonly api = inject(SalesApi);
  private readonly dialog = inject(DialogService);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly tenant = inject(TenantService);
  protected readonly canSell = computed(
    () => this.tenant.hasModule('pos') && this.auth.can('pos:write'),
  );
  protected readonly canWrite = computed(() => this.auth.can('sales:write'));
  protected readonly stores = inject(ReferenceData).stores;

  protected readonly statusChips = [
    { value: '', label: 'Todas' },
    { value: 'paid', label: 'Pagas' },
    { value: 'pending', label: 'Pendentes' },
    { value: 'canceled', label: 'Canceladas' },
    { value: 'refunded', label: 'Devolvidas' },
  ];
  protected readonly methods = (Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((value) => ({
    value,
    label: PAYMENT_LABEL[value],
  }));
  protected readonly paymentLabel: Record<string, string> = PAYMENT_LABEL;
  protected readonly saleStatus: Record<string, { label: string; tone: Tone }> = SALE_STATUS;

  protected readonly status = signal('');
  /** Termo inicial vindo da busca global (?q=). */
  readonly q = input<string>();
  protected readonly search = linkedSignal(() => this.q() ?? '');
  protected readonly method = signal('');
  protected readonly range = signal(rangeOf('30d'));
  protected readonly exporting = signal(false);
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({
    source: () => [this.status(), this.search(), this.method(), this.range()],
    computation: () => 1,
  });

  protected readonly columns: TableColumn[] = [
    { key: 'number', header: 'Pedido' },
    { key: 'date', header: 'Data' },
    { key: 'customer', header: 'Cliente' },
    { key: 'payment', header: 'Pagamento' },
    { key: 'total', header: 'Total', align: 'right' },
    { key: 'status', header: 'Status' },
  ];
  protected readonly trackById = (row: SaleListItem) => row.id;

  protected readonly list = rxResource({
    params: () => ({
      q: this.search(),
      status: (this.status() || undefined) as SaleStatus | undefined,
      paymentMethod: (this.method() || undefined) as PaymentMethod | undefined,
      from: this.range().from || undefined,
      to: this.range().to || undefined,
      page: this.page(),
      pageSize: this.pageSize,
    }),
    stream: ({ params }) => this.api.list(params),
  });
  /** Venda aberta no painel: a primeira da lista, até o usuário escolher outra. */
  protected readonly selectedId = linkedSignal<string | undefined, string | null>({
    source: () => this.list.value()?.items[0]?.id,
    computation: (first, previous) => {
      const items = this.list.value()?.items ?? [];
      return previous && items.some((i) => i.id === previous.value)
        ? previous.value
        : (first ?? null);
    },
  });
  protected readonly detail = rxResource({
    params: () => this.selectedId() ?? undefined,
    stream: ({ params }) => this.api.get(params),
  });
  protected readonly errorText = computed(() => errorMessage(this.list.error()));

  protected async act(mode: SaleActionData['mode'], sale: Sale) {
    const done = await this.dialog.open<boolean, SaleActionData>(
      SaleActionDialog,
      { mode, sale },
      '520px',
    );
    if (done) {
      this.list.reload();
      this.detail.reload();
    }
  }

  protected print(sale: Sale) {
    printReceipt(sale, this.tenant.branding().displayName);
  }

  /** Exporta todas as vendas do filtro atual (percorre as páginas de 100 em 100). */
  protected async exportCsv() {
    this.exporting.set(true);
    try {
      const base = {
        q: this.search(),
        status: (this.status() || undefined) as SaleStatus | undefined,
        paymentMethod: (this.method() || undefined) as PaymentMethod | undefined,
        from: this.range().from || undefined,
        to: this.range().to || undefined,
        pageSize: 100,
      };
      const rows: SaleListItem[] = [];
      for (let page = 1; ; page++) {
        const result = await firstValueFrom(this.api.list({ ...base, page }));
        rows.push(...result.items);
        if (rows.length >= result.total || result.items.length === 0) break;
      }
      downloadCsv(
        `vendas-${this.range().from}-a-${this.range().to}.csv`,
        ['Pedido', 'Data', 'Cliente', 'Loja', 'Pagamento', 'Total', 'Status'],
        rows.map((r) => [
          r.number,
          formatDateTime(r.createdAt),
          r.customerName ?? 'Consumidor final',
          r.storeName,
          PAYMENT_LABEL[r.paymentMethod],
          r.total.toFixed(2).replace('.', ','),
          SALE_STATUS[r.status].label,
        ]),
      );
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.exporting.set(false);
    }
  }
}

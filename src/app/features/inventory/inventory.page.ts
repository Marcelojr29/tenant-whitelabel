import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { InventoryApi } from '@core/api/inventory.api';
import { AuthStore } from '@core/auth/auth.store';
import type { StockMovementType, StockPosition, StockStatus } from '@core/models';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { DateBrPipe, brl, int } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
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
import { StockOperation, StockOperationDialog } from './stock-operation-dialog';

const STATUS: Record<StockStatus, { label: string; tone: Tone }> = {
  normal: { label: 'Normal', tone: 'success' },
  low: { label: 'Baixo', tone: 'warning' },
  out: { label: 'Zerado', tone: 'danger' },
};

const MOVEMENT_LABEL: Record<StockMovementType, string> = {
  entry: 'Entrada',
  transfer_in: 'Transferência (entrada)',
  transfer_out: 'Transferência (saída)',
  sale: 'Venda',
  adjustment: 'Ajuste',
  return: 'Devolução',
};

@Component({
  selector: 'twl-inventory-page',
  imports: [
    PageHeader,
    Button,
    Icon,
    KpiCard,
    Card,
    FilterChips,
    SearchInput,
    UiInput,
    DataTable,
    UiCell,
    Pagination,
    StatusPill,
    DateBrPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Estoque" eyebrow="Posição por loja">
      @if (canWrite()) {
        <button uiButton variant="secondary" type="button" (click)="open('adjustment')">
          Ajuste
        </button>
        <button uiButton variant="secondary" type="button" (click)="open('transfer')">
          <ui-icon name="transfer" [size]="17" /> Transferir
        </button>
        <button uiButton type="button" (click)="open('entry')">
          <ui-icon name="plus" [size]="18" /> Entrada de mercadoria
        </button>
      }
    </ui-page-header>

    <section class="grid gap-4 sm:grid-cols-3" aria-label="Resumo do estoque">
      <ui-kpi-card
        label="Unidades em estoque"
        [value]="summary.value() ? int(summary.value()!.totalUnits) : '…'"
      />
      <ui-kpi-card
        label="Valor em estoque (custo)"
        [value]="summary.value() ? brl(summary.value()!.totalCostValue) : '…'"
      />
      <ui-kpi-card
        label="Abaixo do mínimo"
        [value]="summary.value() ? int(summary.value()!.belowMinimum) + ' itens' : '…'"
        [valueTone]="(summary.value()?.belowMinimum ?? 0) > 0 ? 'danger' : 'default'"
      />
    </section>

    <ui-filter-chips [options]="tabs" [(value)]="tab" label="Visão" />

    @if (tab() === 'positions') {
      <div class="flex flex-wrap gap-3">
        <ui-search-input
          class="min-w-56 flex-1"
          [(value)]="search"
          placeholder="Buscar por nome ou SKU"
        />
        <label class="sr-only" for="inv-status">Situação</label>
        <select
          uiInput
          id="inv-status"
          class="!w-auto"
          (change)="status.set($any($event.target).value)"
        >
          <option value="">Todas as situações</option>
          <option value="low">Estoque baixo</option>
          <option value="out">Zerado</option>
          <option value="normal">Normal</option>
        </select>
        <label class="sr-only" for="inv-store">Loja</label>
        <select
          uiInput
          id="inv-store"
          class="!w-auto"
          (change)="storeId.set($any($event.target).value)"
        >
          <option value="">Todas as lojas</option>
          @for (s of stores(); track s.id) {
            <option [value]="s.id">{{ s.name }}</option>
          }
        </select>
      </div>

      <ui-card [flush]="true">
        <ui-data-table
          [columns]="positionColumns()"
          [rows]="positions.value()?.items ?? []"
          [loading]="positions.isLoading()"
          [trackBy]="trackVariant"
        >
          <ng-template uiCell let-row let-col="column">
            @if (col.key.startsWith('store:')) {
              {{ qty(row, col.key.slice(6)) }}
            } @else {
              @switch (col.key) {
                @case ('product') {
                  <p class="m-0 font-semibold">
                    {{ row.productName }}
                    @if (row.variantLabel) {
                      <span class="font-normal text-muted"> · {{ row.variantLabel }}</span>
                    }
                  </p>
                  <p class="m-0 text-xs text-muted">{{ row.sku }}</p>
                }
                @case ('total') {
                  <span class="font-semibold">{{ row.total }}</span>
                }
                @case ('min') {
                  {{ row.minStock }}
                }
                @case ('status') {
                  <ui-status-pill [tone]="statusMap[row.status].tone">{{
                    statusMap[row.status].label
                  }}</ui-status-pill>
                }
              }
            }
          </ng-template>
        </ui-data-table>
        <ui-pagination
          [(page)]="positionPage"
          [pageSize]="pageSize"
          [total]="positions.value()?.total ?? 0"
        />
      </ui-card>
    } @else {
      <ui-card [flush]="true">
        <ui-data-table
          [columns]="movementColumns"
          [rows]="movements.value()?.items ?? []"
          [loading]="movements.isLoading()"
          emptyTitle="Nenhuma movimentação"
        >
          <ng-template uiCell let-row let-col="column">
            @switch (col.key) {
              @case ('date') {
                {{ row.createdAt | dateBr: true }}
              }
              @case ('type') {
                {{ movementLabel[row.type] }}
              }
              @case ('description') {
                {{ row.description }}
                @if (row.reference) {
                  <span class="text-muted"> · {{ row.reference }}</span>
                }
              }
              @case ('store') {
                {{ row.storeName }}
              }
              @case ('quantity') {
                <span
                  class="font-semibold"
                  [class]="row.quantity > 0 ? 'text-success-fg' : 'text-danger-fg'"
                  >{{ row.quantity > 0 ? '+' : '' }}{{ row.quantity }}</span
                >
              }
            }
          </ng-template>
        </ui-data-table>
        <ui-pagination
          [(page)]="movementPage"
          [pageSize]="pageSize"
          [total]="movements.value()?.total ?? 0"
        />
      </ui-card>
    }
  `,
})
export class InventoryPage {
  private readonly api = inject(InventoryApi);
  private readonly dialog = inject(DialogService);
  protected readonly stores = inject(ReferenceData).stores;
  private readonly auth = inject(AuthStore);
  protected readonly canWrite = computed(() => this.auth.can('inventory:write'));

  protected readonly tabs = [
    { value: 'positions', label: 'Posição atual' },
    { value: 'movements', label: 'Movimentações' },
  ];
  protected readonly tab = signal<string>('positions');
  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly storeId = signal('');
  protected readonly pageSize = 20;

  protected readonly positionPage = linkedSignal({
    source: () => [this.search(), this.status(), this.storeId()],
    computation: () => 1,
  });
  protected readonly movementPage = signal(1);

  protected readonly statusMap: Record<string, { label: string; tone: Tone }> = STATUS;
  protected readonly movementLabel: Record<string, string> = MOVEMENT_LABEL;
  protected readonly brl = brl;
  protected readonly int = int;
  protected readonly trackVariant = (row: StockPosition) => row.variantId;

  protected readonly summary = rxResource({ stream: () => this.api.summary() });
  protected readonly positions = rxResource({
    params: () => ({
      q: this.search(),
      status: (this.status() || undefined) as StockStatus | undefined,
      storeId: this.storeId() || undefined,
      page: this.positionPage(),
      pageSize: this.pageSize,
    }),
    stream: ({ params }) => this.api.positions(params),
  });
  protected readonly movements = rxResource({
    params: () => ({ page: this.movementPage(), pageSize: this.pageSize }),
    stream: ({ params }) => this.api.movements(params),
  });

  /** Uma coluna por loja, montada a partir dos dados de referência. */
  protected readonly positionColumns = computed<TableColumn[]>(() => [
    { key: 'product', header: 'Produto' },
    ...this.stores().map((s) => ({
      key: `store:${s.id}`,
      header: s.name,
      align: 'right' as const,
    })),
    { key: 'total', header: 'Total', align: 'right' },
    { key: 'min', header: 'Mínimo', align: 'right' },
    { key: 'status', header: 'Situação' },
  ]);

  protected readonly movementColumns: TableColumn[] = [
    { key: 'date', header: 'Data' },
    { key: 'type', header: 'Tipo' },
    { key: 'description', header: 'Descrição' },
    { key: 'store', header: 'Loja' },
    { key: 'quantity', header: 'Qtd.', align: 'right' },
  ];

  protected qty(row: StockPosition, storeId: string): number {
    return row.byStore.find((b) => b.storeId === storeId)?.quantity ?? 0;
  }

  protected async open(mode: StockOperation) {
    const done = await this.dialog.open<boolean, StockOperation>(
      StockOperationDialog,
      mode,
      '640px',
    );
    if (done) {
      this.positions.reload();
      this.movements.reload();
      this.summary.reload();
    }
  }
}

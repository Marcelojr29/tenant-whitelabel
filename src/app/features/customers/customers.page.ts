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
import { CustomersApi } from '@core/api/customers.api';
import { AuthStore } from '@core/auth/auth.store';
import type { Customer, CustomerListItem, CustomerSegment } from '@core/models';
import { BrlPipe, DateBrPipe } from '@shared/format';
import { Avatar } from '@shared/ui/avatar';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { DialogService } from '@shared/ui/dialog';
import { FilterChips } from '@shared/ui/filter-chips';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { SearchInput } from '@shared/ui/search-input';
import { StatusPill, Tone } from '@shared/ui/status-pill';
import { CouponDialog } from './coupon-dialog';
import { CustomerFormDialog } from './customer-form-dialog';

const SEGMENT: Record<CustomerSegment, { label: string; tone: Tone }> = {
  new: { label: 'Novo', tone: 'info' },
  loyal: { label: 'Fiel', tone: 'success' },
  vip: { label: 'VIP', tone: 'violet' },
  inactive: { label: 'Inativo', tone: 'neutral' },
};

@Component({
  selector: 'twl-customers-page',
  imports: [
    PageHeader,
    Button,
    Icon,
    Card,
    FilterChips,
    SearchInput,
    DataTable,
    UiCell,
    Pagination,
    StatusPill,
    Avatar,
    BrlPipe,
    DateBrPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Clientes" eyebrow="Relacionamento">
      <ui-search-input
        class="w-full sm:w-[300px]"
        [(value)]="search"
        placeholder="Buscar por nome, CPF ou telefone"
      />
      @if (canWrite()) {
        <button uiButton type="button" (click)="openForm(null)">
          <ui-icon name="user-plus" [size]="18" /> Novo cliente
        </button>
      }
    </ui-page-header>

    <div class="flex flex-wrap items-center gap-3">
      <ui-filter-chips [options]="chips" [(value)]="segment" label="Segmento" />
    </div>

    <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <ui-card [flush]="true">
        <ui-data-table
          [columns]="columns"
          [rows]="list.value()?.items ?? []"
          [loading]="list.isLoading()"
          [clickable]="true"
          [trackBy]="trackById"
          [activeKey]="selectedId()"
          emptyTitle="Nenhum cliente encontrado"
          (rowClick)="selectedId.set($event.id)"
        >
          <ng-template uiCell let-row let-col="column">
            @switch (col.key) {
              @case ('name') {
                <div class="flex items-center gap-3">
                  <ui-avatar [name]="row.name" [soft]="true" />
                  <div class="min-w-0">
                    <p class="m-0 truncate font-semibold">{{ row.name }}</p>
                    <p class="m-0 truncate text-xs text-muted">
                      {{ row.email ?? '—' }}
                    </p>
                  </div>
                </div>
              }
              @case ('phone') {
                {{ row.phone ?? '—' }}
              }
              @case ('last') {
                {{ row.lastPurchaseAt ? (row.lastPurchaseAt | dateBr) : 'Nunca' }}
              }
              @case ('total') {
                <span class="font-semibold">{{ row.totalSpent | brl }}</span>
              }
              @case ('segment') {
                <ui-status-pill [tone]="segmentMap[row.segment].tone">{{
                  segmentMap[row.segment].label
                }}</ui-status-pill>
              }
            }
          </ng-template>
        </ui-data-table>
        <ui-pagination [(page)]="page" [pageSize]="pageSize" [total]="list.value()?.total ?? 0" />
      </ui-card>

      @if (selectedId()) {
        <ui-card aria-label="Detalhe do cliente">
          <div class="flex flex-col gap-4 text-sm">
            @if (detail.value(); as c) {
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                  <ui-avatar [name]="c.name" [size]="48" [soft]="true" />
                  <div>
                    <p class="m-0 text-base font-semibold">{{ c.name }}</p>
                    <p class="m-0 text-xs text-muted">Cliente desde {{ c.createdAt | dateBr }}</p>
                  </div>
                </div>
                <ui-status-pill [tone]="segmentMap[c.segment].tone">{{
                  segmentMap[c.segment].label
                }}</ui-status-pill>
              </div>
              <dl class="m-0 grid grid-cols-3 gap-3">
                <div>
                  <dt class="text-xs text-muted">Compras</dt>
                  <dd class="m-0 font-semibold">{{ c.purchaseCount }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-muted">Ticket médio</dt>
                  <dd class="m-0 font-semibold">{{ c.averageTicket | brl }}</dd>
                </div>
                <div>
                  <dt class="text-xs text-muted">Cashback</dt>
                  <dd class="m-0 font-semibold">{{ c.cashbackBalance | brl }}</dd>
                </div>
              </dl>
              <div class="text-[13px] text-ink-2">
                <p class="m-0">{{ c.email ?? 'Sem e-mail' }}</p>
                <p class="m-0">{{ c.phone ?? 'Sem telefone' }}</p>
              </div>
              <div>
                <p class="m-0 mb-1.5 text-xs font-semibold text-muted">Últimas compras</p>
                @for (p of purchases.value() ?? []; track p.saleId) {
                  <p class="m-0 flex justify-between py-1">
                    <span>{{ p.number }} · {{ p.createdAt | dateBr }}</span
                    ><span class="font-medium">{{ p.total | brl }}</span>
                  </p>
                } @empty {
                  <p class="m-0 text-muted">Nenhuma compra registrada.</p>
                }
              </div>
              @if (canWrite()) {
                <div class="flex gap-2">
                  <button
                    uiButton
                    variant="secondary"
                    size="sm"
                    type="button"
                    (click)="openForm(c)"
                  >
                    Editar cadastro
                  </button>
                  <button uiButton size="sm" type="button" (click)="sendCoupon(c)">
                    <ui-icon name="tag" [size]="15" /> Enviar cupom
                  </button>
                </div>
              }
            } @else {
              <div class="h-48 animate-pulse rounded-lg bg-track"></div>
            }
          </div>
        </ui-card>
      }
    </div>
  `,
})
export class CustomersPage {
  private readonly api = inject(CustomersApi);
  private readonly dialog = inject(DialogService);
  private readonly auth = inject(AuthStore);
  protected readonly canWrite = computed(() => this.auth.can('customers:write'));

  protected readonly chips = [
    { value: '', label: 'Todos' },
    { value: 'vip', label: 'VIP' },
    { value: 'loyal', label: 'Fiéis' },
    { value: 'new', label: 'Novos' },
    { value: 'inactive', label: 'Inativos' },
  ];
  protected readonly segmentMap: Record<string, { label: string; tone: Tone }> = SEGMENT;
  protected readonly segment = signal('');
  /** Termo inicial vindo da busca global (?q=). */
  readonly q = input<string>();
  protected readonly search = linkedSignal(() => this.q() ?? '');
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({
    source: () => [this.segment(), this.search()],
    computation: () => 1,
  });

  protected readonly columns: TableColumn[] = [
    { key: 'name', header: 'Cliente' },
    { key: 'phone', header: 'Telefone' },
    { key: 'last', header: 'Última compra' },
    { key: 'total', header: 'Total gasto', align: 'right' },
    { key: 'segment', header: 'Segmento' },
  ];
  protected readonly trackById = (row: CustomerListItem) => row.id;

  protected readonly list = rxResource({
    params: () => ({
      q: this.search(),
      segment: (this.segment() || undefined) as CustomerSegment | undefined,
      page: this.page(),
      pageSize: this.pageSize,
    }),
    stream: ({ params }) => this.api.list(params),
  });
  /** Cliente aberto no painel: o primeiro da lista, até o usuário escolher outro. */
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
  protected readonly purchases = rxResource({
    params: () => this.selectedId() ?? undefined,
    stream: ({ params }) => this.api.purchases(params, 5),
  });

  protected async openForm(customer: Customer | null) {
    const saved = await this.dialog.open<Customer | null, Customer | null>(
      CustomerFormDialog,
      customer,
      '560px',
    );
    if (saved) {
      this.list.reload();
      this.detail.reload();
      this.selectedId.set(saved.id);
    }
  }

  protected sendCoupon(c: Customer) {
    void this.dialog.open<boolean, { id: string; name: string }>(
      CouponDialog,
      { id: c.id, name: c.name },
      '520px',
    );
  }
}

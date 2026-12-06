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
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ProductsApi } from '@core/api/products.api';
import { AuthStore } from '@core/auth/auth.store';
import { errorMessage } from '@core/http/api-error';
import type { ProductListItem, ProductStatus } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { BrlPipe } from '@shared/format';
import { Avatar } from '@shared/ui/avatar';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { DialogService } from '@shared/ui/dialog';
import { UiInput } from '@shared/ui/field';
import { ChipOption, FilterChips } from '@shared/ui/filter-chips';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { SearchInput } from '@shared/ui/search-input';
import { StatusPill, Tone } from '@shared/ui/status-pill';
import { ImportProductsDialog } from './import-products-dialog';

const STATUS: Record<ProductStatus, { label: string; tone: Tone }> = {
  active: { label: 'Ativo', tone: 'success' },
  out_of_stock: { label: 'Sem estoque', tone: 'danger' },
  inactive: { label: 'Inativo', tone: 'neutral' },
};

@Component({
  selector: 'twl-products-page',
  imports: [
    PageHeader,
    Button,
    RouterLink,
    Card,
    FilterChips,
    SearchInput,
    UiInput,
    DataTable,
    UiCell,
    Pagination,
    StatusPill,
    Avatar,
    Icon,
    BrlPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Produtos" eyebrow="Catálogo">
      @if (canWrite()) {
        <button uiButton variant="secondary" type="button" (click)="importSheet()">
          <ui-icon name="upload" [size]="17" /> Importar planilha
        </button>
        <a uiButton routerLink="/produtos/novo"><ui-icon name="plus" [size]="18" /> Novo produto</a>
      }
    </ui-page-header>

    <div class="flex flex-wrap items-center gap-3">
      <ui-filter-chips [options]="chips()" [(value)]="status" label="Filtrar por status" />
      <div class="ml-auto flex w-full flex-wrap gap-3 sm:w-auto">
        <ui-search-input
          class="min-w-56 flex-1"
          [(value)]="search"
          placeholder="Buscar por nome, SKU ou código de barras"
        />
        <label class="sr-only" for="category">Categoria</label>
        <select
          uiInput
          id="category"
          class="!w-auto"
          (change)="categoryId.set($any($event.target).value)"
        >
          <option value="">Todas as categorias</option>
          @for (c of categories(); track c.id) {
            <option [value]="c.id">{{ c.name }}</option>
          }
        </select>
      </div>
    </div>

    @if (selection().size > 0 && canWrite()) {
      <div
        class="flex flex-wrap items-center gap-3 rounded-xl border border-primary-muted bg-primary-soft px-4 py-2.5 text-sm"
        role="status"
      >
        <strong>{{ selection().size }} selecionado(s)</strong>
        <button uiButton size="sm" variant="secondary" type="button" (click)="bulkStatus(true)">
          Ativar
        </button>
        <button uiButton size="sm" variant="secondary" type="button" (click)="bulkStatus(false)">
          Inativar
        </button>
        <button
          type="button"
          class="ml-auto text-[13px] font-medium text-primary hover:underline"
          (click)="selection.set(emptySelection)"
        >
          Limpar seleção
        </button>
      </div>
    }
    <ui-card [flush]="true">
      @if (list.error()) {
        <p class="m-0 p-5 text-sm text-danger-fg" role="alert">{{ errorText() }}</p>
      }
      <ui-data-table
        [columns]="columns"
        [rows]="list.value()?.items ?? []"
        [loading]="list.isLoading()"
        [clickable]="canWrite()"
        [selectable]="canWrite()"
        [(selection)]="selection"
        [trackBy]="trackById"
        emptyTitle="Nenhum produto encontrado"
        emptyText="Ajuste os filtros ou cadastre um novo produto."
        (rowClick)="edit($event)"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('name') {
              <div class="flex items-center gap-3">
                @if (row.thumbnailUrl) {
                  <img
                    [src]="row.thumbnailUrl"
                    alt=""
                    class="h-10 w-10 shrink-0 rounded-lg object-cover"
                  />
                } @else {
                  <ui-avatar [name]="row.name" [size]="40" />
                }
                <div class="min-w-0">
                  <p class="m-0 truncate font-semibold">{{ row.name }}</p>
                  <p class="m-0 text-xs text-muted">{{ row.sku }}</p>
                </div>
              </div>
            }
            @case ('category') {
              {{ row.categoryName }}
            }
            @case ('price') {
              <span class="font-semibold">{{ row.salePrice | brl }}</span>
            }
            @case ('stock') {
              <span [class]="row.stock <= row.minStock ? 'font-semibold text-danger-fg' : ''">{{
                row.stock
              }}</span>
            }
            @case ('status') {
              <ui-status-pill [tone]="status_[row.status].tone">{{
                status_[row.status].label
              }}</ui-status-pill>
            }
            @case ('actions') {
              @if (canWrite()) {
                <button
                  type="button"
                  class="rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-track"
                  (click)="toggle($event, row)"
                >
                  {{ row.status === 'inactive' ? 'Ativar' : 'Inativar' }}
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
export class ProductsPage {
  private readonly api = inject(ProductsApi);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  protected readonly categories = inject(ReferenceData).categories;
  private readonly auth = inject(AuthStore);
  protected readonly canWrite = computed(() => this.auth.can('products:write'));

  protected readonly status = signal<string>('');
  /** Termo inicial vindo da busca global (?q=). */
  readonly q = input<string>();
  protected readonly search = linkedSignal(() => this.q() ?? '');
  protected readonly selection = signal<ReadonlySet<unknown>>(new Set());
  protected readonly emptySelection: ReadonlySet<unknown> = new Set();
  protected readonly categoryId = signal('');
  protected readonly pageSize = 20;
  /** Volta para a página 1 sempre que algum filtro muda. */
  protected readonly page = linkedSignal({
    source: () => ({ s: this.status(), q: this.search(), c: this.categoryId() }),
    computation: () => 1,
  });

  protected readonly status_: Record<string, { label: string; tone: Tone }> = STATUS;
  protected readonly columns: TableColumn[] = [
    { key: 'name', header: 'Produto' },
    { key: 'category', header: 'Categoria' },
    { key: 'price', header: 'Preço', align: 'right' },
    { key: 'stock', header: 'Estoque', align: 'right' },
    { key: 'status', header: 'Status' },
    { key: 'actions', header: '', align: 'right', width: '110px' },
  ];
  protected readonly trackById = (row: ProductListItem) => row.id;

  protected readonly list = rxResource({
    params: () => ({
      q: this.search(),
      status: (this.status() || undefined) as ProductStatus | undefined,
      categoryId: this.categoryId() || undefined,
      page: this.page(),
      pageSize: this.pageSize,
    }),
    stream: ({ params }) => this.api.list(params),
  });

  protected readonly counts = rxResource({ stream: () => this.api.counts() });
  protected readonly errorText = computed(() => errorMessage(this.list.error()));

  protected readonly chips = computed<ChipOption[]>(() => {
    const c = this.counts.value();
    return [
      { value: '', label: 'Todos', count: c?.all },
      { value: 'active', label: 'Ativos', count: c?.active },
      { value: 'out_of_stock', label: 'Sem estoque', count: c?.outOfStock },
      { value: 'inactive', label: 'Inativos', count: c?.inactive },
    ];
  });

  protected async importSheet() {
    const imported = await this.dialog.open<boolean>(ImportProductsDialog, undefined, '560px');
    if (imported) {
      this.list.reload();
      this.counts.reload();
    }
  }

  protected async bulkStatus(active: boolean) {
    const ids = [...this.selection()] as string[];
    const results = await Promise.allSettled(
      ids.map((id) => firstValueFrom(this.api.setStatus(id, { active }))),
    );
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed) this.toast.error(`${failed} produto(s) não puderam ser atualizados.`);
    else this.toast.success(active ? 'Produtos ativados.' : 'Produtos inativados.');
    this.selection.set(this.emptySelection);
    this.list.reload();
    this.counts.reload();
  }

  protected edit(row: ProductListItem) {
    void this.router.navigate(['/produtos', row.id]);
  }

  protected async toggle(event: Event, row: ProductListItem) {
    event.stopPropagation();
    const activate = row.status === 'inactive';
    if (
      !activate &&
      !(await this.dialog.confirm({
        title: 'Inativar produto',
        message: `"${row.name}" deixará de aparecer no PDV.`,
        confirmLabel: 'Inativar',
        danger: true,
      }))
    ) {
      return;
    }
    try {
      await firstValueFrom(this.api.setStatus(row.id, { active: activate }));
      this.toast.success(activate ? 'Produto ativado.' : 'Produto inativado.');
      this.list.reload();
      this.counts.reload();
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }
}

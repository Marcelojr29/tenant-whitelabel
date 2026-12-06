import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { EMPTY, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { DashboardApi } from '@core/api/dashboard.api';
import type { SearchResults } from '@core/models';
import { Icon } from './icon';

/**
 * Busca global do cabeçalho: produtos, pedidos e clientes num só campo.
 * Ao escolher um resultado, navega para a tela correspondente.
 */
@Component({
  selector: 'ui-global-search',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block', '(document:keydown.escape)': 'close()' },
  template: `
    <label class="relative block">
      <span class="sr-only">Buscar produto, pedido ou cliente</span>
      <ui-icon
        name="search"
        [size]="18"
        class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        autocomplete="off"
        class="h-11 w-full rounded-[10px] border border-line-strong bg-surface pr-3 pl-10 text-sm placeholder:text-muted md:w-[300px]"
        placeholder="Buscar produto, pedido ou cliente"
        [value]="text()"
        (input)="onInput($any($event.target).value)"
        (focus)="open.set(true)"
      />
    </label>
    @if (open() && text().trim().length >= 2) {
      <div
        class="absolute right-0 z-20 mt-2 w-full min-w-[300px] rounded-xl border border-line bg-surface p-2 shadow-lg"
        role="listbox"
      >
        @if (results.isLoading()) {
          <p class="m-0 px-3 py-2 text-sm text-muted">Buscando…</p>
        } @else if (empty()) {
          <p class="m-0 px-3 py-2 text-sm text-muted">Nada encontrado para “{{ text() }}”.</p>
        } @else {
          @let r = results.value();
          @if (r?.products?.length) {
            <p class="m-0 px-3 pt-2 pb-1 text-xs font-semibold text-muted">Produtos</p>
            @for (p of r!.products; track p.id) {
              <button type="button" [class]="item" (click)="go('/produtos/' + p.id)">
                <span class="truncate font-medium">{{ p.name }}</span>
                <span class="text-xs text-muted">{{ p.sku }}</span>
              </button>
            }
          }
          @if (r?.sales?.length) {
            <p class="m-0 px-3 pt-2 pb-1 text-xs font-semibold text-muted">Pedidos</p>
            @for (s of r!.sales; track s.id) {
              <button type="button" [class]="item" (click)="go('/vendas', s.number)">
                <span class="truncate font-medium">{{ s.number }}</span>
                <span class="text-xs text-muted">{{ s.customerName ?? 'Consumidor final' }}</span>
              </button>
            }
          }
          @if (r?.customers?.length) {
            <p class="m-0 px-3 pt-2 pb-1 text-xs font-semibold text-muted">Clientes</p>
            @for (c of r!.customers; track c.id) {
              <button type="button" [class]="item" (click)="go('/clientes', c.name)">
                <span class="truncate font-medium">{{ c.name }}</span>
              </button>
            }
          }
        }
      </div>
    }
  `,
})
export class GlobalSearch {
  private readonly api = inject(DashboardApi);
  private readonly router = inject(Router);

  protected readonly item =
    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-primary-soft';
  protected readonly text = signal('');
  protected readonly open = signal(false);

  private readonly debounced = toObservable(this.text).pipe(
    debounceTime(250),
    distinctUntilChanged(),
  );
  private readonly query = signal('');

  protected readonly results = rxResource({
    params: () => this.query() || undefined,
    stream: ({ params }) => this.api.search(params),
  });

  protected readonly empty = computed(() => {
    const r: SearchResults | undefined = this.results.value();
    return !!r && !r.products.length && !r.sales.length && !r.customers.length;
  });

  constructor() {
    this.debounced
      .pipe(switchMap((value) => (value.trim().length >= 2 ? of(value.trim()) : EMPTY)))
      .subscribe((value) => this.query.set(value));
  }

  protected onInput(value: string) {
    this.text.set(value);
    this.open.set(true);
  }

  protected close() {
    this.open.set(false);
  }

  protected go(path: string, q?: string) {
    this.open.set(false);
    this.text.set('');
    void this.router.navigate([path], { queryParams: q ? { q } : {} });
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { InventoryApi } from '@core/api/inventory.api';
import { UiInput } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';

export interface StockLine {
  variantId: string;
  label: string;
  sku: string;
  quantity: number | null;
  unitCost: number | null;
}

/** Busca produtos e monta a lista de itens (variação + quantidade [+ custo]) de uma operação de estoque. */
@Component({
  selector: 'twl-line-items-editor',
  imports: [UiInput, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <label class="sr-only" for="line-search">Buscar produto</label>
      <input
        uiInput
        id="line-search"
        type="search"
        placeholder="Buscar produto por nome ou SKU para adicionar"
        autocomplete="off"
        [value]="query()"
        (input)="query.set($any($event.target).value)"
      />
      @if (results.value()?.items?.length && query().length >= 2) {
        <ul
          class="absolute z-10 mt-1 max-h-56 w-full list-none overflow-y-auto rounded-[10px] border border-line-strong bg-surface p-1 shadow-lg"
        >
          @for (r of results.value()!.items; track r.variantId) {
            <li>
              <button
                type="button"
                class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-canvas"
                (click)="add(r)"
              >
                <span class="truncate">{{ label(r.productName, r.variantLabel) }}</span>
                <span class="shrink-0 text-xs text-muted">{{ r.sku }}</span>
              </button>
            </li>
          }
        </ul>
      }
    </div>

    @if (lines().length) {
      <ul class="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        @for (line of lines(); track line.variantId; let i = $index) {
          <li
            class="grid grid-cols-[1fr_96px_auto] items-center gap-2 sm:grid-cols-[1fr_96px_120px_auto]"
          >
            <div class="min-w-0">
              <p class="m-0 truncate text-sm font-medium">{{ line.label }}</p>
              <p class="m-0 text-xs text-muted">{{ line.sku }}</p>
            </div>
            <input
              uiInput
              type="number"
              min="0"
              [attr.aria-label]="quantityLabel() + ' de ' + line.label"
              [value]="line.quantity ?? ''"
              (input)="patch(i, 'quantity', $any($event.target).value)"
            />
            @if (showCost()) {
              <input
                uiInput
                type="number"
                min="0"
                step="0.01"
                class="hidden sm:block"
                placeholder="Custo un."
                [attr.aria-label]="'Custo de ' + line.label"
                [value]="line.unitCost ?? ''"
                (input)="patch(i, 'unitCost', $any($event.target).value)"
              />
            }
            <button
              type="button"
              class="rounded-lg p-2 text-muted hover:bg-danger-bg hover:text-danger-fg"
              [attr.aria-label]="'Remover ' + line.label"
              (click)="remove(i)"
            >
              <ui-icon name="trash" [size]="16" />
            </button>
          </li>
        }
      </ul>
    } @else {
      <p class="m-0 mt-3 text-[13px] text-muted">Nenhum item adicionado.</p>
    }
  `,
})
export class LineItemsEditor {
  private readonly api = inject(InventoryApi);

  readonly lines = model<StockLine[]>([]);
  readonly showCost = input(false);
  readonly quantityLabel = input('Quantidade');

  protected readonly query = signal('');
  protected readonly results = rxResource({
    params: () => (this.query().length >= 2 ? this.query() : undefined),
    stream: ({ params }) => this.api.positions({ q: params, pageSize: 8 }),
  });
  protected readonly hasLines = computed(() => this.lines().length > 0);

  protected label(name: string, variant: string | null): string {
    return variant ? `${name} · ${variant}` : name;
  }

  protected add(r: {
    variantId: string;
    productName: string;
    variantLabel: string | null;
    sku: string;
  }) {
    this.query.set('');
    if (this.lines().some((l) => l.variantId === r.variantId)) return;
    this.lines.update((list) => [
      ...list,
      {
        variantId: r.variantId,
        label: this.label(r.productName, r.variantLabel),
        sku: r.sku,
        quantity: 1,
        unitCost: null,
      },
    ]);
  }

  protected patch(index: number, key: 'quantity' | 'unitCost', raw: string) {
    const value = raw === '' ? null : Number(raw);
    this.lines.update((list) => list.map((l, i) => (i === index ? { ...l, [key]: value } : l)));
  }

  protected remove(index: number) {
    this.lines.update((list) => list.filter((_, i) => i !== index));
  }
}

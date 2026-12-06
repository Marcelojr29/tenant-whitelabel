import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { Icon } from './icon';

/** Rodapé de paginação: "Mostrando 1–20 de 248" + botões anterior/próxima. */
@Component({
  selector: 'ui-pagination',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[13px] text-muted',
  },
  template: `
    <span>Mostrando {{ from() }}–{{ to() }} de {{ total() }}</span>
    <div class="flex items-center gap-1">
      <button
        type="button"
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong hover:bg-canvas disabled:opacity-40"
        aria-label="Página anterior"
        [disabled]="page() <= 1"
        (click)="page.set(page() - 1)"
      >
        <ui-icon name="chevron-left" [size]="16" />
      </button>
      <span class="px-2 font-medium text-ink-2">{{ page() }} / {{ pages() }}</span>
      <button
        type="button"
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong hover:bg-canvas disabled:opacity-40"
        aria-label="Próxima página"
        [disabled]="page() >= pages()"
        (click)="page.set(page() + 1)"
      >
        <ui-icon name="chevron-right" [size]="16" />
      </button>
    </div>
  `,
})
export class Pagination {
  readonly page = model(1);
  readonly pageSize = input(20);
  readonly total = input(0);

  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  protected readonly from = computed(() =>
    this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1,
  );
  protected readonly to = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
}

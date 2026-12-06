import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  TemplateRef,
  contentChild,
  input,
  model,
  output,
} from '@angular/core';
import { EmptyState } from './empty-state';

export interface TableColumn {
  /** Identificador passado ao template de célula. */
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  /** Largura CSS opcional (ex.: '120px'). */
  width?: string;
}

export interface CellContext<T> {
  $implicit: T;
  column: TableColumn;
  index: number;
}

/** Marca o `<ng-template>` que renderiza cada célula: `<ng-template uiCell let-row let-col="column">` */
@Directive({ selector: 'ng-template[uiCell]' })
export class UiCell {
  static ngTemplateContextGuard(_dir: UiCell, ctx: unknown): ctx is CellContext<any> {
    return true;
  }
}

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' } as const;

/**
 * Tabela genérica. Colunas por configuração, células por template:
 *
 *   <ui-data-table [columns]="cols" [rows]="items()" [loading]="loading()" (rowClick)="open($event)">
 *     <ng-template uiCell let-row let-col="column">
 *       @switch (col.key) { @case ('name') { {{ row.name }} } }
 *     </ng-template>
 *   </ui-data-table>
 */
@Component({
  selector: 'ui-data-table',
  imports: [NgTemplateOutlet, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'scrollbar-thin block overflow-x-auto' },
  template: `
    <table class="w-full border-collapse text-sm">
      <thead>
        <tr class="border-b border-line bg-canvas text-left text-xs font-semibold text-muted">
          @if (selectable()) {
            <th scope="col" class="w-10 py-3 pr-0 pl-5">
              <input
                type="checkbox"
                class="h-4 w-4 cursor-pointer"
                aria-label="Selecionar todos"
                [checked]="allSelected()"
                [indeterminate]="someSelected()"
                (change)="toggleAll($any($event.target).checked)"
              />
            </th>
          }
          @for (col of columns(); track col.key) {
            <th
              scope="col"
              class="px-5 py-3 font-semibold"
              [class]="align(col)"
              [style.width]="col.width ?? null"
            >
              {{ col.header }}
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @if (loading()) {
          @for (n of skeletonRows; track n) {
            <tr class="border-b border-line-soft">
              @if (selectable()) {
                <td class="py-4 pr-0 pl-5"></td>
              }
              @for (col of columns(); track col.key) {
                <td class="px-5 py-4">
                  <div class="h-3.5 w-3/4 animate-pulse rounded bg-track"></div>
                </td>
              }
            </tr>
          }
        } @else {
          @for (row of rows(); track trackBy()(row, $index); let i = $index) {
            <tr
              class="border-b border-line-soft last:border-b-0"
              [class]="rowClass(row, i)"
              [attr.tabindex]="clickable() ? 0 : null"
              (click)="clickable() && rowClick.emit(row)"
              (keydown.enter)="clickable() && rowClick.emit(row)"
            >
              @if (selectable()) {
                <td class="w-10 py-3.5 pr-0 pl-5" (click)="$event.stopPropagation()">
                  <input
                    type="checkbox"
                    class="h-4 w-4 cursor-pointer"
                    aria-label="Selecionar linha"
                    [checked]="isSelected(row, i)"
                    (change)="toggle(row, i, $any($event.target).checked)"
                  />
                </td>
              }
              @for (col of columns(); track col.key) {
                <td class="px-5 py-3.5" [class]="align(col)">
                  <ng-container
                    [ngTemplateOutlet]="cell()"
                    [ngTemplateOutletContext]="{ $implicit: row, column: col, index: i }"
                  />
                </td>
              }
            </tr>
          }
        }
      </tbody>
    </table>
    @if (!loading() && rows().length === 0) {
      <ui-empty-state [title]="emptyTitle()" [text]="emptyText()" />
    }
  `,
})
export class DataTable<T = unknown> {
  readonly columns = input.required<TableColumn[]>();
  readonly rows = input.required<readonly T[]>();
  readonly loading = input(false);
  readonly clickable = input(false);
  readonly emptyTitle = input('Nenhum registro encontrado');
  readonly emptyText = input<string>();
  readonly trackBy = input<(row: T, index: number) => unknown>((_row, index) => index);
  readonly rowClick = output<T>();
  /** Mostra uma coluna de checkboxes; as chaves selecionadas (resultado de `trackBy`) ficam em `selection`. */
  /** Destaca a linha cuja chave (`trackBy`) é igual a esta (ex.: item aberto no painel de detalhe). */
  readonly activeKey = input<unknown>();
  readonly selectable = input(false);
  readonly selection = model<ReadonlySet<unknown>>(new Set());

  protected readonly cell = contentChild.required(UiCell, { read: TemplateRef });
  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  protected rowClass(row: T, index: number): string {
    const active = this.activeKey() != null && this.trackBy()(row, index) === this.activeKey();
    return (
      (this.clickable() ? 'cursor-pointer hover:bg-canvas ' : '') +
      (active ? 'bg-primary-soft' : '')
    );
  }

  protected isSelected(row: T, index: number): boolean {
    return this.selection().has(this.trackBy()(row, index));
  }

  protected toggle(row: T, index: number, checked: boolean) {
    const next = new Set(this.selection());
    const key = this.trackBy()(row, index);
    if (checked) next.add(key);
    else next.delete(key);
    this.selection.set(next);
  }

  protected allSelected(): boolean {
    const rows = this.rows();
    return rows.length > 0 && rows.every((row, i) => this.isSelected(row, i));
  }

  protected someSelected(): boolean {
    return !this.allSelected() && this.rows().some((row, i) => this.isSelected(row, i));
  }

  protected toggleAll(checked: boolean) {
    const next = new Set(this.selection());
    this.rows().forEach((row, i) => {
      const key = this.trackBy()(row, i);
      if (checked) next.add(key);
      else next.delete(key);
    });
    this.selection.set(next);
  }

  protected align(col: TableColumn): string {
    return ALIGN[col.align ?? 'left'];
  }
}

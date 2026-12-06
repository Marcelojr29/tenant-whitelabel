import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { PlatformApi } from '@core/api/platform.api';
import type { Invoice, InvoiceStatus } from '@core/models';
import { BrlPipe, DateBrPipe } from '@shared/format';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { FilterChips } from '@shared/ui/filter-chips';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { StatusPill, Tone } from '@shared/ui/status-pill';

const STATUS: Record<InvoiceStatus, { label: string; tone: Tone }> = {
  paid: { label: 'Paga', tone: 'success' },
  open: { label: 'Em aberto', tone: 'info' },
  overdue: { label: 'Vencida', tone: 'danger' },
};

/** Faturas das assinaturas dos tenants. */
@Component({
  selector: 'twl-invoices-page',
  imports: [
    PageHeader,
    FilterChips,
    Card,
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
    <ui-page-header title="Faturamento" eyebrow="Plataforma" />
    <ui-filter-chips [options]="chips" [(value)]="status" label="Situação das faturas" />
    <ui-card [flush]="true">
      <ui-data-table
        [columns]="columns"
        [rows]="list.value()?.items ?? []"
        [loading]="list.isLoading()"
        [trackBy]="trackById"
        emptyTitle="Nenhuma fatura encontrada"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('company') {
              <span class="font-semibold">{{ row.companyName }}</span>
            }
            @case ('reference') {
              {{ monthLabel(row.reference) }}
            }
            @case ('due') {
              {{ row.dueDate | dateBr }}
            }
            @case ('amount') {
              <span class="font-semibold">{{ row.amount | brl }}</span>
            }
            @case ('status') {
              <ui-status-pill [tone]="statusMap[row.status].tone">{{
                statusMap[row.status].label
              }}</ui-status-pill>
            }
          }
        </ng-template>
      </ui-data-table>
      <ui-pagination [(page)]="page" [pageSize]="pageSize" [total]="list.value()?.total ?? 0" />
    </ui-card>
  `,
})
export class InvoicesPage {
  private readonly api = inject(PlatformApi);
  protected readonly statusMap: Record<string, { label: string; tone: Tone }> = STATUS;
  protected readonly chips = [
    { value: '', label: 'Todas' },
    { value: 'open', label: 'Em aberto' },
    { value: 'overdue', label: 'Vencidas' },
    { value: 'paid', label: 'Pagas' },
  ];
  protected readonly status = signal('');
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({ source: () => this.status(), computation: () => 1 });

  protected readonly columns: TableColumn[] = [
    { key: 'company', header: 'Empresa' },
    { key: 'reference', header: 'Competência' },
    { key: 'due', header: 'Vencimento' },
    { key: 'amount', header: 'Valor', align: 'right' },
    { key: 'status', header: 'Situação' },
  ];
  protected readonly trackById = (row: Invoice) => row.id;

  protected readonly list = rxResource({
    params: () => ({
      status: (this.status() || undefined) as InvoiceStatus | undefined,
      page: this.page(),
      pageSize: this.pageSize,
    }),
    stream: ({ params }) => this.api.invoices(params),
  });

  /** '2026-12' → '12/2026' */
  protected monthLabel(reference: string) {
    const [y, m] = reference.split('-');
    return `${m}/${y}`;
  }
}

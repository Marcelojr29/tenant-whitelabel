import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { PlatformApi } from '@core/api/platform.api';
import { errorMessage } from '@core/http/api-error';
import type { SupportTicket, TicketPriority, TicketStatus } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { formatDateTime } from '@shared/format';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { UiInput } from '@shared/ui/field';
import { FilterChips } from '@shared/ui/filter-chips';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { StatusPill, Tone } from '@shared/ui/status-pill';

const PRIORITY: Record<TicketPriority, { label: string; tone: Tone }> = {
  low: { label: 'Baixa', tone: 'neutral' },
  normal: { label: 'Normal', tone: 'info' },
  high: { label: 'Alta', tone: 'danger' },
};
const STATUS: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'Aberto' },
  { value: 'in_progress', label: 'Em andamento' },
  { value: 'resolved', label: 'Resolvido' },
];

/** Fila de chamados de suporte dos tenants. */
@Component({
  selector: 'twl-support-page',
  imports: [PageHeader, FilterChips, Card, DataTable, UiCell, Pagination, StatusPill, UiInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Suporte" eyebrow="Plataforma" />
    <ui-filter-chips [options]="chips" [(value)]="status" label="Situação dos chamados" />
    <ui-card [flush]="true">
      <ui-data-table
        [columns]="columns"
        [rows]="list.value()?.items ?? []"
        [loading]="list.isLoading()"
        [trackBy]="trackById"
        emptyTitle="Nenhum chamado encontrado"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('subject') {
              <span class="font-semibold">{{ row.subject }}</span>
            }
            @case ('company') {
              {{ row.companyName }}
            }
            @case ('priority') {
              <ui-status-pill [tone]="priorityMap[row.priority].tone">{{
                priorityMap[row.priority].label
              }}</ui-status-pill>
            }
            @case ('created') {
              {{ dateTime(row.createdAt) }}
            }
            @case ('status') {
              <label class="sr-only" [for]="'t-' + row.id">Situação de {{ row.subject }}</label>
              <select
                uiInput
                [id]="'t-' + row.id"
                class="!h-9 !w-40 text-[13px]"
                (change)="setStatus(row, $any($event.target).value)"
              >
                @for (s of statuses; track s.value) {
                  <option [value]="s.value" [selected]="s.value === row.status">
                    {{ s.label }}
                  </option>
                }
              </select>
            }
          }
        </ng-template>
      </ui-data-table>
      <ui-pagination [(page)]="page" [pageSize]="pageSize" [total]="list.value()?.total ?? 0" />
    </ui-card>
  `,
})
export class SupportPage {
  private readonly api = inject(PlatformApi);
  private readonly toast = inject(ToastService);

  protected readonly priorityMap: Record<string, { label: string; tone: Tone }> = PRIORITY;
  protected readonly statuses = STATUS;
  protected readonly dateTime = formatDateTime;
  protected readonly chips = [{ value: '', label: 'Todos' }, ...STATUS];
  protected readonly status = signal('');
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({ source: () => this.status(), computation: () => 1 });

  protected readonly columns: TableColumn[] = [
    { key: 'subject', header: 'Assunto' },
    { key: 'company', header: 'Empresa' },
    { key: 'priority', header: 'Prioridade' },
    { key: 'created', header: 'Aberto em' },
    { key: 'status', header: 'Situação', width: '180px' },
  ];
  protected readonly trackById = (row: SupportTicket) => row.id;

  protected readonly list = rxResource({
    params: () => ({
      status: (this.status() || undefined) as TicketStatus | undefined,
      page: this.page(),
      pageSize: this.pageSize,
    }),
    stream: ({ params }) => this.api.tickets(params),
  });

  protected async setStatus(ticket: SupportTicket, status: TicketStatus) {
    try {
      await firstValueFrom(this.api.updateTicket(ticket.id, { status }));
      this.toast.success('Chamado atualizado.');
      this.list.reload();
    } catch (error) {
      this.toast.error(errorMessage(error));
      this.list.reload();
    }
  }
}

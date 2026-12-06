import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { PlatformApi } from '@core/api/platform.api';
import type { AuditLog } from '@core/models';
import { formatDateTime } from '@shared/format';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { SearchInput } from '@shared/ui/search-input';

/** Trilha de auditoria: quem fez o quê, em qual recurso e de qual IP. */
@Component({
  selector: 'twl-audit-logs-page',
  imports: [PageHeader, SearchInput, Card, DataTable, UiCell, Pagination],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Logs de auditoria" eyebrow="Plataforma">
      <ui-search-input class="w-64" [(value)]="search" placeholder="Buscar por usuário ou ação" />
    </ui-page-header>
    <ui-card [flush]="true">
      <ui-data-table
        [columns]="columns"
        [rows]="list.value()?.items ?? []"
        [loading]="list.isLoading()"
        [trackBy]="trackById"
        emptyTitle="Nenhum registro encontrado"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('at') {
              {{ dateTime(row.at) }}
            }
            @case ('actor') {
              <span class="font-semibold">{{ row.actor }}</span>
            }
            @case ('action') {
              <code class="rounded bg-track px-1.5 py-0.5 text-xs">{{ row.action }}</code>
            }
            @case ('target') {
              {{ row.target }}
            }
            @case ('ip') {
              <span class="text-muted">{{ row.ip }}</span>
            }
          }
        </ng-template>
      </ui-data-table>
      <ui-pagination [(page)]="page" [pageSize]="pageSize" [total]="list.value()?.total ?? 0" />
    </ui-card>
  `,
})
export class AuditLogsPage {
  private readonly api = inject(PlatformApi);
  protected readonly dateTime = formatDateTime;
  protected readonly search = signal('');
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({ source: () => this.search(), computation: () => 1 });

  protected readonly columns: TableColumn[] = [
    { key: 'at', header: 'Data e hora' },
    { key: 'actor', header: 'Usuário' },
    { key: 'action', header: 'Ação' },
    { key: 'target', header: 'Recurso' },
    { key: 'ip', header: 'IP' },
  ];
  protected readonly trackById = (row: AuditLog) => row.id;

  protected readonly list = rxResource({
    params: () => ({ q: this.search(), page: this.page(), pageSize: this.pageSize }),
    stream: ({ params }) => this.api.auditLogs(params),
  });
}

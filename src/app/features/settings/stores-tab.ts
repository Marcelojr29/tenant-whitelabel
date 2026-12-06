import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { SettingsApi } from '@core/api/settings.api';
import type { StoreSetting } from '@core/models';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { DialogService } from '@shared/ui/dialog';
import { Icon } from '@shared/ui/icon';
import { StatusPill } from '@shared/ui/status-pill';
import { StoreDialog } from './store-dialog';

@Component({
  selector: 'twl-stores-tab',
  imports: [Card, Button, Icon, DataTable, UiCell, StatusPill],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card title="Filiais" [flush]="true">
      <button cardActions uiButton size="sm" type="button" (click)="open(null)">
        <ui-icon name="plus" [size]="16" /> Nova filial
      </button>
      <ui-data-table
        [columns]="columns"
        [rows]="stores.value() ?? []"
        [loading]="stores.isLoading()"
        [clickable]="true"
        [trackBy]="trackById"
        (rowClick)="open($event)"
        emptyTitle="Nenhuma filial cadastrada"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('name') {
              <span class="font-semibold">{{ row.name }}</span>
            }
            @case ('city') {
              {{ row.address ? row.address.city + ' - ' + row.address.state : '—' }}
            }
            @case ('phone') {
              {{ row.phone || '—' }}
            }
            @case ('status') {
              <ui-status-pill [tone]="row.active ? 'success' : 'neutral'">{{
                row.active ? 'Ativa' : 'Inativa'
              }}</ui-status-pill>
            }
          }
        </ng-template>
      </ui-data-table>
    </ui-card>
  `,
})
export class StoresTab {
  private readonly api = inject(SettingsApi);
  private readonly dialog = inject(DialogService);
  private readonly reference = inject(ReferenceData);

  protected readonly stores = rxResource({ stream: () => this.api.stores() });
  protected readonly columns: TableColumn[] = [
    { key: 'name', header: 'Filial' },
    { key: 'code', header: 'Código' },
    { key: 'city', header: 'Cidade' },
    { key: 'phone', header: 'Telefone' },
    { key: 'status', header: 'Situação' },
  ];
  protected readonly trackById = (row: StoreSetting) => row.id;

  protected async open(store: StoreSetting | null) {
    if (await this.dialog.open<boolean>(StoreDialog, store, '640px')) {
      this.stores.reload();
      this.reference.reload();
    }
  }
}

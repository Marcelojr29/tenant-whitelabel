import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { SettingsApi } from '@core/api/settings.api';
import type { UserAccount } from '@core/models';
import { ROLE_LABEL } from '@shared/labels';
import { Avatar } from '@shared/ui/avatar';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { DialogService } from '@shared/ui/dialog';
import { Icon } from '@shared/ui/icon';
import { StatusPill } from '@shared/ui/status-pill';
import { UserDialog } from './user-dialog';

@Component({
  selector: 'twl-users-tab',
  imports: [Card, Button, Icon, DataTable, UiCell, StatusPill, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card title="Usuários e permissões" [flush]="true">
      <button cardActions uiButton size="sm" type="button" (click)="open(null)">
        <ui-icon name="user-plus" [size]="16" /> Novo usuário
      </button>
      <ui-data-table
        [columns]="columns"
        [rows]="users.value() ?? []"
        [loading]="users.isLoading()"
        [clickable]="true"
        [trackBy]="trackById"
        (rowClick)="open($event)"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('name') {
              <div class="flex items-center gap-3">
                <ui-avatar [name]="row.name" [soft]="true" />
                <div class="min-w-0">
                  <p class="m-0 truncate font-semibold">{{ row.name }}</p>
                  <p class="m-0 truncate text-xs text-muted">{{ row.email }}</p>
                </div>
              </div>
            }
            @case ('role') {
              {{ roleLabel[row.role] }}
            }
            @case ('status') {
              <ui-status-pill [tone]="row.active ? 'success' : 'neutral'">{{
                row.active ? 'Ativo' : 'Inativo'
              }}</ui-status-pill>
            }
          }
        </ng-template>
      </ui-data-table>
    </ui-card>
  `,
})
export class UsersTab {
  private readonly api = inject(SettingsApi);
  private readonly dialog = inject(DialogService);
  protected readonly roleLabel: Record<string, string> = ROLE_LABEL;
  protected readonly users = rxResource({ stream: () => this.api.users() });
  protected readonly columns: TableColumn[] = [
    { key: 'name', header: 'Usuário' },
    { key: 'role', header: 'Perfil' },
    { key: 'status', header: 'Situação' },
  ];
  protected readonly trackById = (row: UserAccount) => row.id;

  protected async open(user: UserAccount | null) {
    if (await this.dialog.open<boolean, UserAccount | null>(UserDialog, user, '600px'))
      this.users.reload();
  }
}

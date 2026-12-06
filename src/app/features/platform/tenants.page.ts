import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { PlatformApi } from '@core/api/platform.api';
import { errorMessage } from '@core/http/api-error';
import type { ModuleKey, PlanKey, TenantStatus, TenantSummary } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { BrlPipe, int } from '@shared/format';
import { MODULE_SHORT, PLAN_LABEL } from '@shared/labels';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { DataTable, TableColumn, UiCell } from '@shared/ui/data-table';
import { DialogService } from '@shared/ui/dialog';
import { UiInput } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';
import { KpiCard } from '@shared/ui/kpi-card';
import { PageHeader } from '@shared/ui/page-header';
import { Pagination } from '@shared/ui/pagination';
import { SearchInput } from '@shared/ui/search-input';
import { StatusPill, Tone } from '@shared/ui/status-pill';
import { TenantCreateDialog } from './tenant-create-dialog';

const STATUS: Record<TenantStatus, { label: string; tone: Tone }> = {
  active: { label: 'Ativo', tone: 'success' },
  trial: { label: 'Teste', tone: 'info' },
  past_due: { label: 'Inadimplente', tone: 'danger' },
  suspended: { label: 'Suspenso', tone: 'neutral' },
};

@Component({
  selector: 'twl-tenants-page',
  imports: [
    PageHeader,
    Button,
    Icon,
    KpiCard,
    Card,
    SearchInput,
    UiInput,
    DataTable,
    UiCell,
    Pagination,
    StatusPill,
    BrlPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Tenants" eyebrow="Gestão da plataforma">
      <button uiButton type="button" (click)="create()">
        <ui-icon name="plus" [size]="18" /> Novo tenant
      </button>
    </ui-page-header>

    <section
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Indicadores da plataforma"
    >
      <ui-kpi-card
        label="Tenants ativos"
        [value]="stats.value() ? int(stats.value()!.activeTenants) : '…'"
      />
      <ui-kpi-card
        label="Receita mensal (MRR)"
        [value]="stats.value() ? (stats.value()!.monthlyRecurringRevenue | brl) : '…'"
      />
      <ui-kpi-card
        label="Em teste"
        [value]="stats.value() ? int(stats.value()!.trialTenants) : '…'"
      />
      <ui-kpi-card
        label="Inadimplentes"
        [value]="stats.value() ? int(stats.value()!.pastDueTenants) : '…'"
        [valueTone]="(stats.value()?.pastDueTenants ?? 0) > 0 ? 'danger' : 'default'"
      />
    </section>

    <div class="flex flex-wrap gap-3">
      <ui-search-input
        class="min-w-56 flex-1"
        [(value)]="search"
        placeholder="Buscar por empresa ou domínio"
      />
      <label class="sr-only" for="t-status">Situação</label>
      <select
        uiInput
        id="t-status"
        class="!w-auto"
        (change)="status.set($any($event.target).value)"
      >
        <option value="">Todas as situações</option>
        @for (s of statusKeys; track s) {
          <option [value]="s">{{ statusMap[s].label }}</option>
        }
      </select>
      <label class="sr-only" for="t-plan">Plano</label>
      <select uiInput id="t-plan" class="!w-auto" (change)="plan.set($any($event.target).value)">
        <option value="">Todos os planos</option>
        @for (p of planKeys; track p) {
          <option [value]="p">{{ planLabel[p] }}</option>
        }
      </select>
    </div>

    <ui-card [flush]="true">
      <ui-data-table
        [columns]="columns"
        [rows]="list.value()?.items ?? []"
        [loading]="list.isLoading()"
        [trackBy]="trackById"
        emptyTitle="Nenhum tenant encontrado"
      >
        <ng-template uiCell let-row let-col="column">
          @switch (col.key) {
            @case ('company') {
              <span class="font-semibold">{{ row.companyName }}</span>
            }
            @case ('domain') {
              <span class="text-ink-2">{{ row.domain }}</span>
            }
            @case ('modules') {
              <span
                class="block max-w-40 truncate text-[13px] text-ink-2"
                [title]="modulesOf(row)"
                >{{ modulesOf(row) }}</span
              >
            }
            @case ('color') {
              <span
                class="inline-block h-[22px] w-[22px] rounded-full align-middle"
                [style.background]="row.primaryColor"
                role="img"
                aria-label="Cor da marca"
              ></span>
            }
            @case ('plan') {
              {{ planLabel[row.plan] }}
            }
            @case ('users') {
              {{ row.usersCount }}
            }
            @case ('status') {
              <ui-status-pill [tone]="statusMap[row.status].tone">{{
                statusMap[row.status].label
              }}</ui-status-pill>
            }
            @case ('actions') {
              <button
                type="button"
                class="rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-track"
                (click)="toggleSuspend(row)"
              >
                {{ row.status === 'suspended' ? 'Reativar' : 'Suspender' }}
              </button>
            }
          }
        </ng-template>
      </ui-data-table>
      <ui-pagination [(page)]="page" [pageSize]="pageSize" [total]="list.value()?.total ?? 0" />
    </ui-card>
  `,
})
export class TenantsPage {
  private readonly api = inject(PlatformApi);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly statusMap: Record<string, { label: string; tone: Tone }> = STATUS;
  protected readonly statusKeys = Object.keys(STATUS) as TenantStatus[];
  protected readonly planLabel: Record<string, string> = PLAN_LABEL;
  protected readonly planKeys = Object.keys(PLAN_LABEL) as PlanKey[];
  protected readonly int = int;
  protected readonly modulesOf = (t: TenantSummary) =>
    t.modules.map((m: ModuleKey) => MODULE_SHORT[m]).join(', ');

  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly plan = signal('');
  protected readonly pageSize = 20;
  protected readonly page = linkedSignal({
    source: () => [this.search(), this.status(), this.plan()],
    computation: () => 1,
  });

  protected readonly columns: TableColumn[] = [
    { key: 'company', header: 'Empresa' },
    { key: 'domain', header: 'Domínio' },
    { key: 'plan', header: 'Plano' },
    { key: 'modules', header: 'Módulos' },
    { key: 'users', header: 'Usuários', align: 'right' },
    { key: 'status', header: 'Status' },
    { key: 'color', header: 'Cor', align: 'center', width: '56px' },
    { key: 'actions', header: '', align: 'right', width: '110px' },
  ];
  protected readonly trackById = (row: TenantSummary) => row.id;

  protected readonly stats = rxResource({ stream: () => this.api.stats() });
  protected readonly list = rxResource({
    params: () => ({
      q: this.search(),
      status: (this.status() || undefined) as TenantStatus | undefined,
      plan: (this.plan() || undefined) as PlanKey | undefined,
      page: this.page(),
      pageSize: this.pageSize,
    }),
    stream: ({ params }) => this.api.tenants(params),
  });

  protected async create() {
    if (await this.dialog.open<boolean>(TenantCreateDialog, undefined, '640px')) {
      this.list.reload();
      this.stats.reload();
    }
  }

  protected async toggleSuspend(tenant: TenantSummary) {
    const suspend = tenant.status !== 'suspended';
    if (
      suspend &&
      !(await this.dialog.confirm({
        title: 'Suspender tenant',
        message: `${tenant.companyName} perderá o acesso ao sistema.`,
        confirmLabel: 'Suspender',
        danger: true,
      }))
    )
      return;
    try {
      await firstValueFrom(
        this.api.updateTenant(tenant.id, { status: suspend ? 'suspended' : 'active' }),
      );
      this.toast.success(suspend ? 'Tenant suspenso.' : 'Tenant reativado.');
      this.list.reload();
      this.stats.reload();
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }
}

import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { InventoryApi } from '@core/api/inventory.api';
import { errorMessage } from '@core/http/api-error';
import type { AdjustmentReason } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { fieldError } from '@shared/forms';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Field, UiInput } from '@shared/ui/field';
import { LineItemsEditor, StockLine } from './line-items-editor';

export type StockOperation = 'entry' | 'transfer' | 'adjustment';

const TITLES: Record<StockOperation, { title: string; subtitle: string; submit: string }> = {
  entry: {
    title: 'Entrada de mercadoria',
    subtitle: 'Registre a chegada de produtos no estoque.',
    submit: 'Registrar entrada',
  },
  transfer: {
    title: 'Transferência entre lojas',
    subtitle: 'Mova produtos de uma loja para outra.',
    submit: 'Transferir',
  },
  adjustment: {
    title: 'Ajuste de inventário',
    subtitle: 'Informe a contagem real; o sistema calcula a diferença.',
    submit: 'Aplicar ajuste',
  },
};

/** Diálogo único para entrada, transferência e ajuste (muda só o cabeçalho do formulário). */
@Component({
  selector: 'twl-stock-operation-dialog',
  imports: [DialogShell, FormField, Field, UiInput, Button, LineItemsEditor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell [title]="text.title" [subtitle]="text.subtitle">
      <form id="stock-form" class="flex flex-col gap-4" novalidate (submit)="onSubmit($event)">
        <div class="grid gap-4 sm:grid-cols-2">
          <ui-field
            [label]="mode === 'transfer' ? 'Loja de origem' : 'Loja'"
            forId="storeId"
            [error]="err(f.storeId)"
          >
            <select uiInput id="storeId" [formField]="f.storeId">
              <option value="">Selecione</option>
              @for (s of stores(); track s.id) {
                <option [value]="s.id">{{ s.name }}</option>
              }
            </select>
          </ui-field>

          @switch (mode) {
            @case ('entry') {
              <ui-field label="Fornecedor" forId="supplierId" [optional]="true">
                <select uiInput id="supplierId" [formField]="f.supplierId">
                  <option value="">—</option>
                  @for (s of suppliers(); track s.id) {
                    <option [value]="s.id">{{ s.name }}</option>
                  }
                </select>
              </ui-field>
              <ui-field label="Nota fiscal" forId="invoice" [optional]="true">
                <input uiInput id="invoice" [formField]="f.invoiceNumber" />
              </ui-field>
            }
            @case ('transfer') {
              <ui-field label="Loja de destino" forId="toStoreId" [error]="err(f.toStoreId)">
                <select uiInput id="toStoreId" [formField]="f.toStoreId">
                  <option value="">Selecione</option>
                  @for (s of stores(); track s.id) {
                    <option [value]="s.id">{{ s.name }}</option>
                  }
                </select>
              </ui-field>
            }
            @case ('adjustment') {
              <ui-field label="Motivo" forId="reason">
                <select uiInput id="reason" [formField]="f.reason">
                  @for (r of reasons; track r.value) {
                    <option [value]="r.value">{{ r.label }}</option>
                  }
                </select>
              </ui-field>
            }
          }
          @if (mode !== 'entry') {
            <ui-field class="sm:col-span-2" label="Observação" forId="note" [optional]="true">
              <input uiInput id="note" [formField]="f.note" />
            </ui-field>
          }
        </div>

        <twl-line-items-editor
          [(lines)]="lines"
          [showCost]="mode === 'entry'"
          [quantityLabel]="mode === 'adjustment' ? 'Contagem' : 'Quantidade'"
        />

        @if (formError()) {
          <p class="m-0 rounded-lg bg-danger-bg px-3 py-2 text-[13px] text-danger-fg" role="alert">
            {{ formError() }}
          </p>
        }
      </form>

      <ng-container dialogFooter>
        <button uiButton variant="secondary" type="button" (click)="ref.close(false)">
          Cancelar
        </button>
        <button uiButton type="submit" form="stock-form" [disabled]="f().submitting()">
          {{ text.submit }}
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class StockOperationDialog {
  protected readonly mode = inject<StockOperation>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(InventoryApi);
  private readonly toast = inject(ToastService);
  private readonly refs = inject(ReferenceData);

  protected readonly text = TITLES[this.mode];
  protected readonly stores = computed(() => this.refs.stores().filter((s) => s.active));
  protected readonly suppliers = this.refs.suppliers;
  protected readonly err = fieldError;
  protected readonly reasons: { value: AdjustmentReason; label: string }[] = [
    { value: 'inventory_count', label: 'Contagem de inventário' },
    { value: 'loss', label: 'Perda' },
    { value: 'damage', label: 'Avaria' },
    { value: 'other', label: 'Outro' },
  ];

  protected readonly lines = signal<StockLine[]>([]);
  protected readonly formError = signal<string | null>(null);
  private readonly model = signal({
    storeId: '',
    toStoreId: '',
    supplierId: '',
    invoiceNumber: '',
    reason: 'inventory_count' as AdjustmentReason,
    note: '',
  });
  protected readonly f = form(this.model, (p) => {
    required(p.storeId, { message: 'Selecione a loja.' });
    required(p.toStoreId, {
      message: 'Selecione a loja de destino.',
      when: () => this.mode === 'transfer',
    });
  });

  protected onSubmit(event: Event) {
    event.preventDefault();
    this.formError.set(null);
    const valid = this.lines().filter(
      (l) =>
        l.quantity !== null && l.quantity >= 0 && (this.mode === 'adjustment' || l.quantity > 0),
    );
    if (valid.length === 0 || valid.length !== this.lines().length) {
      this.formError.set('Adicione ao menos um item e informe quantidades válidas.');
      this.f().markAsTouched();
      return;
    }
    void submit(this.f, async () => {
      const m = this.model();
      try {
        if (this.mode === 'entry') {
          await firstValueFrom(
            this.api.createEntry({
              storeId: m.storeId,
              supplierId: m.supplierId || null,
              invoiceNumber: m.invoiceNumber.trim() || null,
              items: valid.map((l) => ({
                variantId: l.variantId,
                quantity: l.quantity!,
                unitCost: l.unitCost ?? 0,
              })),
            }),
          );
        } else if (this.mode === 'transfer') {
          await firstValueFrom(
            this.api.createTransfer({
              fromStoreId: m.storeId,
              toStoreId: m.toStoreId,
              note: m.note.trim() || null,
              items: valid.map((l) => ({ variantId: l.variantId, quantity: l.quantity! })),
            }),
          );
        } else {
          await firstValueFrom(
            this.api.createAdjustment({
              storeId: m.storeId,
              reason: m.reason,
              note: m.note.trim() || null,
              items: valid.map((l) => ({ variantId: l.variantId, countedQuantity: l.quantity! })),
            }),
          );
        }
        this.toast.success('Operação registrada.');
        this.ref.close(true);
      } catch (error) {
        this.formError.set(errorMessage(error));
      }
      return undefined;
    });
  }
}

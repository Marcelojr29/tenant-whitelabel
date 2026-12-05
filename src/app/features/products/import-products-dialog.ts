import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ProductsApi } from '@core/api/products.api';
import { errorMessage } from '@core/http/api-error';
import type { ProductImportResult } from '@core/models';
import { Button } from '@shared/ui/button';
import { DialogShell } from '@shared/ui/dialog';
import { Icon } from '@shared/ui/icon';

const TEMPLATE_CSV =
  'nome;sku;categoria;custo;preco;estoque;codigo_barras;tamanho;cor\n' +
  'Camiseta Básica;CAM-0100-M;Camisetas;24,50;59,90;20;7891234560100;M;Preta\n';

/** Importação de produtos por planilha CSV: envia o arquivo e mostra o resultado linha a linha. */
@Component({
  selector: 'twl-import-products-dialog',
  imports: [DialogShell, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog-shell
      title="Importar planilha"
      subtitle="Cadastre vários produtos de uma vez com um arquivo CSV."
    >
      <div class="flex flex-col gap-4 pt-2">
        <p class="m-0 text-sm text-ink-2">
          Colunas aceitas: <code>nome</code>, <code>sku</code>, <code>categoria</code>,
          <code>custo</code>, <code>preco</code>, <code>estoque</code>, <code>codigo_barras</code>,
          <code>tamanho</code>, <code>cor</code>. SKUs que já existem são ignorados.
        </p>
        <button
          type="button"
          class="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
          (click)="downloadTemplate()"
        >
          <ui-icon name="download" [size]="16" /> Baixar modelo de planilha
        </button>

        <label
          class="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line-strong px-4 py-8 text-center hover:bg-canvas"
        >
          <ui-icon name="upload" [size]="24" class="text-muted" />
          <span class="text-sm font-medium">{{
            file()?.name ?? 'Clique para escolher o arquivo'
          }}</span>
          <span class="text-xs text-muted"
            >CSV (UTF-8), separado por vírgula ou ponto e vírgula</span
          >
          <input
            type="file"
            class="sr-only"
            accept=".csv,text/csv"
            (change)="onFile($any($event.target).files?.[0] ?? null)"
          />
        </label>

        @if (error()) {
          <p role="alert" class="m-0 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-fg">
            {{ error() }}
          </p>
        }

        @if (result(); as r) {
          <div class="rounded-lg bg-canvas px-4 py-3 text-sm" role="status">
            <p class="m-0 font-semibold">
              {{ r.imported }} importado(s) · {{ r.skipped }} ignorado(s) ·
              {{ r.errors.length }} com erro
            </p>
            @if (r.errors.length) {
              <ul class="m-0 mt-2 list-disc pl-5 text-[13px] text-danger-fg">
                @for (e of r.errors; track e.line) {
                  <li>Linha {{ e.line }}: {{ e.message }}</li>
                }
              </ul>
            }
          </div>
        }
      </div>
      <ng-container dialogFooter>
        <button uiButton variant="secondary" type="button" (click)="ref.close(imported())">
          {{ result() ? 'Fechar' : 'Cancelar' }}
        </button>
        <button uiButton type="button" [disabled]="!file() || busy()" (click)="send()">
          {{ busy() ? 'Importando…' : 'Importar' }}
        </button>
      </ng-container>
    </ui-dialog-shell>
  `,
})
export class ImportProductsDialog {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(ProductsApi);

  protected readonly file = signal<File | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<ProductImportResult | null>(null);

  protected imported(): boolean {
    return (this.result()?.imported ?? 0) > 0;
  }

  protected onFile(file: File | null) {
    this.file.set(file);
    this.result.set(null);
    this.error.set(null);
  }

  protected async send() {
    const file = this.file();
    if (!file) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.result.set(await firstValueFrom(this.api.importSheet(file)));
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected downloadTemplate() {
    const url = URL.createObjectURL(new Blob(['﻿' + TEMPLATE_CSV], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-produtos.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { FormField, applyEach, form, min, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { ProductsApi } from '@core/api/products.api';
import { errorMessage } from '@core/http/api-error';
import type { Product, ProductInput, UnitOfMeasure } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { fieldError } from '@shared/forms';
import { brl } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { Field, UiInput } from '@shared/ui/field';
import { Icon } from '@shared/ui/icon';
import { PageHeader } from '@shared/ui/page-header';

interface VariantModel {
  id: string;
  sku: string;
  barcode: string;
  size: string;
  color: string;
  price: number | null;
  initialStock: number | null;
}

interface ProductModel {
  name: string;
  description: string;
  categoryId: string;
  brandId: string;
  unit: UnitOfMeasure;
  costPrice: number | null;
  salePrice: number | null;
  minStock: number | null;
  active: boolean;
  ncm: string;
  cfop: string;
  variants: VariantModel[];
}

const emptyVariant = (): VariantModel => ({
  id: '',
  sku: '',
  barcode: '',
  size: '',
  color: '',
  price: null,
  initialStock: 0,
});

const emptyProduct = (): ProductModel => ({
  name: '',
  description: '',
  categoryId: '',
  brandId: '',
  unit: 'UN',
  costPrice: null,
  salePrice: null,
  minStock: 5,
  active: true,
  ncm: '',
  cfop: '5102',
  variants: [emptyVariant()],
});

function toModel(p: Product): ProductModel {
  return {
    name: p.name,
    description: p.description,
    categoryId: p.categoryId,
    brandId: p.brandId ?? '',
    unit: p.unit,
    costPrice: p.costPrice,
    salePrice: p.salePrice,
    minStock: p.minStock,
    active: p.active,
    ncm: p.fiscal.ncm,
    cfop: p.fiscal.cfop,
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      barcode: v.barcode ?? '',
      size: v.attributes['Tamanho'] ?? '',
      color: v.attributes['Cor'] ?? '',
      price: v.salePrice,
      initialStock: v.stock,
    })),
  };
}

@Component({
  selector: 'twl-product-form-page',
  imports: [FormField, PageHeader, Card, Field, UiInput, Button, Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header
      [title]="isEdit() ? 'Editar produto' : 'Novo produto'"
      eyebrow="Produtos › Cadastro"
    >
      <a uiButton variant="secondary" routerLink="/produtos">Cancelar</a>
      <button uiButton type="submit" form="product-form" [disabled]="f().submitting()">
        {{ f().submitting() ? 'Salvando…' : 'Salvar produto' }}
      </button>
    </ui-page-header>

    @if (loadError()) {
      <ui-card
        ><p class="m-0 text-sm text-danger-fg" role="alert">{{ loadError() }}</p></ui-card
      >
    }

    <form
      id="product-form"
      class="grid gap-4 lg:grid-cols-[1.7fr_1fr]"
      novalidate
      (submit)="onSubmit($event)"
    >
      <div class="flex min-w-0 flex-col gap-4">
        <ui-card title="Informações básicas">
          <div class="grid gap-4 sm:grid-cols-2">
            <ui-field
              class="sm:col-span-2"
              label="Nome do produto"
              forId="name"
              [error]="err(f.name)"
            >
              <input uiInput id="name" [formField]="f.name" />
            </ui-field>
            <ui-field class="sm:col-span-2" label="Descrição" forId="description" [optional]="true">
              <textarea
                id="description"
                rows="2"
                class="w-full rounded-[10px] border border-field px-3.5 py-2.5 text-sm"
                [formField]="f.description"
              ></textarea>
            </ui-field>
            <ui-field label="Categoria" forId="category" [error]="err(f.categoryId)">
              <select uiInput id="category" [formField]="f.categoryId">
                <option value="">Selecione</option>
                @for (c of categories(); track c.id) {
                  <option [value]="c.id">{{ c.name }}</option>
                }
              </select>
            </ui-field>
            <ui-field label="Marca" forId="brand" [optional]="true">
              <select uiInput id="brand" [formField]="f.brandId">
                <option value="">Sem marca</option>
                @for (b of brands(); track b.id) {
                  <option [value]="b.id">{{ b.name }}</option>
                }
              </select>
            </ui-field>
          </div>
        </ui-card>

        <ui-card title="Preços">
          <div class="grid gap-4 sm:grid-cols-3">
            <ui-field label="Custo (R$)" forId="cost" [error]="err(f.costPrice)">
              <input uiInput id="cost" type="number" step="0.01" [formField]="f.costPrice" />
            </ui-field>
            <ui-field label="Preço de venda (R$)" forId="price" [error]="err(f.salePrice)">
              <input uiInput id="price" type="number" step="0.01" [formField]="f.salePrice" />
            </ui-field>
            <div class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">Margem</span>
              <div
                class="flex h-11 items-center rounded-[10px] bg-primary-soft px-3.5 text-sm font-semibold text-primary"
              >
                {{ margin() }}
              </div>
            </div>
          </div>
        </ui-card>

        <ui-card title="Variações">
          <button
            cardActions
            uiButton
            type="button"
            variant="secondary"
            size="sm"
            (click)="addVariant()"
          >
            <ui-icon name="plus" [size]="16" /> Adicionar variação
          </button>
          <div class="scrollbar-thin overflow-x-auto">
            <div class="flex min-w-[800px] flex-col gap-2">
              <div
                class="grid grid-cols-[72px_110px_minmax(0,1.2fr)_minmax(0,1.2fr)_130px_96px_36px] gap-2 border-b border-line px-0.5 pb-2 text-xs font-semibold text-muted"
              >
                <span>Tamanho</span><span>Cor</span><span>SKU</span><span>Código de barras</span>
                <span>Preço próprio</span><span>Estoque</span><span></span>
              </div>
              @for (v of f.variants; track $index; let i = $index) {
                <div
                  class="grid grid-cols-[72px_110px_minmax(0,1.2fr)_minmax(0,1.2fr)_130px_96px_36px] items-start gap-2"
                >
                  <input uiInput [attr.aria-label]="'Tamanho ' + (i + 1)" [formField]="v.size" />
                  <input uiInput [attr.aria-label]="'Cor ' + (i + 1)" [formField]="v.color" />
                  <div>
                    <input uiInput [attr.aria-label]="'SKU ' + (i + 1)" [formField]="v.sku" />
                    @if (err(v.sku)) {
                      <p class="m-0 mt-1 text-xs text-danger-fg">{{ err(v.sku) }}</p>
                    }
                  </div>
                  <input
                    uiInput
                    inputmode="numeric"
                    [attr.aria-label]="'Código de barras ' + (i + 1)"
                    [formField]="v.barcode"
                  />
                  <input
                    uiInput
                    type="number"
                    step="0.01"
                    placeholder="Do produto"
                    [attr.aria-label]="'Preço próprio ' + (i + 1)"
                    [formField]="v.price"
                  />
                  @if (!isEdit()) {
                    <input
                      uiInput
                      type="number"
                      [attr.aria-label]="'Estoque inicial ' + (i + 1)"
                      [formField]="v.initialStock"
                    />
                  } @else {
                    <span class="flex h-11 items-center text-sm text-muted">—</span>
                  }
                  @if (model().variants.length > 1) {
                    <button
                      type="button"
                      class="flex h-11 w-9 items-center justify-center rounded-[10px] text-danger-fg hover:bg-danger-bg"
                      [attr.aria-label]="'Remover variação ' + (i + 1)"
                      (click)="removeVariant(i)"
                    >
                      <ui-icon name="trash" [size]="16" />
                    </button>
                  } @else {
                    <span></span>
                  }
                </div>
              }
            </div>
          </div>
          @if (isEdit()) {
            <p class="m-0 mt-3 text-xs text-muted">
              O estoque de produtos existentes é ajustado na tela de Estoque.
            </p>
          }
        </ui-card>
      </div>

      <div class="flex min-w-0 flex-col gap-4">
        <ui-card title="Imagens">
          <label
            class="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line-strong px-4 py-7 text-center hover:bg-canvas"
            [class.opacity-60]="uploading()"
            (dragover)="$event.preventDefault()"
            (drop)="onDrop($event)"
          >
            <ui-icon name="image" [size]="26" class="text-muted" />
            <span class="text-sm font-medium">{{
              uploading() ? 'Enviando…' : 'Arraste as fotos ou clique para enviar'
            }}</span>
            <span class="text-xs text-muted">PNG ou JPG, até 5 MB</span>
            <input
              type="file"
              class="sr-only"
              accept="image/png,image/jpeg"
              multiple
              (change)="onFiles($any($event.target).files); $any($event.target).value = ''"
            />
          </label>
          @if (images().length) {
            <ul class="m-0 mt-3 grid list-none grid-cols-3 gap-2 p-0">
              @for (url of images(); track url; let i = $index) {
                <li class="group relative">
                  <img [src]="url" alt="" class="aspect-square w-full rounded-lg object-cover" />
                  <button
                    type="button"
                    class="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-white"
                    [attr.aria-label]="'Remover imagem ' + (i + 1)"
                    (click)="removeImage(i)"
                  >
                    <ui-icon name="close" [size]="14" />
                  </button>
                </li>
              }
            </ul>
          }
        </ui-card>

        <ui-card title="Organização">
          <div class="flex flex-col gap-4">
            <label class="flex items-center justify-between gap-3 text-sm font-medium">
              Produto ativo
              <input
                type="checkbox"
                class="h-4 w-4 accent-[var(--color-primary)]"
                [formField]="f.active"
              />
            </label>
            <ui-field
              label="Estoque mínimo"
              forId="minStock"
              hint="Abaixo disso o item entra nos alertas."
            >
              <input uiInput id="minStock" type="number" [formField]="f.minStock" />
            </ui-field>
            <ui-field label="Unidade de medida" forId="unit">
              <select uiInput id="unit" [formField]="f.unit">
                @for (u of units; track u) {
                  <option [value]="u">{{ u }}</option>
                }
              </select>
            </ui-field>
          </div>
        </ui-card>

        <ui-card title="Dados fiscais">
          <div class="grid grid-cols-2 gap-4">
            <ui-field label="NCM" forId="ncm" [optional]="true"
              ><input uiInput id="ncm" placeholder="0000.00.00" [formField]="f.ncm"
            /></ui-field>
            <ui-field label="CFOP" forId="cfop" [optional]="true"
              ><input uiInput id="cfop" [formField]="f.cfop"
            /></ui-field>
          </div>
        </ui-card>
      </div>
    </form>
  `,
})
export class ProductFormPage {
  private readonly api = inject(ProductsApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly refs = inject(ReferenceData);

  /** Parâmetro de rota `:id` (ausente na rota /produtos/novo). */
  readonly id = input<string>();

  protected readonly categories = this.refs.categories;
  protected readonly brands = this.refs.brands;
  protected readonly units: UnitOfMeasure[] = ['UN', 'KG', 'L', 'M', 'CX', 'PAR'];
  protected readonly isEdit = computed(() => !!this.id());
  protected readonly err = fieldError;

  protected readonly model = signal<ProductModel>(emptyProduct());
  protected readonly images = signal<string[]>([]);
  protected readonly uploading = signal(false);
  protected readonly f = form(this.model, (p) => {
    required(p.name, { message: 'Informe o nome do produto.' });
    required(p.categoryId, { message: 'Selecione a categoria.' });
    required(p.costPrice, { message: 'Informe o custo.' });
    required(p.salePrice, { message: 'Informe o preço de venda.' });
    min(p.salePrice, 0.01, { message: 'O preço deve ser maior que zero.' });
    applyEach(p.variants, (v) => {
      required(v.sku, { message: 'Informe o SKU.' });
    });
  });

  private readonly existing = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.api.get(params),
  });
  protected readonly loadError = computed(() =>
    this.existing.error() ? errorMessage(this.existing.error()) : null,
  );

  protected readonly margin = computed(() => {
    const { costPrice, salePrice } = this.model();
    if (!salePrice || costPrice == null) return '—';
    return `${(((salePrice - costPrice) / salePrice) * 100).toFixed(1).replace('.', ',')}% (${brl(salePrice - costPrice)} por unidade)`;
  });

  constructor() {
    effect(() => {
      const product = this.existing.value();
      if (product) {
        this.model.set(toModel(product));
        this.images.set(product.images);
      }
    });
  }

  protected onDrop(event: DragEvent) {
    event.preventDefault();
    void this.onFiles(event.dataTransfer?.files ?? null);
  }

  protected async onFiles(files: FileList | null) {
    if (!files?.length) return;
    this.uploading.set(true);
    try {
      for (const file of Array.from(files)) {
        if (!/^image\/(png|jpe?g)$/.test(file.type)) {
          this.toast.error(`"${file.name}" não é PNG ou JPG.`);
          continue;
        }
        const { url } = await firstValueFrom(this.api.uploadImage(file));
        this.images.update((list) => [...list, url]);
      }
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.uploading.set(false);
    }
  }

  protected removeImage(index: number) {
    this.images.update((list) => list.filter((_, i) => i !== index));
  }

  protected addVariant() {
    this.model.update((m) => ({ ...m, variants: [...m.variants, emptyVariant()] }));
  }

  protected removeVariant(index: number) {
    this.model.update((m) => ({ ...m, variants: m.variants.filter((_, i) => i !== index) }));
  }

  protected onSubmit(event: Event) {
    event.preventDefault();
    void submit(this.f, async () => {
      const body = this.toInput(this.model());
      try {
        const id = this.id();
        await firstValueFrom(id ? this.api.update(id, body) : this.api.create(body));
        this.toast.success(id ? 'Produto atualizado.' : 'Produto cadastrado.');
        await this.router.navigateByUrl('/produtos');
      } catch (error) {
        this.toast.error(errorMessage(error));
      }
      return undefined;
    });
  }

  private toInput(m: ProductModel): ProductInput {
    return {
      name: m.name.trim(),
      description: m.description.trim(),
      categoryId: m.categoryId,
      brandId: m.brandId || null,
      unit: m.unit,
      costPrice: m.costPrice ?? 0,
      salePrice: m.salePrice ?? 0,
      minStock: m.minStock ?? 0,
      active: m.active,
      images: this.images(),
      fiscal: { ncm: m.ncm.trim(), cfop: m.cfop.trim() },
      variants: m.variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        sku: v.sku.trim(),
        barcode: v.barcode.trim() || null,
        attributes: {
          ...(v.size ? { Tamanho: v.size.trim() } : {}),
          ...(v.color ? { Cor: v.color.trim() } : {}),
        },
        salePrice: v.price,
        ...(v.id ? {} : { initialStock: v.initialStock ?? 0 }),
      })),
    };
  }
}

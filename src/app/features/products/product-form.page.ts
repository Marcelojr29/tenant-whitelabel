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
      class="grid gap-4 lg:grid-cols-[1.6fr_1fr]"
      novalidate
      (submit)="onSubmit($event)"
    >
      <div class="flex flex-col gap-4">
        <ui-card title="Informações gerais">
          <div class="grid gap-4 sm:grid-cols-2">
            <ui-field
              class="sm:col-span-2"
              label="Nome do produto"
              forId="name"
              [error]="err(f.name)"
            >
              <input uiInput id="name" [formField]="f.name" />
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
            <ui-field class="sm:col-span-2" label="Descrição" forId="description" [optional]="true">
              <textarea
                id="description"
                rows="3"
                class="w-full rounded-[10px] border border-field px-3.5 py-2.5 text-sm"
                [formField]="f.description"
              ></textarea>
            </ui-field>
          </div>
        </ui-card>

        <ui-card title="Variações e estoque inicial">
          <div class="flex flex-col gap-3">
            @for (v of f.variants; track $index; let i = $index) {
              <fieldset class="grid gap-3 rounded-[10px] border border-line p-3.5 sm:grid-cols-6">
                <legend class="px-1 text-xs font-semibold text-muted">Variação {{ i + 1 }}</legend>
                <ui-field
                  class="sm:col-span-3"
                  label="SKU"
                  [forId]="'sku' + i"
                  [error]="err(v.sku)"
                >
                  <input uiInput [id]="'sku' + i" [formField]="v.sku" />
                </ui-field>
                <ui-field
                  class="sm:col-span-3"
                  label="Código de barras"
                  [forId]="'bc' + i"
                  [optional]="true"
                >
                  <input uiInput [id]="'bc' + i" inputmode="numeric" [formField]="v.barcode" />
                </ui-field>
                <ui-field
                  class="sm:col-span-2"
                  label="Tamanho"
                  [forId]="'sz' + i"
                  [optional]="true"
                >
                  <input uiInput [id]="'sz' + i" [formField]="v.size" />
                </ui-field>
                <ui-field class="sm:col-span-2" label="Cor" [forId]="'cl' + i" [optional]="true">
                  <input uiInput [id]="'cl' + i" [formField]="v.color" />
                </ui-field>
                <ui-field
                  class="sm:col-span-2"
                  label="Preço próprio (R$)"
                  [forId]="'pr' + i"
                  hint="Vazio usa o preço do produto"
                  [optional]="true"
                >
                  <input uiInput [id]="'pr' + i" type="number" step="0.01" [formField]="v.price" />
                </ui-field>
                @if (!isEdit()) {
                  <ui-field class="sm:col-span-2" label="Estoque inicial" [forId]="'st' + i">
                    <input uiInput [id]="'st' + i" type="number" [formField]="v.initialStock" />
                  </ui-field>
                }
                @if (model().variants.length > 1) {
                  <div class="flex items-end sm:col-span-2">
                    <button
                      type="button"
                      class="inline-flex h-11 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-danger-fg hover:bg-danger-bg"
                      (click)="removeVariant(i)"
                    >
                      <ui-icon name="trash" [size]="16" /> Remover
                    </button>
                  </div>
                }
              </fieldset>
            }
            <button
              uiButton
              type="button"
              variant="secondary"
              size="sm"
              class="self-start"
              (click)="addVariant()"
            >
              <ui-icon name="plus" [size]="16" /> Adicionar variação
            </button>
          </div>
        </ui-card>
      </div>

      <div class="flex flex-col gap-4">
        <ui-card title="Preço">
          <div class="flex flex-col gap-4">
            <ui-field label="Preço de custo (R$)" forId="cost" [error]="err(f.costPrice)">
              <input uiInput id="cost" type="number" step="0.01" [formField]="f.costPrice" />
            </ui-field>
            <ui-field label="Preço de venda (R$)" forId="price" [error]="err(f.salePrice)">
              <input uiInput id="price" type="number" step="0.01" [formField]="f.salePrice" />
            </ui-field>
            <p class="m-0 rounded-lg bg-primary-soft px-3 py-2 text-[13px] text-primary">
              Margem: <strong>{{ margin() }}</strong>
            </p>
          </div>
        </ui-card>

        <ui-card title="Estoque e unidade">
          <div class="flex flex-col gap-4">
            <ui-field label="Unidade" forId="unit">
              <select uiInput id="unit" [formField]="f.unit">
                @for (u of units; track u) {
                  <option [value]="u">{{ u }}</option>
                }
              </select>
            </ui-field>
            <ui-field
              label="Estoque mínimo"
              forId="minStock"
              hint="Abaixo disso o item entra nos alertas."
            >
              <input uiInput id="minStock" type="number" [formField]="f.minStock" />
            </ui-field>
            <label class="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                class="h-4 w-4 accent-[var(--color-primary)]"
                [formField]="f.active"
              />
              Produto ativo
            </label>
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
      if (product) this.model.set(toModel(product));
    });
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
    const existing = this.existing.value();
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
      images: existing?.images ?? [],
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

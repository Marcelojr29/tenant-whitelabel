import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { CustomersApi } from '@core/api/customers.api';
import { PosApi } from '@core/api/pos.api';
import { errorMessage } from '@core/http/api-error';
import type { CashRegisterSession, PaymentMethod, PosProduct } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { BrlPipe, PAYMENT_LABEL, brl, formatTime } from '@shared/format';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { DialogService } from '@shared/ui/dialog';
import { EmptyState } from '@shared/ui/empty-state';
import { UiInput } from '@shared/ui/field';
import { Icon, IconName } from '@shared/ui/icon';
import { CashMovementData, CashMovementDialog, CloseRegisterDialog } from './pos-dialogs';
import { Router } from '@angular/router';
import { AuthStore } from '@core/auth/auth.store';
import { PosStore } from './pos.store';

const PAYMENT_KEYS: Record<string, PaymentMethod> = {
  F5: 'cash',
  F6: 'pix',
  F7: 'credit_card',
  F8: 'debit_card',
};

const METHODS: { value: PaymentMethod; label: string; icon: IconName; key: string }[] = [
  { value: 'cash', label: 'Dinheiro', icon: 'banknote', key: 'F5' },
  { value: 'pix', label: 'Pix', icon: 'pix', key: 'F6' },
  { value: 'credit_card', label: 'Crédito', icon: 'card', key: 'F7' },
  { value: 'debit_card', label: 'Débito', icon: 'card', key: 'F8' },
];

@Component({
  selector: 'twl-pos-page',
  imports: [Card, Button, Icon, UiInput, EmptyState, BrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:keydown)': 'onKey($event)', class: 'flex h-full flex-col overflow-y-auto' },
  template: `
    @if (pos.sessionLoading()) {
      <div class="p-6"><div class="h-40 animate-pulse rounded-xl bg-track"></div></div>
    } @else if (!pos.session()) {
      <!-- Caixa fechado: abertura -->
      <div class="mx-auto flex max-w-md flex-col gap-4 p-6 pt-16">
        <ui-card title="Abrir caixa">
          <form class="flex flex-col gap-4" (submit)="open($event)">
            <p class="m-0 text-sm text-muted">
              Loja: <strong class="text-ink">{{ pos.storeName() }}</strong>
            </p>
            <label class="flex flex-col gap-1.5 text-[13px] font-medium"
              >Caixa
              <select
                uiInput
                [value]="registerId()"
                (change)="registerId.set($any($event.target).value)"
              >
                <option value="">Selecione</option>
                @for (r of pos.registers.value() ?? []; track r.id) {
                  <option [value]="r.id">{{ r.name }}</option>
                }
              </select>
            </label>
            <label class="flex flex-col gap-1.5 text-[13px] font-medium"
              >Valor de abertura (R$)
              <input
                uiInput
                type="number"
                step="0.01"
                min="0"
                [value]="openingAmount()"
                (input)="openingAmount.set($any($event.target).value)"
              />
            </label>
            <button uiButton size="lg" block type="submit" [disabled]="!registerId() || opening()">
              {{ opening() ? 'Abrindo…' : 'Abrir caixa' }}
            </button>
          </form>
        </ui-card>
      </div>
    } @else {
      <div class="grid flex-1 gap-4 p-4 lg:min-h-0 lg:grid-cols-[1fr_400px]">
        <!-- Coluna esquerda: busca + carrinho -->
        <section class="flex min-h-0 flex-col gap-3" aria-label="Venda">
          <div class="relative">
            <label class="sr-only" for="pos-search">Buscar produto ou ler código de barras</label>
            <ui-icon
              name="barcode"
              [size]="22"
              class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
            />
            <input
              #search
              id="pos-search"
              type="search"
              autocomplete="off"
              autofocus
              class="h-14 w-full rounded-xl border border-field bg-surface pr-16 pl-12 text-base placeholder:text-muted"
              placeholder="Código de barras, SKU ou nome do produto"
              [value]="query()"
              (input)="onQuery($any($event.target).value)"
              (keydown.enter)="onEnter()"
            />
            <kbd
              class="absolute top-1/2 right-4 -translate-y-1/2 rounded border border-line-strong px-1.5 py-0.5 text-xs text-muted"
              >F2</kbd
            >

            @if (results.value()?.length && debounced().length >= 2) {
              <ul
                class="absolute z-10 mt-1 max-h-72 w-full list-none overflow-y-auto rounded-xl border border-line-strong bg-surface p-1 shadow-lg"
              >
                @for (p of results.value(); track p.variantId) {
                  <li>
                    <button
                      type="button"
                      class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-canvas disabled:opacity-50"
                      [disabled]="p.stock === 0"
                      (click)="pick(p)"
                    >
                      <span class="min-w-0">
                        <span class="block truncate text-sm font-semibold"
                          >{{ p.name }}
                          @if (p.variantLabel) {
                            <span class="font-normal text-muted"> · {{ p.variantLabel }}</span>
                          }
                        </span>
                        <span class="block text-xs text-muted"
                          >{{ p.sku }} ·
                          {{ p.stock === 0 ? 'sem estoque' : p.stock + ' em estoque' }}</span
                        >
                      </span>
                      <span class="shrink-0 text-sm font-semibold">{{ p.unitPrice | brl }}</span>
                    </button>
                  </li>
                }
              </ul>
            }
          </div>

          <ui-card [flush]="true" class="min-h-0 flex-1 overflow-y-auto">
            @if (pos.cart().length === 0) {
              <ui-empty-state
                icon="pos"
                title="Carrinho vazio"
                text="Leia o código de barras ou busque um produto para começar."
              />
            } @else {
              <div
                class="grid grid-cols-[28px_1fr_112px_88px_96px_36px] items-center gap-3 border-b border-line bg-canvas px-5 py-2.5 text-xs font-semibold text-muted"
              >
                <span>#</span><span>Produto</span><span class="text-center">Qtd</span>
                <span class="text-right">Unitário</span><span class="text-right">Total</span>
                <span></span>
              </div>
              <ul class="m-0 list-none p-0">
                @for (line of pos.cart(); track line.variantId; let n = $index) {
                  <li
                    class="grid grid-cols-[28px_1fr_112px_88px_96px_36px] items-center gap-3 border-b border-line-soft px-5 py-3 last:border-b-0"
                  >
                    <span class="text-sm text-muted">{{ n + 1 }}</span>
                    <div class="min-w-0">
                      <p class="m-0 truncate text-sm font-semibold">
                        {{ line.name }}
                        @if (line.variantLabel) {
                          <span class="font-normal text-muted"> · {{ line.variantLabel }}</span>
                        }
                      </p>
                      <p class="m-0 text-xs text-muted">{{ line.sku }}</p>
                    </div>
                    <div
                      class="flex items-center justify-center gap-1"
                      role="group"
                      [attr.aria-label]="'Quantidade de ' + line.name"
                    >
                      <button
                        type="button"
                        class="flex h-7 w-7 items-center justify-center rounded-lg border border-line-strong hover:bg-canvas"
                        aria-label="Diminuir"
                        (click)="pos.setQuantity(line.variantId, line.quantity - 1)"
                      >
                        <ui-icon name="minus" [size]="14" />
                      </button>
                      <span class="w-7 text-center text-sm font-semibold">{{ line.quantity }}</span>
                      <button
                        type="button"
                        class="flex h-7 w-7 items-center justify-center rounded-lg border border-line-strong hover:bg-canvas"
                        aria-label="Aumentar"
                        (click)="pos.setQuantity(line.variantId, line.quantity + 1)"
                      >
                        <ui-icon name="plus" [size]="14" />
                      </button>
                    </div>
                    <span class="text-right text-sm text-ink-2">{{ line.unitPrice | brl }}</span>
                    <span class="text-right text-sm font-bold">{{
                      line.quantity * line.unitPrice - line.discount | brl
                    }}</span>
                    <button
                      type="button"
                      class="rounded-lg p-2 text-muted hover:bg-danger-bg hover:text-danger-fg"
                      [attr.aria-label]="'Remover ' + line.name"
                      (click)="pos.remove(line.variantId)"
                    >
                      <ui-icon name="trash" [size]="16" />
                    </button>
                  </li>
                }
              </ul>
            }
          </ui-card>
        </section>

        <!-- Coluna direita: resumo e pagamento -->
        <aside class="flex min-h-0 flex-col gap-3 lg:overflow-y-auto" aria-label="Pagamento">
          @if (pos.lastSale(); as sale) {
            <ui-card>
              <div class="flex flex-col items-center gap-2 py-4 text-center">
                <span
                  class="flex h-14 w-14 items-center justify-center rounded-full bg-success-bg text-success-fg"
                  ><ui-icon name="check" [size]="30"
                /></span>
                <p class="m-0 text-lg font-bold">Venda concluída</p>
                <p class="m-0 text-sm text-muted">{{ sale.number }} · {{ sale.total | brl }}</p>
                @if (pos.lastChange() > 0) {
                  <p class="m-0 text-base font-semibold">Troco: {{ pos.lastChange() | brl }}</p>
                }
                <button uiButton size="lg" class="mt-2" type="button" (click)="newSale()">
                  Nova venda
                </button>
              </div>
            </ui-card>
          } @else {
            <ui-card>
              <dl class="m-0 flex flex-col gap-2 text-sm">
                <div class="flex justify-between">
                  <dt class="text-muted">Itens</dt>
                  <dd class="m-0">{{ pos.itemsCount() }}</dd>
                </div>
                <div class="flex justify-between">
                  <dt class="text-muted">Subtotal</dt>
                  <dd class="m-0">{{ pos.subtotal() | brl }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted"><label for="pos-discount">Desconto (F4)</label></dt>
                  <dd class="m-0">
                    <input
                      uiInput
                      id="pos-discount"
                      type="number"
                      min="0"
                      step="0.01"
                      class="!h-9 !w-28 text-right"
                      [value]="pos.discount() || ''"
                      (change)="pos.setDiscount(+$any($event.target).value || 0)"
                    />
                  </dd>
                </div>
                <div class="mt-1 flex items-end justify-between border-t border-line pt-3">
                  <dt class="text-base font-semibold">Total</dt>
                  <dd class="m-0 text-[32px] leading-none font-bold tracking-tight text-primary">
                    {{ pos.total() | brl }}
                  </dd>
                </div>
              </dl>
            </ui-card>

            <ui-card title="Cliente (F3)">
              @if (pos.customer(); as c) {
                <div class="flex items-center justify-between gap-2 text-sm">
                  <span class="truncate font-medium">{{ c.name }}</span>
                  <button
                    type="button"
                    class="text-[13px] font-medium text-muted hover:text-ink"
                    (click)="pos.customer.set(null)"
                  >
                    Remover
                  </button>
                </div>
              } @else {
                <div class="relative">
                  <input
                    uiInput
                    id="pos-customer"
                    type="search"
                    placeholder="Buscar cliente por nome ou CPF"
                    aria-label="Buscar cliente"
                    [value]="customerQuery()"
                    (input)="customerQuery.set($any($event.target).value)"
                  />
                  @if (customerResults.value()?.items?.length) {
                    <ul
                      class="absolute z-10 mt-1 w-full list-none rounded-xl border border-line-strong bg-surface p-1 shadow-lg"
                    >
                      @for (c of customerResults.value()!.items; track c.id) {
                        <li>
                          <button
                            type="button"
                            class="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-canvas"
                            (click)="pickCustomer(c.id, c.name)"
                          >
                            {{ c.name }}
                          </button>
                        </li>
                      }
                    </ul>
                  }
                </div>
                <input
                  uiInput
                  class="mt-2"
                  inputmode="numeric"
                  placeholder="CPF na nota (opcional)"
                  aria-label="CPF na nota"
                  [value]="pos.cpf()"
                  (input)="pos.cpf.set($any($event.target).value)"
                />
              }
            </ui-card>

            <ui-card title="Pagamento">
              <div class="grid grid-cols-2 gap-2">
                @for (m of methods; track m.value) {
                  <button
                    type="button"
                    class="flex h-12 items-center justify-center gap-2 rounded-[10px] border text-sm font-semibold"
                    [class]="
                      method() === m.value
                        ? 'border-primary bg-primary-soft text-primary'
                        : 'border-line-strong text-ink-2 hover:bg-canvas'
                    "
                    [attr.aria-pressed]="method() === m.value"
                    (click)="method.set(m.value)"
                  >
                    <ui-icon [name]="m.icon" [size]="18" /> {{ m.label }}
                    <kbd class="text-[11px] font-normal opacity-60">{{ m.key }}</kbd>
                  </button>
                }
              </div>

              <div class="mt-3 flex gap-2">
                <label class="flex-1 text-xs text-muted"
                  >Valor
                  <input
                    uiInput
                    type="number"
                    step="0.01"
                    min="0"
                    [value]="amountInput() ?? pos.remaining()"
                    (input)="amountInput.set(+$any($event.target).value)"
                  />
                </label>
                @if (method() === 'cash') {
                  <label class="flex-1 text-xs text-muted"
                    >Recebido
                    <input
                      uiInput
                      type="number"
                      step="0.01"
                      min="0"
                      [value]="receivedInput() ?? ''"
                      (input)="receivedInput.set(+$any($event.target).value || null)"
                    />
                  </label>
                }
              </div>
              <button
                uiButton
                variant="secondary"
                block
                class="mt-2"
                type="button"
                [disabled]="pos.remaining() <= 0 || pos.cart().length === 0"
                (click)="addPayment()"
              >
                Adicionar pagamento
              </button>

              @if (pos.payments().length) {
                <ul class="m-0 mt-3 flex list-none flex-col gap-1.5 p-0 text-sm">
                  @for (p of pos.payments(); track $index) {
                    <li class="flex items-center justify-between">
                      <span>{{ paymentLabel[p.method] }}</span>
                      <span class="flex items-center gap-2 font-semibold"
                        >{{ p.amount | brl }}
                        <button
                          type="button"
                          class="text-muted hover:text-danger-fg"
                          [attr.aria-label]="'Remover pagamento ' + paymentLabel[p.method]"
                          (click)="pos.removePayment($index)"
                        >
                          <ui-icon name="close" [size]="14" />
                        </button>
                      </span>
                    </li>
                  }
                </ul>
              }
              <p class="m-0 mt-3 flex justify-between text-sm">
                <span class="text-muted">Falta pagar</span
                ><strong
                  [class]="pos.remaining() === 0 && pos.cart().length ? 'text-success-fg' : ''"
                  >{{ pos.remaining() | brl }}</strong
                >
              </p>
              @if (pos.lastChange() > 0) {
                <p class="m-0 text-sm">
                  <span class="text-muted">Troco:</span>
                  <strong>{{ pos.lastChange() | brl }}</strong>
                </p>
              }
            </ui-card>

            <button
              uiButton
              size="lg"
              block
              type="button"
              [disabled]="!pos.canFinish()"
              (click)="pos.checkout()"
            >
              {{ pos.finishing() ? 'Finalizando…' : 'Finalizar venda (F9)' }}
            </button>
          }

          <ui-card>
            <p class="m-0 text-xs text-muted">
              {{ session()!.registerName }} · aberto às {{ time(session()!.openedAt) }} por
              {{ session()!.operatorName }}
            </p>
            <p class="m-0 mt-0.5 text-xs text-muted">
              Esperado em dinheiro:
              <strong class="text-ink-2">{{ session()!.expectedAmount | brl }}</strong>
            </p>
          </ui-card>
        </aside>
      </div>
      <footer
        class="sticky bottom-0 z-10 flex shrink-0 flex-wrap items-center gap-1.5 border-t border-line bg-surface px-4 py-2.5 text-[13px]"
        aria-label="Atalhos do caixa"
      >
        <button type="button" [class]="shortcut" (click)="focusSearch()">
          <kbd [class]="key">F2</kbd> Buscar
        </button>
        <button type="button" [class]="shortcut" (click)="focusById('pos-customer')">
          <kbd [class]="key">F3</kbd> Cliente
        </button>
        <button type="button" [class]="shortcut" (click)="focusById('pos-discount')">
          <kbd [class]="key">F4</kbd> Desconto
        </button>
        <span class="mx-1 h-5 w-px bg-line" aria-hidden="true"></span>
        <button type="button" [class]="shortcut" (click)="movement('withdrawal')">Sangria</button>
        <button type="button" [class]="shortcut" (click)="movement('supply')">Suprimento</button>
        <button type="button" [class]="shortcut" (click)="exchange()">Troca / Devolução</button>
        <button type="button" [class]="shortcut + ' !text-danger-fg'" (click)="cancelSale()">
          Cancelar venda
        </button>
        <button type="button" [class]="shortcut + ' ml-auto'" (click)="closeRegister()">
          Fechar caixa
        </button>
      </footer>
    }
  `,
})
export class PosPage {
  protected readonly pos = inject(PosStore);
  private readonly api = inject(PosApi);
  private readonly customersApi = inject(CustomersApi);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('search');
  protected readonly session = this.pos.session;
  protected readonly methods = METHODS;
  protected readonly shortcut =
    'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 font-medium text-ink-2 hover:bg-canvas';
  protected readonly key =
    'rounded border border-line-strong bg-canvas px-1 py-px text-[11px] font-semibold text-muted';
  protected readonly paymentLabel = PAYMENT_LABEL;
  protected readonly time = formatTime;
  protected readonly brl = brl;

  // Abertura de caixa
  protected readonly registerId = signal('');
  protected readonly openingAmount = signal('0');
  protected readonly opening = signal(false);

  // Busca de produto (com debounce)
  protected readonly query = signal('');
  protected readonly debounced = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;
  protected readonly results = rxResource({
    params: () =>
      this.debounced().length >= 2
        ? { q: this.debounced(), storeId: this.pos.storeId() }
        : undefined,
    stream: ({ params }) => this.api.searchProducts(params.q, params.storeId),
  });

  // Cliente
  protected readonly customerQuery = signal('');
  protected readonly customerResults = rxResource({
    params: () => (this.customerQuery().length >= 2 ? this.customerQuery() : undefined),
    stream: ({ params }) => this.customersApi.list({ q: params, pageSize: 5 }),
  });

  // Pagamento
  protected readonly method = signal<PaymentMethod>('cash');
  protected readonly amountInput = signal<number | null>(null);
  protected readonly receivedInput = signal<number | null>(null);

  protected readonly hasSession = computed(() => !!this.pos.session());

  protected async open(event: Event) {
    event.preventDefault();
    this.opening.set(true);
    const ok = await this.pos.openRegister(this.registerId(), Number(this.openingAmount()) || 0);
    this.opening.set(false);
    if (ok) {
      this.toast.success('Caixa aberto.');
      queueMicrotask(() => this.focusSearch());
    }
  }

  protected onQuery(value: string) {
    this.query.set(value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.debounced.set(value.trim()), 250);
  }

  protected pick(product: PosProduct) {
    this.pos.add(product);
    this.clearSearch();
  }

  /** Enter: leitor de código de barras (ou digitação) adiciona o primeiro resultado imediatamente. */
  protected async onEnter() {
    const q = this.query().trim();
    if (q.length < 1) return;
    try {
      const found = await firstValueFrom(
        this.api.searchProducts(q.length < 2 ? q + ' ' : q, this.pos.storeId()),
      );
      const exact =
        found.find((p) => p.barcode === q || p.sku.toLowerCase() === q.toLowerCase()) ?? found[0];
      if (exact) {
        this.pos.add(exact);
        this.clearSearch();
      } else {
        this.toast.error('Produto não encontrado.');
      }
    } catch (error) {
      this.toast.error(errorMessage(error));
    }
  }

  protected pickCustomer(id: string, name: string) {
    this.pos.customer.set({ id, name });
    this.customerQuery.set('');
  }

  protected addPayment() {
    const amount = this.amountInput() ?? this.pos.remaining();
    this.pos.addPayment(
      this.method(),
      amount,
      this.method() === 'cash' ? (this.receivedInput() ?? undefined) : undefined,
    );
    this.amountInput.set(null);
    this.receivedInput.set(null);
  }

  protected newSale() {
    this.pos.newSale();
    this.focusSearch();
  }

  protected async movement(type: CashMovementData['type']) {
    const session = this.pos.session();
    if (!session) return;
    const updated = await this.dialog.open<CashRegisterSession | null, CashMovementData>(
      CashMovementDialog,
      { session, type },
      '460px',
    );
    if (updated) this.pos.session.set(updated);
  }

  protected async closeRegister() {
    const session = this.pos.session();
    if (!session) return;
    if (this.pos.cart().length > 0) {
      this.toast.error('Finalize ou limpe a venda em andamento antes de fechar o caixa.');
      return;
    }
    if (
      await this.dialog.open<boolean, CashRegisterSession>(CloseRegisterDialog, session, '460px')
    ) {
      this.pos.session.set(null);
      this.registerId.set('');
    }
  }

  protected onKey(event: KeyboardEvent) {
    if (!this.hasSession()) return;
    if (event.key === 'F2') {
      event.preventDefault();
      this.focusSearch();
    } else if (event.key === 'F3') {
      event.preventDefault();
      this.focusById('pos-customer');
    } else if (event.key === 'F4') {
      event.preventDefault();
      this.focusById('pos-discount');
    } else if (event.key in PAYMENT_KEYS) {
      event.preventDefault();
      this.method.set(PAYMENT_KEYS[event.key]);
    } else if (event.key === 'F9') {
      event.preventDefault();
      void this.pos.checkout();
    } else if (event.key === 'Escape') {
      this.clearSearch();
    }
  }

  private clearSearch() {
    this.query.set('');
    this.debounced.set('');
    const input = this.searchInput()?.nativeElement;
    if (input) {
      input.value = '';
      input.focus();
    }
  }

  protected focusSearch() {
    this.searchInput()?.nativeElement.focus();
  }

  protected focusById(id: string) {
    document.getElementById(id)?.focus();
  }

  protected exchange() {
    if (!this.auth.can('sales:read')) {
      this.toast.error('Seu perfil não tem acesso ao histórico de vendas.');
      return;
    }
    void this.router.navigateByUrl('/vendas');
  }

  protected async cancelSale() {
    if (this.pos.cart().length === 0 && this.pos.payments().length === 0) {
      this.toast.error('Não há venda em andamento.');
      return;
    }
    const ok = await this.dialog.confirm({
      title: 'Cancelar venda',
      message: 'Os itens, pagamentos e o desconto desta venda serão descartados.',
      confirmLabel: 'Cancelar venda',
      danger: true,
    });
    if (ok) {
      this.pos.clearSale();
      this.focusSearch();
    }
  }
}

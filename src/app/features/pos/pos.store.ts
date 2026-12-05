import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { PosApi } from '@core/api/pos.api';
import { AuthStore } from '@core/auth/auth.store';
import { errorMessage } from '@core/http/api-error';
import type {
  CashRegisterSession,
  PaymentMethod,
  PosProduct,
  Sale,
  SalePayment,
} from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { ReferenceData } from '@core/tenant/reference-data.service';
import { TenantService } from '@core/tenant/tenant.service';

export interface CartLine {
  variantId: string;
  name: string;
  variantLabel: string | null;
  sku: string;
  unitPrice: number;
  quantity: number;
  /** Desconto em R$ no item (valor total da linha). */
  discount: number;
  stock: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Estado da frente de caixa (carrinho, pagamentos, sessão do caixa). Fornecido pelo PdvLayout (o cabeçalho e a página compartilham o mesmo estado). */
@Injectable()
export class PosStore {
  private readonly api = inject(PosApi);
  private readonly toast = inject(ToastService);
  private readonly tenant = inject(TenantService);
  private readonly user = inject(AuthStore).user;
  private readonly stores = inject(ReferenceData).stores;

  /** Loja do operador: a primeira à qual ele tem acesso. */
  readonly storeId = computed(() => this.user()?.storeIds[0] ?? this.stores()[0]?.id ?? '');
  readonly storeName = computed(
    () => this.stores().find((s) => s.id === this.storeId())?.name ?? '',
  );

  private readonly sessionResource = rxResource({
    params: () => this.storeId() || undefined,
    stream: ({ params }) => this.api.currentSession(params),
  });
  readonly sessionLoading = this.sessionResource.isLoading;
  readonly session = linkedSignal<CashRegisterSession | null>(
    () => this.sessionResource.value() ?? null,
  );

  readonly registers = rxResource({
    params: () => this.storeId() || undefined,
    stream: ({ params }) => this.api.registers(params),
  });

  readonly cart = signal<CartLine[]>([]);
  readonly discount = signal(0);
  readonly payments = signal<SalePayment[]>([]);
  readonly customer = signal<{ id: string; name: string } | null>(null);
  readonly cpf = signal('');
  readonly lastSale = signal<Sale | null>(null);
  readonly lastChange = signal(0);
  readonly finishing = signal(false);

  readonly itemsCount = computed(() => this.cart().reduce((s, l) => s + l.quantity, 0));
  readonly subtotal = computed(() =>
    round2(this.cart().reduce((s, l) => s + l.quantity * l.unitPrice, 0)),
  );
  readonly itemDiscounts = computed(() => round2(this.cart().reduce((s, l) => s + l.discount, 0)));
  readonly total = computed(() =>
    Math.max(0, round2(this.subtotal() - this.itemDiscounts() - this.discount())),
  );
  readonly paid = computed(() => round2(this.payments().reduce((s, p) => s + p.amount, 0)));
  readonly remaining = computed(() => round2(this.total() - this.paid()));
  readonly canFinish = computed(
    () => this.cart().length > 0 && this.remaining() === 0 && !this.finishing(),
  );

  async openRegister(registerId: string, openingAmount: number): Promise<boolean> {
    try {
      this.session.set(
        await firstValueFrom(
          this.api.openRegister({ registerId, storeId: this.storeId(), openingAmount }),
        ),
      );
      return true;
    } catch (error) {
      this.toast.error(errorMessage(error));
      return false;
    }
  }

  add(product: PosProduct) {
    const existing = this.cart().find((l) => l.variantId === product.variantId);
    const next = (existing?.quantity ?? 0) + 1;
    if (next > product.stock) {
      this.toast.error(`Estoque insuficiente de ${product.name} (${product.stock} disponível).`);
      return;
    }
    this.cart.update((lines) =>
      existing
        ? lines.map((l) => (l.variantId === product.variantId ? { ...l, quantity: next } : l))
        : [
            ...lines,
            {
              variantId: product.variantId,
              name: product.name,
              variantLabel: product.variantLabel,
              sku: product.sku,
              unitPrice: product.unitPrice,
              quantity: 1,
              discount: 0,
              stock: product.stock,
            },
          ],
    );
    this.invalidatePayments();
  }

  setQuantity(variantId: string, quantity: number) {
    if (quantity <= 0) return this.remove(variantId);
    const line = this.cart().find((l) => l.variantId === variantId);
    if (line && quantity > line.stock) {
      this.toast.error(`Estoque insuficiente (${line.stock} disponível).`);
      return;
    }
    this.cart.update((lines) =>
      lines.map((l) => (l.variantId === variantId ? { ...l, quantity } : l)),
    );
    this.invalidatePayments();
  }

  remove(variantId: string) {
    this.cart.update((lines) => lines.filter((l) => l.variantId !== variantId));
    this.invalidatePayments();
  }

  setDiscount(value: number) {
    this.discount.set(Math.max(0, Math.min(value, this.subtotal() - this.itemDiscounts())));
    this.invalidatePayments();
  }

  addPayment(method: PaymentMethod, amount: number, cashReceived?: number) {
    const value = round2(Math.min(amount, this.remaining()));
    if (value <= 0) return;
    this.payments.update((list) => [
      ...list,
      { method, amount: value, installments: method === 'credit_card' ? 1 : null },
    ]);
    if (method === 'cash' && cashReceived && cashReceived > value)
      this.lastChange.set(round2(cashReceived - value));
  }

  removePayment(index: number) {
    this.payments.update((list) => list.filter((_, i) => i !== index));
    this.lastChange.set(0);
  }

  /** Total mudou: os pagamentos lançados deixam de valer e precisam ser refeitos. */
  private invalidatePayments() {
    if (this.payments().length) {
      this.payments.set([]);
      this.lastChange.set(0);
    }
  }

  async checkout(): Promise<void> {
    const session = this.session();
    if (!session || !this.canFinish()) return;
    this.finishing.set(true);
    try {
      const res = await firstValueFrom(
        this.api.checkout({
          sessionId: session.id,
          storeId: this.storeId(),
          customerId: this.customer()?.id ?? null,
          cpfOnReceipt: this.cpf().trim() || null,
          items: this.cart().map((l) => ({
            variantId: l.variantId,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discount: l.discount,
          })),
          discount: this.discount(),
          payments: this.payments(),
          emitFiscalDocument: this.tenant.hasModule('fiscal'),
        }),
      );
      this.lastSale.set(res.sale);
      this.session.update((s) =>
        s
          ? {
              ...s,
              expectedAmount:
                s.expectedAmount +
                this.payments()
                  .filter((p) => p.method === 'cash')
                  .reduce((a, p) => a + p.amount, 0),
            }
          : s,
      );
      this.cart.set([]);
      this.payments.set([]);
      this.discount.set(0);
      this.customer.set(null);
      this.cpf.set('');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.finishing.set(false);
    }
  }

  /** Descarta a venda em andamento (itens, pagamentos, desconto e cliente). */
  clearSale() {
    this.cart.set([]);
    this.payments.set([]);
    this.discount.set(0);
    this.customer.set(null);
    this.cpf.set('');
  }

  newSale() {
    this.lastSale.set(null);
    this.lastChange.set(0);
  }
}

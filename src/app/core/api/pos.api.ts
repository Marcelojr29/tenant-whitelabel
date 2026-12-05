import { Injectable, inject } from '@angular/core';
import type {
  CashMovementRequest,
  CashRegister,
  CashRegisterSession,
  CheckoutRequest,
  CheckoutResponse,
  CloseRegisterRequest,
  Id,
  OpenRegisterRequest,
  PosProduct,
} from '@core/models';
import { ApiClient } from './api-client';

@Injectable({ providedIn: 'root' })
export class PosApi {
  private readonly api = inject(ApiClient);

  /** GET /pos/products/search?q=&storeId= — nome, SKU ou código de barras. */
  searchProducts(q: string, storeId: Id) {
    return this.api.get<PosProduct[]>('/pos/products/search', { q, storeId });
  }

  /** GET /pos/registers?storeId= */
  registers(storeId: Id) {
    return this.api.get<CashRegister[]>('/pos/registers', { storeId });
  }

  /** GET /pos/register/current?storeId= — sessão aberta do usuário logado, ou null. */
  currentSession(storeId: Id) {
    return this.api.get<CashRegisterSession | null>('/pos/register/current', { storeId });
  }

  /** POST /pos/register/open */
  openRegister(body: OpenRegisterRequest) {
    return this.api.post<CashRegisterSession>('/pos/register/open', body);
  }

  /** POST /pos/register/movements — sangria ou suprimento. */
  registerMovement(body: CashMovementRequest) {
    return this.api.post<CashRegisterSession>('/pos/register/movements', body);
  }

  /** POST /pos/register/close */
  closeRegister(body: CloseRegisterRequest) {
    return this.api.post<CashRegisterSession>('/pos/register/close', body);
  }

  /** POST /pos/checkout */
  checkout(body: CheckoutRequest) {
    return this.api.post<CheckoutResponse>('/pos/checkout', body);
  }
}

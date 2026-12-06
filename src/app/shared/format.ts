import { Pipe, PipeTransform } from '@angular/core';
import type { PaymentMethod, SaleStatus } from '@core/models';
import type { Tone } from './ui/status-pill';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const integer = new Intl.NumberFormat('pt-BR');

export const brl = (value: number | null | undefined): string => currency.format(value ?? 0);
export const int = (value: number | null | undefined): string => integer.format(value ?? 0);

/** '2026-12-05' ou ISO completo → '05/12/2026' (sem deslocar o dia por fuso). */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** ISO com hora → '05/12/2026 14:32' no fuso local. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    .format(new Date(iso))
    .replace(',', '');
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' }).format(new Date(iso));
}

/** Dia da semana abreviado ('seg', 'ter'…) para eixos de gráfico. */
export function weekdayShort(isoDate: string): string {
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
    .format(new Date(`${isoDate}T12:00:00`))
    .replace('.', '');
}

export function formatDelta(deltaPct: number | null): string | null {
  if (deltaPct === null) return null;
  const sign = deltaPct > 0 ? '+' : '';
  return `${sign}${deltaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs. ontem`;
}

/** Data de hoje (+ offset em dias) no formato ISO yyyy-MM-dd, no fuso local. */
export function isoDay(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  boleto: 'Boleto',
  store_credit: 'Crédito da loja',
};

export const SALE_STATUS: Record<SaleStatus, { label: string; tone: Tone }> = {
  paid: { label: 'Pago', tone: 'success' },
  pending: { label: 'Pendente', tone: 'warning' },
  canceled: { label: 'Cancelado', tone: 'danger' },
  refunded: { label: 'Devolvido', tone: 'neutral' },
};

@Pipe({ name: 'brl' })
export class BrlPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return brl(value);
  }
}

@Pipe({ name: 'dateBr' })
export class DateBrPipe implements PipeTransform {
  transform(value: string | null | undefined, withTime = false): string {
    return withTime ? formatDateTime(value) : formatDate(value);
  }
}

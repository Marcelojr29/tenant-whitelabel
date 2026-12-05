import type { Sale } from '@core/models';
import { PAYMENT_LABEL, formatDateTime } from './format';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Imprime um HTML dentro de um iframe invisível (sem abrir janela nem mexer na página atual). */
export function printHtml(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  };
}

/** Cupom não fiscal de 80 mm com os itens, o total e os pagamentos da venda. */
export function printReceipt(sale: Sale, companyName: string) {
  const items = sale.items
    .map(
      (i) =>
        `<tr><td>${i.quantity}× ${esc(i.productName)}</td><td class="r">${money.format(i.total)}</td></tr>`,
    )
    .join('');
  const payments = sale.payments
    .map(
      (p) =>
        `<tr><td>${esc(PAYMENT_LABEL[p.method])}${p.installments && p.installments > 1 ? ` (${p.installments}x)` : ''}</td><td class="r">${money.format(p.amount)}</td></tr>`,
    )
    .join('');
  printHtml(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cupom ${esc(sale.number)}</title>
<style>
  @page{margin:4mm}
  body{font:12px/1.4 ui-monospace,Menlo,Consolas,monospace;width:72mm;margin:0 auto;color:#000}
  h1{font-size:14px;text-align:center;margin:0 0 2px}
  p{margin:0;text-align:center}
  table{width:100%;border-collapse:collapse;margin:6px 0}
  td{padding:1px 0;vertical-align:top}
  .r{text-align:right;white-space:nowrap}
  hr{border:0;border-top:1px dashed #000;margin:6px 0}
  .total td{font-weight:bold;font-size:14px}
</style></head><body>
<h1>${esc(companyName)}</h1>
<p>${esc(sale.storeName)} · ${esc(sale.registerName)}</p>
<p>Pedido ${esc(sale.number)} · ${esc(formatDateTime(sale.createdAt))}</p>
<hr><table>${items}</table><hr>
<table>
<tr><td>Subtotal</td><td class="r">${money.format(sale.subtotal)}</td></tr>
<tr><td>Desconto</td><td class="r">− ${money.format(sale.discount)}</td></tr>
<tr class="total"><td>TOTAL</td><td class="r">${money.format(sale.total)}</td></tr>
</table><hr><table>${payments}</table><hr>
<p>${sale.customer ? esc(sale.customer.name) : 'Consumidor final'}</p>
<p>Documento sem valor fiscal</p>
</body></html>`);
}

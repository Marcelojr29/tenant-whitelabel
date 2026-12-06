import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { SettingsApi } from '@core/api/settings.api';
import { errorMessage } from '@core/http/api-error';
import type { TaxRegime, TaxSettings } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { Field, UiInput } from '@shared/ui/field';
import { Toggle } from '@shared/ui/toggle';

type PctKey = 'icmsPct' | 'pisPct' | 'cofinsPct' | 'issPct';

/** Regime tributário e alíquotas padrão aplicadas aos produtos e à emissão fiscal. */
@Component({
  selector: 'twl-taxes-tab',
  imports: [Card, Field, UiInput, Toggle, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-card title="Impostos">
      @if (model(); as m) {
        <form class="grid gap-4 sm:grid-cols-2" novalidate (submit)="save($event)">
          <ui-field label="Regime tributário" forId="regime">
            <select
              uiInput
              id="regime"
              [value]="m.regime"
              (change)="set({ regime: $any($event.target).value })"
            >
              @for (r of regimes; track r.value) {
                <option [value]="r.value" [selected]="r.value === m.regime">{{ r.label }}</option>
              }
            </select>
          </ui-field>
          <div></div>
          <ui-field label="NCM padrão" forId="ncm" hint="8 dígitos." [error]="ncmError()">
            <input
              uiInput
              id="ncm"
              inputmode="numeric"
              [value]="m.defaultNcm"
              (input)="set({ defaultNcm: $any($event.target).value })"
            />
          </ui-field>
          <ui-field label="CFOP padrão" forId="cfop" hint="4 dígitos." [error]="cfopError()">
            <input
              uiInput
              id="cfop"
              inputmode="numeric"
              [value]="m.defaultCfop"
              (input)="set({ defaultCfop: $any($event.target).value })"
            />
          </ui-field>
          @for (p of pcts; track p.key) {
            <ui-field [label]="p.label" [forId]="p.key">
              <input
                uiInput
                [id]="p.key"
                type="number"
                min="0"
                max="100"
                step="0.01"
                [value]="m[p.key]"
                (change)="setPct(p.key, +$any($event.target).value)"
              />
            </ui-field>
          }
          <label class="flex items-center justify-between gap-4 sm:col-span-2">
            <span>
              <span class="block text-sm font-semibold">Emitir NFC-e automaticamente</span>
              <span class="block text-[13px] text-muted"
                >O PDV emite o documento fiscal a cada venda finalizada.</span
              >
            </span>
            <ui-toggle
              label="Emitir NFC-e automaticamente"
              [checked]="m.emitFiscalByDefault"
              (checkedChange)="set({ emitFiscalByDefault: $event })"
            />
          </label>
          <div class="flex justify-end sm:col-span-2">
            <button uiButton type="submit" [disabled]="saving()">Salvar impostos</button>
          </div>
        </form>
      } @else {
        <div class="h-64 animate-pulse rounded-lg bg-track"></div>
      }
    </ui-card>
  `,
})
export class TaxesTab {
  private readonly api = inject(SettingsApi);
  private readonly toast = inject(ToastService);

  protected readonly regimes: { value: TaxRegime; label: string }[] = [
    { value: 'simples', label: 'Simples Nacional' },
    { value: 'presumido', label: 'Lucro presumido' },
    { value: 'real', label: 'Lucro real' },
  ];
  protected readonly pcts: { key: PctKey; label: string }[] = [
    { key: 'icmsPct', label: 'ICMS (%)' },
    { key: 'pisPct', label: 'PIS (%)' },
    { key: 'cofinsPct', label: 'COFINS (%)' },
    { key: 'issPct', label: 'ISS (%)' },
  ];

  private readonly current = rxResource({ stream: () => this.api.taxes() });
  protected readonly model = signal<TaxSettings | null>(null);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);

  protected readonly ncmError = () =>
    this.submitted() && !/^\d{8}$/.test(this.model()?.defaultNcm ?? '')
      ? 'O NCM tem 8 dígitos.'
      : null;
  protected readonly cfopError = () =>
    this.submitted() && !/^\d{4}$/.test(this.model()?.defaultCfop ?? '')
      ? 'O CFOP tem 4 dígitos.'
      : null;

  constructor() {
    effect(() => {
      const value = this.current.value();
      if (value) this.model.set({ ...value });
    });
  }

  protected set(change: Partial<TaxSettings>) {
    this.model.update((m) => (m ? { ...m, ...change } : m));
  }

  protected setPct(key: PctKey, value: number) {
    this.set({ [key]: Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0 });
  }

  protected async save(event: Event) {
    event.preventDefault();
    this.submitted.set(true);
    const body = this.model();
    if (!body || this.ncmError() || this.cfopError()) return;
    this.saving.set(true);
    try {
      this.model.set(await firstValueFrom(this.api.updateTaxes(body)));
      this.toast.success('Impostos salvos.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}

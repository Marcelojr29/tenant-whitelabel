import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { PlatformApi } from '@core/api/platform.api';
import { errorMessage } from '@core/http/api-error';
import type { DefaultBranding } from '@core/models';
import { ToastService } from '@core/notifications/toast.service';
import { readableTextColor } from '@core/tenant/tenant.service';
import { Button } from '@shared/ui/button';
import { Card } from '@shared/ui/card';
import { Field, UiInput } from '@shared/ui/field';
import { PageHeader } from '@shared/ui/page-header';

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Marca padrão aplicada automaticamente aos tenants novos (cada loja pode trocá-la depois). */
@Component({
  selector: 'twl-default-branding-page',
  imports: [PageHeader, Card, Field, UiInput, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-5' },
  template: `
    <ui-page-header title="Marca padrão" eyebrow="Plataforma" />
    @if (model(); as m) {
      <div class="grid items-start gap-4 xl:grid-cols-[1.4fr_1fr]">
        <ui-card title="Padrão para novos tenants">
          <form class="grid gap-4" novalidate (submit)="save($event)">
            <ui-field label="Cor primária" forId="dbColor" [error]="colorError()">
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Selecionar cor"
                  class="h-11 w-14 cursor-pointer rounded-[10px] border border-field bg-surface p-1"
                  [value]="m.primaryColor"
                  (input)="set({ primaryColor: $any($event.target).value.toUpperCase() })"
                />
                <input
                  uiInput
                  id="dbColor"
                  [value]="m.primaryColor"
                  (input)="set({ primaryColor: $any($event.target).value })"
                />
              </div>
              <div class="mt-2 flex gap-2.5" role="group" aria-label="Cores sugeridas">
                @for (c of swatches; track c) {
                  <button
                    type="button"
                    class="h-9 w-9 rounded-full border-[3px] border-surface"
                    [style.background]="c"
                    [style.box-shadow]="
                      m.primaryColor.toLowerCase() === c.toLowerCase() ? '0 0 0 2px ' + c : 'none'
                    "
                    [attr.aria-label]="'Usar a cor ' + c"
                    (click)="set({ primaryColor: c })"
                  ></button>
                }
              </div>
            </ui-field>
            <ui-field label="Título do login" forId="dbTitle" [error]="titleError()">
              <input
                uiInput
                id="dbTitle"
                [value]="m.loginTitle"
                (input)="set({ loginTitle: $any($event.target).value })"
              />
            </ui-field>
            <ui-field label="Subtítulo do login" forId="dbSub">
              <input
                uiInput
                id="dbSub"
                [value]="m.loginSubtitle"
                (input)="set({ loginSubtitle: $any($event.target).value })"
              />
            </ui-field>
            @for (i of [0, 1, 2]; track i) {
              <ui-field [label]="'Destaque ' + (i + 1)" [forId]="'dbH' + i" [optional]="true">
                <input
                  uiInput
                  [id]="'dbH' + i"
                  [value]="m.loginHighlights[i] ?? ''"
                  (input)="setHighlight(i, $any($event.target).value)"
                />
              </ui-field>
            }
            <div class="flex justify-end">
              <button uiButton type="submit" [disabled]="saving()">Salvar marca padrão</button>
            </div>
          </form>
        </ui-card>

        <ui-card title="Pré-visualização" class="h-fit">
          <div class="flex h-44 overflow-hidden rounded-xl border border-line">
            <div
              class="flex basis-[70%] flex-col justify-between p-4"
              [style.background]="validColor() ? m.primaryColor : '#1D4ED8'"
              [style.color]="textColor()"
            >
              <span class="text-sm font-bold">Nome da loja</span>
              <div>
                <p class="m-0 text-base leading-tight font-extrabold">
                  {{ m.loginTitle || 'Título do login' }}
                </p>
                <p class="m-0 mt-1 text-[11px] opacity-85">{{ m.loginSubtitle }}</p>
              </div>
            </div>
            <div class="flex basis-[30%] flex-col justify-center gap-2 p-3" aria-hidden="true">
              <div class="h-2 w-3/5 rounded bg-ink"></div>
              <div class="h-4 rounded bg-track"></div>
              <div class="h-4 rounded bg-track"></div>
              <div
                class="h-[18px] rounded"
                [style.background]="validColor() ? m.primaryColor : '#1D4ED8'"
              ></div>
            </div>
          </div>
        </ui-card>
      </div>
    } @else {
      <div class="h-96 animate-pulse rounded-xl bg-track"></div>
    }
  `,
})
export class DefaultBrandingPage {
  private readonly api = inject(PlatformApi);
  private readonly toast = inject(ToastService);

  protected readonly swatches = ['#1D4ED8', '#0F766E', '#B91C1C', '#7C3AED', '#0F172A'];
  private readonly current = rxResource({ stream: () => this.api.defaultBranding() });
  protected readonly model = signal<DefaultBranding | null>(null);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);

  protected readonly validColor = () => HEX.test(this.model()?.primaryColor ?? '');
  protected readonly textColor = () =>
    readableTextColor(this.validColor() ? this.model()!.primaryColor : '#1D4ED8');
  protected readonly colorError = () =>
    this.submitted() && !this.validColor() ? 'Use o formato #RRGGBB.' : null;
  protected readonly titleError = () =>
    this.submitted() && !this.model()?.loginTitle.trim() ? 'Informe o título do login.' : null;

  constructor() {
    effect(() => {
      const value = this.current.value();
      if (value) this.model.set({ ...value, loginHighlights: [...value.loginHighlights] });
    });
  }

  protected set(change: Partial<DefaultBranding>) {
    this.model.update((m) => (m ? { ...m, ...change } : m));
  }

  protected setHighlight(index: number, value: string) {
    const list = [...(this.model()?.loginHighlights ?? [])];
    while (list.length <= index) list.push('');
    list[index] = value;
    this.set({ loginHighlights: list });
  }

  protected async save(event: Event) {
    event.preventDefault();
    this.submitted.set(true);
    const m = this.model();
    if (!m || this.colorError() || this.titleError()) return;
    this.saving.set(true);
    try {
      const saved = await firstValueFrom(
        this.api.updateDefaultBranding({
          ...m,
          loginTitle: m.loginTitle.trim(),
          loginSubtitle: m.loginSubtitle.trim(),
          loginHighlights: m.loginHighlights.map((h) => h.trim()).filter(Boolean),
        }),
      );
      this.model.set(saved);
      this.toast.success('Marca padrão salva.');
    } catch (error) {
      this.toast.error(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }
}

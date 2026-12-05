import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Cabeçalho de página: texto pequeno acima, título e ações (conteúdo projetado) à direita. */
@Component({
  selector: 'ui-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap items-center justify-between gap-4' },
  template: `
    <div>
      @if (eyebrow()) {
        <p class="m-0 text-[13px] text-muted">{{ eyebrow() }}</p>
      }
      <h1 class="m-0 mt-0.5 text-[26px] font-bold tracking-tight">{{ title() }}</h1>
    </div>
    <div class="flex flex-wrap items-center gap-2.5">
      <ng-content />
    </div>
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly eyebrow = input<string>();
}

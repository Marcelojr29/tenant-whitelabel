import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core';

/**
 * Cartão branco com borda. `title` cria o cabeçalho; ações opcionais entram em `[cardActions]`.
 * Use `flush` quando o conteúdo (ex.: tabela) precisa encostar nas bordas.
 */
@Component({
  selector: 'ui-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    @if (title()) {
      <header
        class="flex items-center justify-between gap-3"
        [class]="flush() ? 'px-5 pt-4 pb-1' : 'mb-3.5'"
      >
        <h2 class="m-0 text-base font-semibold">{{ title() }}</h2>
        <ng-content select="[cardActions]" />
      </header>
    }
    <ng-content />
  `,
})
export class Card {
  readonly title = input<string>();
  readonly flush = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(
    () => `block rounded-xl border border-line bg-surface ${this.flush() ? '' : 'p-5'}`,
  );
}

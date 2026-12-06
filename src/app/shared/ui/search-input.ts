import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { Icon } from './icon';

/** Campo de busca com debounce. `value` só muda depois de `debounceMs` sem digitação. */
@Component({
  selector: 'ui-search-input',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <label class="relative block">
      <span class="sr-only">{{ label() }}</span>
      <ui-icon
        name="search"
        [size]="18"
        class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        class="h-11 w-full rounded-[10px] border border-line-strong bg-surface pr-3 pl-10 text-sm placeholder:text-muted"
        [value]="value()"
        [placeholder]="placeholder()"
        (input)="onInput($event)"
      />
    </label>
  `,
})
export class SearchInput {
  readonly value = model('');
  readonly placeholder = input('Buscar');
  readonly label = input('Buscar');
  readonly debounceMs = input(300);

  private timer: ReturnType<typeof setTimeout> | undefined;

  protected onInput(event: Event) {
    const text = (event.target as HTMLInputElement).value;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.value.set(text), this.debounceMs());
  }
}

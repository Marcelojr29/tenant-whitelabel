import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Círculo com as iniciais do nome. `soft` usa a cor da marca como fundo suave. */
@Component({
  selector: 'ui-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    'aria-hidden': 'true',
  },
  template: `{{ initials() }}`,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input(36);
  readonly soft = input(false);

  protected readonly initials = computed(() =>
    this.name()
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join(''),
  );

  protected readonly classes = computed(
    () =>
      `inline-flex shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${
        this.soft() ? 'bg-primary-soft text-primary' : 'bg-neutral-bg text-ink-2'
      }`,
  );
}

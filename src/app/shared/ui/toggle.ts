import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/** Interruptor acessível (role="switch"). `[(checked)]` com sinal. */
@Component({
  selector: 'ui-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <button
      type="button"
      role="switch"
      class="relative h-6 w-11 rounded-full transition-colors disabled:opacity-50"
      [class]="checked() ? 'bg-primary' : 'bg-line-strong'"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="label()"
      [disabled]="disabled()"
      (click)="checked.set(!checked())"
    >
      <span
        class="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
        [class]="checked() ? 'translate-x-5' : ''"
      ></span>
    </button>
  `,
})
export class Toggle {
  readonly checked = model(false);
  readonly label = input.required<string>();
  readonly disabled = input(false);
}

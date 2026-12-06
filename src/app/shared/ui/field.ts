import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  booleanAttribute,
  input,
} from '@angular/core';

/** Estilo padrão de campos nativos: `<input uiInput>`, `<select uiInput>`. */
@Directive({
  selector: 'input[uiInput], select[uiInput]',
  host: {
    class:
      'h-11 w-full rounded-[10px] border border-field bg-surface px-3.5 text-sm text-ink ' +
      'placeholder:text-muted disabled:bg-canvas disabled:text-muted aria-[invalid=true]:border-danger-fg ' +
      '[-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
  },
})
export class UiInput {}

/**
 * Rótulo + controle + mensagem de erro/ajuda.
 * `forId` deve ser o `id` do controle projetado.
 */
@Component({
  selector: 'ui-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-1.5' },
  template: `
    <div class="flex items-center justify-between gap-2">
      <label [attr.for]="forId()" class="text-[13px] font-medium text-ink">
        {{ label() }}
        @if (optional()) {
          <span class="font-normal text-muted">(opcional)</span>
        }
      </label>
      <ng-content select="[labelAction]" />
    </div>
    <ng-content />
    @if (error()) {
      <p class="m-0 text-xs text-danger-fg" role="alert">{{ error() }}</p>
    } @else if (hint()) {
      <p class="m-0 text-xs text-muted">{{ hint() }}</p>
    }
  `,
})
export class Field {
  readonly label = input.required<string>();
  readonly forId = input.required<string>();
  readonly error = input<string | null | undefined>(null);
  readonly hint = input<string | null>(null);
  readonly optional = input(false, { transform: booleanAttribute });
}

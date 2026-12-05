import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon, IconName } from './icon';

@Component({
  selector: 'ui-empty-state',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col items-center justify-center gap-2 px-6 py-12 text-center' },
  template: `
    <span class="flex h-12 w-12 items-center justify-center rounded-full bg-track text-muted">
      <ui-icon [name]="icon()" [size]="24" />
    </span>
    <p class="m-0 text-[15px] font-semibold">{{ title() }}</p>
    @if (text()) {
      <p class="m-0 max-w-sm text-sm text-muted">{{ text() }}</p>
    }
    <ng-content />
  `,
})
export class EmptyState {
  readonly title = input('Nada por aqui');
  readonly text = input<string>();
  readonly icon = input<IconName>('inbox');
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TenantService } from '@core/tenant/tenant.service';
import { Button } from '@shared/ui/button';
import { ToastHost } from '@shared/ui/toast-host';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastHost, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
})
export class App {
  protected readonly tenant = inject(TenantService);

  protected reload() {
    location.reload();
  }
}

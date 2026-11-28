import { Component, OnInit } from '@angular/core';
import { DjangoApiService, MfaStatus } from '../../services/django-api.service';

/** Each admin turns on two-step sign-in for their own account here. */
@Component({
  selector: 'app-security',
  standalone: false,
  templateUrl: './security.component.html',
  styleUrls: ['./security.component.css'],
})
export class SecurityComponent implements OnInit {
  status: MfaStatus | null = null;
  setup: { secret: string; otpauthUri: string } | null = null;
  recoveryCodes: string[] = [];
  code = '';
  busy = false;
  error: string | null = null;
  flash: string | null = null;

  constructor(private djangoApi: DjangoApiService) {}

  ngOnInit(): void {
    void this.load();
  }

  get groupedSecret(): string {
    return (this.setup?.secret ?? '').replace(/(.{4})/g, '$1 ').trim();
  }

  async load(): Promise<void> {
    try {
      this.status = await this.djangoApi.getMfaStatus();
    } catch (err) {
      this.error = this.message(err, 'Could not load your sign-in settings.');
    }
  }

  async start(): Promise<void> {
    await this.run(async () => {
      this.setup = await this.djangoApi.startMfaSetup();
      this.code = '';
    });
  }

  async confirm(): Promise<void> {
    await this.run(async () => {
      const result = await this.djangoApi.confirmMfaSetup(this.code.trim());
      this.recoveryCodes = result.recoveryCodes;
      this.setup = null;
      this.code = '';
      this.flash = 'Two-step sign-in is on. Save the recovery codes below now; they are shown once.';
      await this.load();
    });
  }

  async turnOff(): Promise<void> {
    await this.run(async () => {
      await this.djangoApi.disableMfa(this.code.trim());
      this.code = '';
      this.recoveryCodes = [];
      this.flash = 'Two-step sign-in is off.';
      await this.load();
    });
  }

  private async run(work: () => Promise<void>): Promise<void> {
    this.busy = true;
    this.error = null;
    this.flash = null;
    try {
      await work();
    } catch (err) {
      this.error = this.message(err, 'That did not work. Try again.');
    } finally {
      this.busy = false;
    }
  }

  private message(err: unknown, fallback: string): string {
    return err instanceof Error && err.message ? err.message : fallback;
  }
}

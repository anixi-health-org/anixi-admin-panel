import { Component, OnInit } from '@angular/core';
import { NzNotificationService } from 'ng-zorro-antd/notification';
import { ERROR_NOTIFICATION_BOX_POSITION, SUCCESS_NOTIFICATION_BOX_POSITION } from '../../../../const';
import {
  PremiumFeatureKey,
  PremiumPlan,
  PremiumSubscriber,
  PremiumSummary,
} from '../../models/premium';
import { AuthService } from '../../services/auth.service';
import { DjangoApiService } from '../../services/django-api.service';

const GB = 1024 ** 3;

type PlanDraft = {
  name: string;
  description: string;
  monthlyRands: string;
  yearlyRands: string;
  freeStorageGb: string;
  premiumStorageGb: string;
  features: Record<PremiumFeatureKey, boolean>;
};

const FEATURE_OPTIONS: { key: PremiumFeatureKey; label: string; hint: string }[] = [
  { key: 'ayah_voice_calls', label: 'Voice calls with Ayah', hint: 'Text chat with Ayah stays free.' },
  { key: 'extra_storage', label: 'More document storage', hint: 'Uses the storage sizes below.' },
  {
    key: 'advanced_insights',
    label: 'Weekly reports and health insights',
    hint: 'Weekly adherence report and wearable insights. Daily readings stay free.',
  },
];

const STATUS_LABELS: Record<PremiumSubscriber['status'], string> = {
  pending: 'Waiting for payment',
  active: 'Active',
  cancelled: 'Ends at period end',
  expired: 'Expired',
  failed: 'Payment failed',
};

const PROVIDER_LABELS: Record<PremiumSubscriber['provider'], string> = {
  payfast: 'PayFast',
  app_store: 'App Store',
  google_play: 'Google Play',
  grant: 'Granted',
};

@Component({
  selector: 'app-premium',
  standalone: false,
  templateUrl: './premium.component.html',
  styleUrl: './premium.component.css',
})
export class PremiumComponent implements OnInit {
  plan: PremiumPlan | null = null;
  draft: PlanDraft | null = null;
  summary: PremiumSummary | null = null;
  subscribers: PremiumSubscriber[] = [];
  total = 0;
  pageIndex = 1;
  pageSize = 25;
  statusFilter = '';
  isLoadingPlan = true;
  isLoadingSubscribers = true;
  isSaving = false;
  canManage = false;
  planError: string | null = null;
  subscribersError: string | null = null;
  readonly featureOptions = FEATURE_OPTIONS;

  constructor(
    private djangoApi: DjangoApiService,
    private authService: AuthService,
    private notification: NzNotificationService,
  ) {}

  ngOnInit(): void {
    this.canManage = this.authService.hasPermission('manageUsers');
    void this.loadPlan();
    void this.loadSubscribers();
  }

  async loadPlan(): Promise<void> {
    this.isLoadingPlan = true;
    this.planError = null;
    try {
      this.plan = await this.djangoApi.getPremiumPlan();
      this.draft = this.toDraft(this.plan);
    } catch (err) {
      this.planError = err instanceof Error ? err.message : 'Could not load the Premium plan.';
    } finally {
      this.isLoadingPlan = false;
    }
  }

  async loadSubscribers(): Promise<void> {
    this.isLoadingSubscribers = true;
    this.subscribersError = null;
    try {
      const { data, metadata } = await this.djangoApi.listPremiumSubscribers({
        status: this.statusFilter,
        page: this.pageIndex,
        pageSize: this.pageSize,
      });
      this.summary = data.summary;
      this.subscribers = data.results;
      this.total = Number(metadata?.['total'] ?? data.results.length);
    } catch (err) {
      this.subscribersError = err instanceof Error ? err.message : 'Could not load subscribers.';
    } finally {
      this.isLoadingSubscribers = false;
    }
  }

  private toDraft(plan: PremiumPlan): PlanDraft {
    const enabled = new Set(plan.features.map((f) => f.key));
    return {
      name: plan.name,
      description: plan.description,
      monthlyRands: plan.monthlyPriceCents != null ? String(plan.monthlyPriceCents / 100) : '',
      yearlyRands: plan.yearlyPriceCents != null ? String(plan.yearlyPriceCents / 100) : '',
      freeStorageGb: plan.freeStorageBytes != null ? String(+(plan.freeStorageBytes / GB).toFixed(2)) : '',
      premiumStorageGb: plan.premiumStorageBytes != null ? String(+(plan.premiumStorageBytes / GB).toFixed(2)) : '',
      features: {
        ayah_voice_calls: enabled.has('ayah_voice_calls'),
        extra_storage: enabled.has('extra_storage'),
        advanced_insights: enabled.has('advanced_insights'),
      },
    };
  }

  private toCents(value: string, label: string): number | null {
    const trimmed = value.trim().replace(',', '.');
    if (!trimmed) return null;
    const amount = Number(trimmed);
    if (!Number.isFinite(amount) || amount < 0) throw new Error(`${label} must be an amount in rand.`);
    return Math.round(amount * 100);
  }

  private toBytes(value: string, label: string): number | null {
    const trimmed = value.trim().replace(',', '.');
    if (!trimmed) return null;
    const gb = Number(trimmed);
    if (!Number.isFinite(gb) || gb <= 0) throw new Error(`${label} must be a number of GB.`);
    return Math.round(gb * GB);
  }

  get draftReadyForSale(): boolean {
    return !!this.draft && (this.draft.monthlyRands.trim() !== '' || this.draft.yearlyRands.trim() !== '');
  }

  async save(putOnSale?: boolean): Promise<void> {
    if (!this.draft || !this.plan) return;
    if (putOnSale === false && !confirm('Take Premium off sale? Warriors will no longer be able to buy it, and locked features unlock for everyone. Current subscribers keep Premium.')) {
      return;
    }
    if (putOnSale === true && !confirm('Put Premium on sale? Voice calls, extra storage and insights lock for Warriors who do not have Premium.')) {
      return;
    }
    let patch;
    try {
      const features = (Object.keys(this.draft.features) as PremiumFeatureKey[]).filter((k) => this.draft!.features[k]);
      if (features.length === 0) throw new Error('Choose at least one Premium feature.');
      patch = {
        name: this.draft.name.trim(),
        description: this.draft.description.trim(),
        features,
        monthlyPriceCents: this.toCents(this.draft.monthlyRands, 'Monthly price'),
        yearlyPriceCents: this.toCents(this.draft.yearlyRands, 'Yearly price'),
        freeStorageBytes: this.toBytes(this.draft.freeStorageGb, 'Free storage'),
        premiumStorageBytes: this.toBytes(this.draft.premiumStorageGb, 'Premium storage'),
        ...(putOnSale === undefined ? {} : { isActive: putOnSale }),
      };
    } catch (err) {
      this.notify(false, err instanceof Error ? err.message : 'Check the plan details.');
      return;
    }
    this.isSaving = true;
    try {
      this.plan = await this.djangoApi.updatePremiumPlan(patch);
      this.draft = this.toDraft(this.plan);
      this.notify(
        true,
        putOnSale === true ? 'Premium is on sale.' : putOnSale === false ? 'Premium is off sale.' : 'Plan saved.',
      );
    } catch (err) {
      this.notify(false, err instanceof Error ? err.message : 'Could not save the plan.');
    } finally {
      this.isSaving = false;
    }
  }

  private notify(ok: boolean, message: string): void {
    if (ok) {
      this.notification.success('Anixi Premium', message, SUCCESS_NOTIFICATION_BOX_POSITION);
    } else {
      this.notification.error('Anixi Premium', message, ERROR_NOTIFICATION_BOX_POSITION);
    }
  }

  applyStatusFilter(): void {
    this.pageIndex = 1;
    void this.loadSubscribers();
  }

  onPageIndexChange(page: number): void {
    this.pageIndex = page;
    void this.loadSubscribers();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.applyStatusFilter();
  }

  rands(cents: number | null | undefined): string {
    if (cents == null) return 'Not set';
    const value = cents / 100;
    return `R${value.toLocaleString('en-ZA', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  }

  statusLabel(status: PremiumSubscriber['status']): string {
    return STATUS_LABELS[status] ?? status;
  }

  statusTone(status: PremiumSubscriber['status']): string {
    if (status === 'active') return 'green';
    if (status === 'cancelled' || status === 'pending') return 'pending';
    if (status === 'failed') return 'red';
    return 'slate';
  }

  providerLabel(provider: PremiumSubscriber['provider']): string {
    return PROVIDER_LABELS[provider] ?? provider;
  }
}

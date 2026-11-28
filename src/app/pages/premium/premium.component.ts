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
  freeDailyMessages: string;
  features: Record<PremiumFeatureKey, boolean>;
};

type FeatureGroup = 'Ayah' | 'Health' | 'Care';

type FeatureOption = { key: PremiumFeatureKey; label: string; hint: string; group: FeatureGroup };

const FEATURE_OPTIONS: FeatureOption[] = [
  { group: 'Ayah', key: 'ayah_voice_calls', label: 'Voice calls with Ayah', hint: 'Text chat with Ayah stays free.' },
  {
    group: 'Ayah',
    key: 'ayah_avatar',
    label: 'Face to face with Ayah',
    hint: 'Live video avatar. Separate from voice calls. English only.',
  },
  {
    group: 'Ayah',
    key: 'ayah_natural_voice',
    label: "Ayah's natural voice",
    hint: "Ayah's lifelike voice when she speaks. Free Warriors hear the standard voice.",
  },
  {
    group: 'Ayah',
    key: 'ayah_unlimited_chat',
    label: 'Unlimited chat with Ayah',
    hint: 'Free Warriors get the daily allowance below. Urgent and crisis messages always go through.',
  },
  {
    group: 'Ayah',
    key: 'ayah_photo_questions',
    label: 'Send photos to Ayah',
    hint: 'Photos of pills, meals or letters in chat. Free Warriors can describe them in words.',
  },
  { group: 'Health', key: 'extra_storage', label: 'More document storage', hint: 'Uses the storage sizes below.' },
  {
    group: 'Health',
    key: 'advanced_insights',
    label: 'Weekly reports and health insights',
    hint: 'Weekly adherence report and wearable trends. Daily readings stay free.',
  },
  {
    group: 'Ayah',
    key: 'ayah_saved_memory',
    label: "Ayah's saved memories & summary",
    hint: 'See and manage what Ayah remembers about you. Chat with Ayah stays free.',
  },
  {
    group: 'Care',
    key: 'family_caregivers',
    label: 'Invite family caregivers',
    hint: 'Nominate family by email so they can follow your care in the app.',
  },
  {
    group: 'Care',
    key: 'prevention_health_check',
    label: 'Prevention health check',
    hint: 'Diabetes risk questionnaire and personal score. Clinic screening days stay free.',
  },
  {
    group: 'Care',
    key: 'professional_care_search',
    label: 'Find professional caregivers',
    hint: 'Browse verified professional carers on Anixi.',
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

/** Rand amount: whole number, optional 1-2 decimals with a dot or comma, no thousands separators. */
const PRICE_PATTERN = /^\d+([.,]\d{1,2})?$/;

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
  readonly totalFeatureOptions = FEATURE_OPTIONS.length;
  readonly featureGroups = (['Ayah', 'Health', 'Care'] as const).map((group) => ({
    group,
    options: FEATURE_OPTIONS.filter((option) => option.group === group),
  }));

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
      freeDailyMessages: String(plan.freeDailyAyahMessages ?? 20),
      features: Object.fromEntries(
        FEATURE_OPTIONS.map((option) => [option.key, enabled.has(option.key)]),
      ) as Record<PremiumFeatureKey, boolean>,
    };
  }

  /** Message for an invalid price, or null when it is empty or valid. */
  priceError(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed || PRICE_PATTERN.test(trimmed)) return null;
    return 'Use digits only, with up to two decimals (for example 99 or 99.50). No thousands separators.';
  }

  private toCents(value: string, label: string): number | null {
    const trimmed = value.trim();
    if (!trimmed) return null;
    // "1,000" must not become 1.000: a comma is only accepted as the decimal separator.
    if (!PRICE_PATTERN.test(trimmed)) {
      throw new Error(`${label}: ${this.priceError(trimmed)}`);
    }
    const amount = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < 0) throw new Error(`${label} must be an amount in rand.`);
    return Math.round(amount * 100);
  }

  private toBytes(value: string, label: string): number | null {
    const raw = value.trim().replace(/\s+/g, '');
    if (!raw) return null;
    // "1,5" and "1.5" are one and a half GB. "1,500" or "1.000" could be a thousand: ask for a plain number.
    if (!/^\d+([.,]\d{1,2})?$/.test(raw)) {
      throw new Error(`${label} must be a number of GB, like 2 or 1.5 (at most two decimals, no thousands separators).`);
    }
    const trimmed = raw.replace(',', '.');
    const gb = Number(trimmed);
    if (!Number.isFinite(gb) || gb <= 0) throw new Error(`${label} must be a number of GB.`);
    return Math.round(gb * GB);
  }

  get selectedCount(): number {
    return this.draft ? Object.values(this.draft.features).filter(Boolean).length : 0;
  }

  get draftReadyForSale(): boolean {
    return !!this.draft && (this.draft.monthlyRands.trim() !== '' || this.draft.yearlyRands.trim() !== '');
  }

  async save(putOnSale?: boolean): Promise<void> {
    if (!this.draft || !this.plan) return;
    if (putOnSale === false && !confirm('Take Premium off sale? Warriors will no longer be able to buy it, and locked features unlock for everyone. Current subscribers keep Premium.')) {
      return;
    }
    if (putOnSale === true && !confirm('Put Premium on sale? The features ticked below lock for Warriors who do not have Premium.')) {
      return;
    }
    let patch;
    try {
      const features = (Object.keys(this.draft.features) as PremiumFeatureKey[]).filter((k) => this.draft!.features[k]);
      if (features.length === 0) throw new Error('Choose at least one Premium feature.');
      const daily = Number(this.draft.freeDailyMessages.trim());
      if (!Number.isInteger(daily) || daily < 1 || daily > 500) {
        throw new Error('Free messages a day must be a whole number from 1 to 500.');
      }
      patch = {
        name: this.draft.name.trim(),
        description: this.draft.description.trim(),
        features,
        monthlyPriceCents: this.toCents(this.draft.monthlyRands, 'Monthly price'),
        yearlyPriceCents: this.toCents(this.draft.yearlyRands, 'Yearly price'),
        freeStorageBytes: this.toBytes(this.draft.freeStorageGb, 'Free storage'),
        premiumStorageBytes: this.toBytes(this.draft.premiumStorageGb, 'Premium storage'),
        freeDailyAyahMessages: daily,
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

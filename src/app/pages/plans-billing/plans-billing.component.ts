import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EmployerClinicLink,
  PracticeBillingRequestRow,
  PracticeBillingStatus,
  PracticeCommercialRow,
  SubscriptionPlanRow,
} from '../../models/premium';
import { AuthService } from '../../services/auth.service';
import { DjangoApiService } from '../../services/django-api.service';

const GB = 1024 ** 3;
const PRICE_PATTERN = /^\d+(\.\d{1,2})?$/;

type PlanDraft = { monthlyRands: string; yearlyRands: string; storageGb: string; isActive: boolean };
type PracticeDraft = { planCode: string; clinicianSeats: number; giftSeats: number; grandfathered: boolean };

/**
 * Ops console for money that is not in the Premium screen: Plus and practice plan prices,
 * which practice is on which plan, Plus gift seats, and invoices practices asked for.
 * Practices cannot set their own plan; this page is the only place it changes.
 */
@Component({
  selector: 'app-plans-billing',
  standalone: false,
  templateUrl: './plans-billing.component.html',
  styleUrls: ['./plans-billing.component.css'],
})
export class PlansBillingComponent implements OnInit {
  plans: SubscriptionPlanRow[] = [];
  planDrafts: Record<string, PlanDraft> = {};
  practices: PracticeCommercialRow[] = [];
  practiceDrafts: Record<string, PracticeDraft> = {};
  practicePlans: { code: string; name: string; rank: number }[] = [];
  billing: PracticeBillingRequestRow[] = [];
  links: EmployerClinicLink[] = [];
  query = '';
  tab: 'patients' | 'clinics' = 'patients';
  clinicPlanCode = '';
  canManage = false;
  loading = true;
  saving: string | null = null;
  error: string | null = null;
  flash: string | null = null;
  readonly billingStatuses: { value: PracticeBillingStatus; label: string }[] = [
    { value: 'pending_invoice', label: 'Waiting for invoice' },
    { value: 'invoiced', label: 'Invoiced' },
    { value: 'paid', label: 'Paid' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  constructor(
    private djangoApi: DjangoApiService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.canManage = this.authService.hasPermission('manageUsers');
    this.tab = this.route.snapshot.queryParamMap.get('tab') === 'clinics' ? 'clinics' : 'patients';
    void this.loadAll();
  }

  get clinicPlans(): SubscriptionPlanRow[] {
    return this.plans.filter((plan) => plan.audience === 'practice');
  }

  get selectedClinicPlan(): SubscriptionPlanRow | null {
    const plans = this.clinicPlans;
    return plans.find((plan) => plan.code === this.clinicPlanCode) ?? plans[0] ?? null;
  }

  setTab(tab: 'patients' | 'clinics'): void {
    this.tab = tab;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
  }

  async loadAll(): Promise<void> {
    this.loading = true;
    this.error = null;
    try {
      const [catalog, commercial, links] = await Promise.all([
        this.djangoApi.listPlans(),
        this.djangoApi.getPracticeCommercial(this.query),
        this.djangoApi.listEmployerClinicLinks(),
      ]);
      this.setPlans(catalog.plans);
      this.setPractices(commercial.practices);
      this.practicePlans = commercial.practicePlans;
      this.billing = commercial.billingRequests;
      this.links = links;
    } catch (err) {
      this.error = this.message(err, 'Could not load plans and billing.');
    } finally {
      this.loading = false;
    }
  }

  async search(): Promise<void> {
    try {
      const commercial = await this.djangoApi.getPracticeCommercial(this.query);
      this.setPractices(commercial.practices);
    } catch (err) {
      this.error = this.message(err, 'Could not search practices.');
    }
  }

  priceError(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed || PRICE_PATTERN.test(trimmed)) return null;
    return 'Digits only, up to two decimals (for example 49 or 49.50).';
  }

  planHasError(code: string): boolean {
    const draft = this.planDrafts[code];
    return !!draft && (!!this.priceError(draft.monthlyRands) || !!this.priceError(draft.yearlyRands));
  }

  async savePlan(plan: SubscriptionPlanRow): Promise<void> {
    const draft = this.planDrafts[plan.code];
    if (!draft || this.planHasError(plan.code)) return;
    const patch: Record<string, unknown> = {
      monthlyPriceCents: this.cents(draft.monthlyRands),
      yearlyPriceCents: this.cents(draft.yearlyRands),
      isActive: draft.isActive,
    };
    if (plan.audience === 'patient' && plan.rank === 2) {
      patch['plusStorageBytes'] = this.bytes(draft.storageGb);
    }
    await this.run(`plan:${plan.code}`, async () => {
      const saved = await this.djangoApi.updatePlan(plan.code, patch);
      this.setPlans(this.plans.map((row) => (row.code === saved.code ? saved : row)));
      return `${saved.name} saved.`;
    });
  }

  async savePractice(row: PracticeCommercialRow): Promise<void> {
    const draft = this.practiceDrafts[row.practiceId];
    if (!draft) return;
    await this.run(`practice:${row.practiceId}`, async () => {
      const saved = await this.djangoApi.updatePracticeCommercial(row.practiceId, {
        planCode: draft.planCode,
        clinicianSeats: Number(draft.clinicianSeats),
        giftSeats: Number(draft.giftSeats),
        grandfathered: draft.grandfathered,
      });
      this.setPractices(this.practices.map((p) => (p.practiceId === saved.practiceId ? saved : p)));
      return `${saved.practiceName} saved.`;
    });
  }

  async setBillingStatus(row: PracticeBillingRequestRow, status: PracticeBillingStatus): Promise<void> {
    await this.run(`bill:${row.id}`, async () => {
      const saved = await this.djangoApi.updatePracticeBillingRequest(row.id, status);
      this.billing = this.billing.map((b) => (b.id === saved.id ? saved : b));
      return `Billing request for ${saved.practiceName} marked ${this.statusLabel(saved.status)}.`;
    });
  }

  statusLabel(status: string): string {
    return this.billingStatuses.find((s) => s.value === status)?.label ?? status;
  }

  rands(cents: number | null): string {
    if (cents == null) return 'Not set';
    return `R${(cents / 100).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  linkLabel(status: EmployerClinicLink['linkStatus']): string {
    return status === 'accepted' ? 'Linked' : status === 'pending' ? 'Waiting for the clinic' : 'Declined';
  }

  private async run(key: string, work: () => Promise<string>): Promise<void> {
    if (!this.canManage) return;
    this.saving = key;
    this.error = null;
    this.flash = null;
    try {
      this.flash = await work();
    } catch (err) {
      this.error = this.message(err, 'Could not save.');
    } finally {
      this.saving = null;
    }
  }

  private setPlans(plans: SubscriptionPlanRow[]): void {
    this.plans = plans;
    this.planDrafts = Object.fromEntries(
      plans.map((plan) => [
        plan.code,
        {
          monthlyRands: plan.monthlyPriceCents != null ? String(plan.monthlyPriceCents / 100) : '',
          yearlyRands: plan.yearlyPriceCents != null ? String(plan.yearlyPriceCents / 100) : '',
          storageGb: plan.plusStorageBytes != null ? String(+(plan.plusStorageBytes / GB).toFixed(2)) : '',
          isActive: plan.isActive,
        },
      ]),
    );
  }

  private setPractices(rows: PracticeCommercialRow[]): void {
    this.practices = rows;
    this.practiceDrafts = Object.fromEntries(
      rows.map((row) => [
        row.practiceId,
        {
          planCode: row.planCode ?? '',
          clinicianSeats: row.clinicianSeats,
          giftSeats: row.giftSeats,
          grandfathered: row.grandfathered,
        },
      ]),
    );
  }

  private cents(rands: string): number | null {
    const trimmed = rands.trim();
    return trimmed ? Math.round(Number(trimmed) * 100) : null;
  }

  private bytes(gb: string): number | null {
    const trimmed = gb.trim();
    return trimmed ? Math.round(Number(trimmed) * GB) : null;
  }

  private message(err: unknown, fallback: string): string {
    return err instanceof Error && err.message ? err.message : fallback;
  }
}

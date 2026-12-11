export type PremiumFeatureKey =
  | 'ayah_voice_calls'
  | 'ayah_avatar'
  | 'ayah_natural_voice'
  | 'ayah_unlimited_chat'
  | 'ayah_photo_questions'
  | 'extra_storage'
  | 'advanced_insights'
  | 'ayah_saved_memory'
  | 'family_caregivers'
  | 'prevention_health_check'
  | 'professional_care_search';

export interface PremiumPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  features: { key: PremiumFeatureKey; label: string }[];
  currency: string;
  monthlyPriceCents: number | null;
  yearlyPriceCents: number | null;
  freeStorageBytes: number | null;
  premiumStorageBytes: number | null;
  freeDailyAyahMessages: number;
  voiceMinutes: number | null;
  avatarMinutes: number | null;
  fairUseMessagesMonth: number | null;
  trialDays: number;
  iosProductMonthly: string;
  iosProductYearly: string;
  androidProductMonthly: string;
  androidProductYearly: string;
  launchGrantDays: number;
  highlight: string;
  plusStorageBytes?: number | null;
  isActive: boolean;
  onSale: boolean;
}

export interface PremiumPlanUpdate {
  name: string;
  description: string;
  features: PremiumFeatureKey[];
  monthlyPriceCents: number | null;
  yearlyPriceCents: number | null;
  freeStorageBytes: number | null;
  plusStorageBytes: number | null;
  premiumStorageBytes: number | null;
  freeDailyAyahMessages: number;
  voiceMinutes: number | null;
  avatarMinutes: number | null;
  fairUseMessagesMonth: number | null;
  trialDays: number;
  iosProductMonthly: string;
  iosProductYearly: string;
  androidProductMonthly: string;
  androidProductYearly: string;
  launchGrantDays: number;
  highlight: string;
  isActive: boolean;
}

export interface PremiumSummary {
  premiumNow: number;
  monthly: number;
  yearly: number;
  renewing: number;
  monthlyRevenueCents: number;
}

export interface PremiumSubscriber {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  status: 'pending' | 'active' | 'cancelled' | 'expired' | 'failed';
  interval: 'monthly' | 'yearly';
  provider: 'payfast' | 'manza' | 'app_store' | 'google_play' | 'grant';
  amountCents: number;
  currency: string;
  startedAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string | null;
  lastPaymentAt: string | null;
}

/** Any Patient or practice plan, as the ops console edits it. */
export interface SubscriptionPlanRow extends PremiumPlan {
  audience: 'patient' | 'practice';
  rank: number;
  plusStorageBytes: number | null;
}

export interface GoLiveCheck {
  priced: boolean;
  storeIos: boolean;
  storeAndroid: boolean;
  manza: boolean;
  marginOk: boolean;
  ready: boolean;
}

export interface PlanCatalog {
  plans: SubscriptionPlanRow[];
  features: { key: PremiumFeatureKey; label: string }[];
  goLive?: Record<string, GoLiveCheck>;
}

export interface MarginPlanRow {
  code: string;
  name: string;
  payingWarriors: number;
  averageCostCents: number;
  netPriceCents: number;
  costSharePercent: number | null;
  overTarget: boolean;
}

export interface MarginReport {
  targetPercent: number;
  overTarget: boolean;
  manzaConfigured: boolean;
  plans: MarginPlanRow[];
}

export interface FunnelReport {
  totals: { event: string; count: number }[];
  byTrigger: { event: string; trigger: string; count: number }[];
}

export interface PracticeCommercialRow {
  practiceId: string;
  practiceName: string;
  orgType: string;
  planCode: string | null;
  planName: string | null;
  clinicianSeats: number;
  giftSeats: number;
  giftSeatsUsed: number;
  grandfathered: boolean;
}

export type PracticeBillingStatus = 'pending_invoice' | 'invoiced' | 'paid' | 'cancelled';

export interface PracticeBillingRequestRow {
  id: string;
  practiceId: string;
  practiceName: string;
  planCode: string;
  planName: string;
  interval: string;
  amountCents: number;
  status: PracticeBillingStatus;
  note: string;
  createdAt: string | null;
}

export interface PracticeCommercialOverview {
  practices: PracticeCommercialRow[];
  billingRequests: PracticeBillingRequestRow[];
  practicePlans: { code: string; name: string; rank: number }[];
}

export interface EmployerClinicLink {
  id: string;
  practiceId: string;
  practiceName: string;
  organizationName: string;
  name: string;
  active: boolean;
  linkStatus: 'pending' | 'accepted' | 'declined';
  decidedAt: string | null;
}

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
  premiumStorageBytes: number | null;
  freeDailyAyahMessages: number;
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
  provider: 'payfast' | 'app_store' | 'google_play' | 'grant';
  amountCents: number;
  currency: string;
  startedAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string | null;
  lastPaymentAt: string | null;
}

export type PracticeOrgType = 'solo' | 'clinic';

export type PracticeLocation = {
  id?: string;
  name?: string;
  address?: string;
  type?: string;
};

export type PracticeBillingProfile = {
  phone?: string;
  email?: string;
  website?: string;
  documentFooter?: string;
  vatNumber?: string;
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  accountType?: string;
  branchName?: string;
  swiftCode?: string;
  branchCode?: string;
};

export type PracticePublicListing = {
  published?: boolean;
  slug?: string;
  tagline?: string;
  description?: string;
  heroImageUrl?: string;
  city?: string;
  province?: string;
  services?: string[];
  acceptsMedicalAid?: boolean;
};

export type PracticeRecord = Record<string, unknown> & {
  id: string;
  name?: string;
  tradingName?: string;
  timezone?: string;
  ownerId?: string;
  ownerDisplayName?: string;
  ownerEmail?: string;
  ownerPhone?: string;
  orgType?: PracticeOrgType | string;
  bhfPracticeNumber?: string;
  clinicCode?: string;
  logoUrl?: string;
  locations?: PracticeLocation[];
  rooms?: Array<Record<string, unknown>>;
  consultTypes?: unknown[];
  consultTypeSettings?: Array<Record<string, unknown>>;
  publicListing?: PracticePublicListing;
  acceptedSchemes?: Array<Record<string, unknown>>;
  acceptedPlans?: Array<Record<string, unknown>>;
  configureAcceptedSchemes?: boolean;
  billingProfile?: PracticeBillingProfile;
  createdAt?: unknown;
  updatedAt?: unknown;
};

export type PracticeMemberRecord = Record<string, unknown> & {
  id: string;
  uid?: string;
  displayName?: string;
  email?: string;
  phoneNumber?: string;
  role?: string;
  status?: string;
  isClinician?: boolean;
  isActive?: boolean;
  accountKind?: string;
};

export function getPracticeName(practice: PracticeRecord): string {
  const name = typeof practice.name === 'string' ? practice.name.trim() : '';
  if (name) return name;
  const trading =
    typeof practice.tradingName === 'string' ? practice.tradingName.trim() : '';
  return trading || 'Unnamed establishment';
}

export function getPracticeOrgType(practice: PracticeRecord): PracticeOrgType {
  return practice.orgType === 'clinic' ? 'clinic' : 'solo';
}

export function formatPracticeOrgLabel(practice: PracticeRecord): string {
  return getPracticeOrgType(practice) === 'clinic'
    ? 'Clinic'
    : 'Private practice';
}

export function formatPracticeLocations(practice: PracticeRecord): string {
  const locations = Array.isArray(practice.locations) ? practice.locations : [];
  if (!locations.length) return 'No locations listed';
  return locations
    .map((loc) => {
      const name = loc.name?.trim() || 'Location';
      const address = loc.address?.trim();
      return address ? `${name} — ${address}` : name;
    })
    .join('; ');
}

export function isClinicAdminMember(member: PracticeMemberRecord): boolean {
  if (String(member.accountKind ?? '').toLowerCase() === 'clinic_admin') return true;
  if (member.isClinician === true) return false;
  const role = String(member.role ?? '').toLowerCase();
  return (
    role === 'owner' ||
    role === 'practice_manager' ||
    role === 'clinic_admin' ||
    member.isClinician === false
  );
}

export function formatMemberRole(role?: string): string {
  switch (String(role ?? '').toLowerCase()) {
    case 'owner':
      return 'Owner';
    case 'practice_manager':
      return 'Practice manager';
    case 'clinic_admin':
      return 'Clinic admin';
    case 'doctor':
      return 'Doctor';
    case 'receptionist':
      return 'Receptionist';
    case 'billing_clerk':
      return 'Billing';
    case 'delegate':
      return 'Delegate';
    default:
      return role ? role.replace(/_/g, ' ') : 'Member';
  }
}

export function practiceMatchesSearch(practice: PracticeRecord, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    getPracticeName(practice),
    practice.tradingName,
    practice.bhfPracticeNumber,
    practice.clinicCode,
    practice.ownerId,
    practice.ownerEmail,
    formatPracticeOrgLabel(practice),
    formatPracticeLocations(practice),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

export function normalizeBillingProfile(raw: unknown): PracticeBillingProfile {
  if (!raw || typeof raw !== 'object') return {};
  const row = raw as Record<string, unknown>;
  const pick = (key: keyof PracticeBillingProfile) => {
    const v = row[key];
    return typeof v === 'string' ? v.trim() : '';
  };
  const out: PracticeBillingProfile = {};
  for (const key of [
    'phone',
    'email',
    'website',
    'documentFooter',
    'vatNumber',
    'bankName',
    'accountHolder',
    'accountNumber',
    'accountType',
    'branchName',
    'swiftCode',
    'branchCode',
  ] as const) {
    const value = pick(key);
    if (value) out[key] = value;
  }
  return out;
}

export function formatMedicalAidSummary(practice: PracticeRecord): string {
  if (practice.configureAcceptedSchemes) return 'Needs scheme configuration';
  const schemes = Array.isArray(practice.acceptedSchemes) ? practice.acceptedSchemes : [];
  const plans = Array.isArray(practice.acceptedPlans) ? practice.acceptedPlans : [];
  if (!schemes.length && !plans.length) return 'None configured';
  const schemeNames = schemes
    .map((s) => String(s['name'] ?? s['schemeName'] ?? '').trim())
    .filter(Boolean);
  if (schemeNames.length) return schemeNames.join(', ');
  return `${plans.length} plan(s)`;
}

export function formatConsultTypesSummary(practice: PracticeRecord): string {
  const settings = Array.isArray(practice.consultTypeSettings)
    ? practice.consultTypeSettings
    : [];
  if (settings.length) {
    const enabled = settings.filter((row) => row['enabled'] !== false);
    if (!enabled.length) return 'No enabled consult types';
    return enabled
      .map((row) => {
        const label = String(row['name'] ?? row['type'] ?? row['id'] ?? 'Type').trim();
        const mins = row['durationMinutes'];
        return typeof mins === 'number' ? `${label} (${mins} min)` : label;
      })
      .join(', ');
  }
  const legacy = Array.isArray(practice.consultTypes) ? practice.consultTypes : [];
  if (!legacy.length) return 'Not provided';
  return legacy.map((t) => String(t)).join(', ');
}

export function formatRoomsSummary(practice: PracticeRecord): string {
  const rooms = Array.isArray(practice.rooms) ? practice.rooms : [];
  if (!rooms.length) return 'Not provided';
  return rooms
    .map((room) => {
      const name = String(room['name'] ?? 'Room').trim();
      const loc = String(room['locationId'] ?? room['locationName'] ?? '').trim();
      return loc ? `${name} (${loc})` : name;
    })
    .join('; ');
}

export function formatPublicListingSummary(practice: PracticeRecord): {
  published: boolean;
  headline: string;
  detail: string;
} {
  const listing =
    practice.publicListing && typeof practice.publicListing === 'object'
      ? practice.publicListing
      : {};
  const published = listing.published === true;
  const tagline = String(listing.tagline ?? '').trim();
  const city = String(listing.city ?? '').trim();
  const province = String(listing.province ?? '').trim();
  const place = [city, province].filter(Boolean).join(', ');
  const headline = published ? 'Published on patient browse' : 'Not published';
  const parts = [tagline, place].filter(Boolean);
  return { published, headline, detail: parts.join(' · ') || 'Not provided' };
}

export function formatMemberStatus(member: PracticeMemberRecord): string {
  const status = String(member.status ?? 'active').toLowerCase();
  if (status === 'active') return member.isActive === false ? 'Inactive user' : 'Active';
  return status.replace(/_/g, ' ');
}

export function memberContactLine(member: PracticeMemberRecord): string {
  const phone =
    typeof member['phoneNumber'] === 'string'
      ? member['phoneNumber'].trim()
      : typeof member['phone'] === 'string'
        ? member['phone'].trim()
        : '';
  const parts = [typeof member.email === 'string' ? member.email.trim() : '', phone].filter(
    Boolean
  );
  return parts.join(' · ') || 'No contact on file';
}

export function otherStaffMembers(
  members: PracticeMemberRecord[] | null | undefined
): PracticeMemberRecord[] {
  return (members ?? []).filter(
    (m) => !isClinicAdminMember(m) && !isClinicianMember(m)
  );
}

export function isClinicianMember(member: PracticeMemberRecord): boolean {
  if (isClinicAdminMember(member)) return false;
  if (member.isClinician === true) return true;
  const role = String(member.role ?? '').toLowerCase();
  return role === 'doctor' || role === 'owner';
}

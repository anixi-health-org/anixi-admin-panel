export type AdminOpsRole = 'super_admin' | 'support' | 'clinical_ops' | 'read_only';

export type AdminPermissions = {
  manageTeam?: boolean;
  manageUsers?: boolean;
  editUserContact?: boolean;
  verifyDoctors?: boolean;
  sendActivationReminders?: boolean;
  viewAudit?: boolean;
  manageCatalog?: boolean;
  manageContent?: boolean;
  managePartners?: boolean;
  manageHandoffs?: boolean;
};

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'super_admin';
  opsRole?: AdminOpsRole;
  permissions?: AdminPermissions;
  isSuperuser?: boolean;
}

export interface AdminTeamMember {
  id: string;
  email: string;
  displayName: string;
  opsRole: AdminOpsRole;
  permissions: AdminPermissions;
  active: boolean;
  isStaff: boolean;
  createdAt?: string;
}

export interface PendingActivationRow {
  id: string;
  patientId: string;
  displayName: string;
  contactEmail: string;
  phoneNumber?: string;
  phoneE164?: string | null;
  whatsappStatus?: 'verified' | 'reachable' | 'not_on_whatsapp' | 'unknown' | 'invalid';
  practiceId?: string;
  practiceName?: string;
  clinicCode?: string;
  activationCode?: string;
  dateOfBirth?: string;
  mrn?: string;
  notes?: string;
  canRemind?: boolean;
  canRemindEmail?: boolean;
  canRemindWhatsapp?: boolean;
  createdAt?: string;
  lastRemindedAt?: string;
}

export interface CrmEmailTemplate {
  id: string;
  name: string;
  category: string;
  subject: string;
  htmlBody: string;
  textBody?: string;
  isDefault?: boolean;
  placeholderHelp?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Furthest step a patient reached after their app invite. */
export type AppInviteStage =
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'link_opened'
  | 'app_opened'
  | 'activated';

export interface AppInviteSummary {
  invited: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  linkOpened: number;
  appOpened: number;
  activated: number;
  days: number;
}

export interface AppInviteRow {
  patientId: string;
  displayName: string;
  phone: string;
  practiceId: string | null;
  practiceName: string;
  stage: AppInviteStage;
  inviteCount: number;
  lastInvitedAt: string | null;
  lastChannel: 'whatsapp' | 'email' | '';
  lastSource: 'clinic_bulk' | 'admin_reminder' | '';
  lastStatus: string;
  lastError: string;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failedAt: string | null;
  linkOpenedAt: string | null;
  appOpenedAt: string | null;
  activatedAt: string | null;
}

import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NzNotificationService } from 'ng-zorro-antd/notification';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  map,
  Observable,
  of,
  shareReplay,
  startWith,
  Subscription,
  switchMap,
  tap,
} from 'rxjs';
import {
  ERROR_NOTIFICATION_BOX_POSITION,
  SUCCESS_NOTIFICATION_BOX_POSITION,
} from '../../../../const';
import { AuthService } from '../../services/auth.service';
import { FirestoreService } from '../../services/firestore.service';
import {
  formatAccountStatusLabel,
  formatWarriorCredentialsStatus,
  formatUserRoleLabel,
  formatUserTimestamp,
  caregiverMarketListingLabel,
  formatCaregiverTierLabel,
  isCaregiverUser,
  isPatientUser,
  getUserDisplayName,
  getUserEmail,
  getUserPhone,
  hasUserContactEmail,
  hasUserPhone,
  getUserRole,
  PlatformUser,
  UserRoleFilter,
} from '../../utils/user-record.utils';

const roleFilters: { label: string; value: UserRoleFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Patients', value: 'patient' },
  { label: 'Doctors', value: 'doctor' },
  { label: 'Clinic admins', value: 'clinic_admin' },
  { label: 'Marketplace partners', value: 'marketplace_partner' },
  { label: 'Caregivers', value: 'caregiver' },
  { label: 'Admins', value: 'admin' },
];

type AdminUserStats = {
  totalUsers: number;
  directoryUsers: number;
  patients: number;
  doctors: number;
  clinicAdmins: number;
  marketplacePartners: number;
  caregivers: number;
  admins: number;
};

@Component({
  selector: 'app-users',
  standalone: false,
  templateUrl: './users.component.html',
  styleUrl: './users.component.css',
})
export class UsersComponent implements OnInit, OnDestroy {
  roleFilters = roleFilters;
  isLoadingSkeleton = true;
  /** Last directory request failed; search, filters and paging keep working. */
  directoryError: string | null = null;
  pageIndex = 1;
  pageSize = 25;
  selectedUser: PlatformUser | null = null;
  detailModalVisible = false;
  isUpdating = false;
  isEditingContact = false;
  canEditContact = false;
  canImportPatients = false;
  canManageCaregiverListings = false;
  importModalVisible = false;
  contactDisplayName = '';
  contactEmail = '';
  contactPhone = '';
  roleFilter = new FormControl<UserRoleFilter>('all');
  searchQuery = new FormControl('');
  filteredUsers$!: Observable<PlatformUser[]>;
  directoryTotal$!: Observable<number>;
  totalCount$!: Observable<number>;
  patientCount$!: Observable<number>;
  doctorCount$!: Observable<number>;
  clinicAdminCount$!: Observable<number>;
  marketplacePartnerCount$!: Observable<number>;
  caregiverCount$!: Observable<number>;
  adminCount$!: Observable<number>;
  private pageIndex$ = new BehaviorSubject(1);
  private pageSize$ = new BehaviorSubject(25);
  private stats$!: Observable<AdminUserStats>;
  private sub = new Subscription();

  constructor(
    private fireStoreService: FirestoreService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private notification: NzNotificationService
  ) {}

  ngOnInit(): void {
    this.canEditContact = this.authService.hasPermission('editUserContact');
    this.canImportPatients = this.authService.hasPermission('manageUsers');
    this.canManageCaregiverListings = this.authService.hasPermission('manageCatalog');
    this.sub.add(
      this.route.queryParamMap.subscribe((params) => {
        const q = params.get('q');
        if (q) this.searchQuery.setValue(q);
        const role = params.get('role') as UserRoleFilter | null;
        if (role && this.roleFilters.some((filter) => filter.value === role)) {
          this.roleFilter.setValue(role);
        }
        if (params.get('import') === '1' && this.canImportPatients) {
          this.importModalVisible = true;
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { import: null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
        }
      })
    );

    this.stats$ = this.fireStoreService.getAdminStats().pipe(
      map(
        (stats): AdminUserStats => ({
          totalUsers: stats.totalUsers ?? 0,
          directoryUsers: stats.directoryUsers ?? stats.totalUsers ?? 0,
          patients: stats.patients ?? 0,
          doctors: stats.doctors ?? 0,
          clinicAdmins: stats.clinicAdmins ?? 0,
          marketplacePartners: stats.marketplacePartners ?? 0,
          caregivers: stats.caregivers ?? 0,
          admins: stats.admins ?? 0,
        })
      ),
      shareReplay(1)
    );

    this.totalCount$ = this.stats$.pipe(map((s) => s.directoryUsers));
    this.patientCount$ = this.stats$.pipe(map((s) => s.patients));
    this.doctorCount$ = this.stats$.pipe(map((s) => s.doctors));
    this.clinicAdminCount$ = this.stats$.pipe(map((s) => s.clinicAdmins));
    this.marketplacePartnerCount$ = this.stats$.pipe(map((s) => s.marketplacePartners));
    this.caregiverCount$ = this.stats$.pipe(map((s) => s.caregivers));
    this.adminCount$ = this.stats$.pipe(map((s) => s.admins));

    const roleForApi$ = this.roleFilter.valueChanges.pipe(
      startWith(this.roleFilter.value),
      map((role) => (role && role !== 'all' ? role : undefined)),
      distinctUntilChanged()
    );

    const search$ = this.searchQuery.valueChanges.pipe(
      debounceTime(250),
      startWith(this.searchQuery.value),
      map((q) => (q || '').trim()),
      distinctUntilChanged()
    );

    this.sub.add(
      combineLatest([roleForApi$, search$]).subscribe(() => {
        this.pageIndex = 1;
        this.pageIndex$.next(1);
      })
    );

    const directoryPage$ = combineLatest([
      roleForApi$,
      search$,
      this.pageIndex$,
      this.pageSize$,
    ]).pipe(
      tap(() => {
        this.isLoadingSkeleton = true;
      }),
      switchMap(([role, q, page, pageSize]) =>
        this.fireStoreService
          .getUsersPage({
            role,
            q: q || undefined,
            limit: pageSize,
            offset: (page - 1) * pageSize,
          })
          .pipe(
            map((result) => ({ ...result, error: null as string | null })),
            // Catch inside the switchMap so one failed request does not end the stream.
            catchError((err: unknown) =>
              of({
                users: [] as PlatformUser[],
                total: 0,
                error:
                  err instanceof Error && err.message ? err.message : 'Could not load users.',
              })
            )
          )
      ),
      tap((page) => {
        this.isLoadingSkeleton = false;
        this.directoryError = page.error;
        if (!page.error && this.selectedUser) {
          this.selectedUser =
            page.users.find((u) => u.id === this.selectedUser?.id) ?? this.selectedUser;
        }
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );

    // Eager subscribe: template async pipes sit behind the skeleton gate and would
    // otherwise never start this request (deadlock → infinite skeleton).
    this.sub.add(directoryPage$.subscribe());

    this.filteredUsers$ = directoryPage$.pipe(
      map((page) => page.users as PlatformUser[]),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    this.directoryTotal$ = directoryPage$.pipe(map((page) => page.total));
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  pageItems(users: PlatformUser[] | null): PlatformUser[] {
    return users ?? [];
  }

  retryDirectory(): void {
    this.pageIndex$.next(this.pageIndex);
  }

  onPageIndexChange(page: number): void {
    this.pageIndex = page;
    this.pageIndex$.next(page);
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.pageIndex = 1;
    this.pageIndex$.next(1);
    this.pageSize$.next(size);
  }

  countFor(role: UserRoleFilter): Observable<number> {
    switch (role) {
      case 'patient':
        return this.patientCount$;
      case 'doctor':
        return this.doctorCount$;
      case 'clinic_admin':
        return this.clinicAdminCount$;
      case 'marketplace_partner':
        return this.marketplacePartnerCount$;
      case 'caregiver':
        return this.caregiverCount$;
      case 'admin':
        return this.adminCount$;
      default:
        return this.totalCount$;
    }
  }

  displayName(user: PlatformUser): string {
    return getUserDisplayName(user);
  }

  email(user: PlatformUser): string {
    return getUserEmail(user);
  }

  phone(user: PlatformUser): string {
    return getUserPhone(user);
  }

  hasContactEmail(user: PlatformUser): boolean {
    return hasUserContactEmail(user);
  }

  hasPhone(user: PlatformUser): boolean {
    return hasUserPhone(user);
  }

  role(user: PlatformUser): string {
    const base = formatUserRoleLabel(getUserRole(user));
    if (getUserRole(user) === 'caregiver' && String(user.caregiverTier ?? '').toLowerCase() === 'professional') {
      return 'Caregiver (pro)';
    }
    return base;
  }

  roleClass(user: PlatformUser): string {
    const r = getUserRole(user);
    if (r === 'doctor') return 'ops-badge--blue';
    if (r === 'patient') return 'ops-badge--green';
    if (r === 'caregiver') return 'ops-badge--pending';
    if (r === 'clinic_admin') return 'ops-badge--hold';
    if (r === 'marketplace_partner') return 'ops-badge--blue';
    if (r === 'admin') return 'ops-badge--slate';
    return 'ops-badge--slate';
  }

  created(user: PlatformUser): string {
    return formatUserTimestamp(user.createdAt);
  }

  accountStatus(user: PlatformUser): string {
    return formatAccountStatusLabel(user.accountStatus || user.verificationStatus);
  }

  warriorCredentials(user: PlatformUser): string {
    return formatWarriorCredentialsStatus(user);
  }

  isPatient(user: PlatformUser): boolean {
    return isPatientUser(user);
  }

  detailModalTitle(user: PlatformUser): string {
    if (isPatientUser(user)) return 'Patient account';
    if (getUserRole(user) === 'doctor') return 'Doctor account';
    if (getUserRole(user) === 'clinic_admin') return 'Clinic admin account';
    return 'Account details';
  }

  managedClinic(user: PlatformUser): string {
    const name = typeof user.managedClinicName === 'string' ? user.managedClinicName.trim() : '';
    return name || '—';
  }

  isDoctor(user: PlatformUser): boolean {
    return getUserRole(user) === 'doctor';
  }

  isClinicAdmin(user: PlatformUser): boolean {
    return getUserRole(user) === 'clinic_admin';
  }

  isMarketplacePartner(user: PlatformUser): boolean {
    return getUserRole(user) === 'marketplace_partner';
  }

  isCaregiver(user: PlatformUser): boolean {
    return isCaregiverUser(user);
  }

  caregiverTier(user: PlatformUser): string {
    return formatCaregiverTierLabel(user);
  }

  caregiverListing(user: PlatformUser): string {
    return caregiverMarketListingLabel(user);
  }

  canQueueProfessionalListing(user: PlatformUser): boolean {
    if (!this.canManageCaregiverListings || !this.isCaregiver(user)) return false;
    const status = String(user.marketplaceApplicationStatus ?? user.marketListing?.status ?? '').toLowerCase();
    return status !== 'pending' && status !== 'approved';
  }

  canReviewCaregiverListing(user: PlatformUser): boolean {
    if (!this.isCaregiver(user)) return false;
    return String(user.marketplaceApplicationStatus ?? user.marketListing?.status ?? '').toLowerCase() === 'pending';
  }

  canHoldOrSuspend(user: PlatformUser): boolean {
    return this.isDoctor(user) || this.isClinicAdmin(user) || this.isMarketplacePartner(user);
  }

  isHeld(user: PlatformUser): boolean {
    const status = String(user.accountStatus || user.verificationStatus || '').toLowerCase();
    return status === 'on_hold';
  }

  isSuspended(user: PlatformUser): boolean {
    return String(user.accountStatus || user.verificationStatus || '').toLowerCase() === 'suspended';
  }

  initials(user: PlatformUser): string {
    const name = getUserDisplayName(user);
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }

  selectUser(user: PlatformUser): void {
    this.selectedUser = user;
    this.isEditingContact = false;
    this.syncContactForm(user);
    this.detailModalVisible = true;
    if (this.isCaregiver(user)) {
      void this.refreshSelectedCaregiverDetail(user.id);
    }
  }

  private async refreshSelectedCaregiverDetail(userId: string): Promise<void> {
    try {
      const detail = await this.fireStoreService.getAdminUserDetail(userId);
      if (this.selectedUser?.id === userId) {
        this.selectedUser = { ...this.selectedUser, ...detail } as PlatformUser;
      }
    } catch {
      // List row data is enough for read-only; actions may stay disabled until retry.
    }
  }

  clearSelection(): void {
    this.detailModalVisible = false;
    this.selectedUser = null;
    this.isEditingContact = false;
  }

  onDetailModalVisibleChange(visible: boolean): void {
    this.detailModalVisible = visible;
    if (!visible) {
      this.selectedUser = null;
      this.isEditingContact = false;
    }
  }

  startContactEdit(): void {
    if (!this.selectedUser || !this.canEditContact) return;
    this.syncContactForm(this.selectedUser);
    this.isEditingContact = true;
  }

  cancelContactEdit(): void {
    this.isEditingContact = false;
    if (this.selectedUser) this.syncContactForm(this.selectedUser);
  }

  private syncContactForm(user: PlatformUser): void {
    this.contactDisplayName = getUserDisplayName(user);
    this.contactEmail = getUserEmail(user);
    this.contactPhone = getUserPhone(user);
  }

  async saveContactDetails(): Promise<void> {
    if (!this.selectedUser || !this.canEditContact || this.isUpdating) return;
    this.isUpdating = true;
    try {
      await this.fireStoreService.updateUserContact(this.selectedUser.id, {
        displayName: this.contactDisplayName.trim(),
        email: this.contactEmail.trim(),
        phoneNumber: this.contactPhone.trim(),
      });
      this.selectedUser = {
        ...this.selectedUser,
        displayName: this.contactDisplayName.trim(),
        email: this.contactEmail.trim(),
        phoneNumber: this.contactPhone.trim(),
      };
      this.isEditingContact = false;
      this.notification.create(
        'success',
        'Contact updated',
        'User contact details were saved.',
        SUCCESS_NOTIFICATION_BOX_POSITION,
      );
    } catch (error) {
      this.notification.create(
        'error',
        'Save failed',
        error instanceof Error ? error.message : 'Could not update contact details.',
        ERROR_NOTIFICATION_BOX_POSITION,
      );
    } finally {
      this.isUpdating = false;
    }
  }

  openMarketplaceCaregiverReview(): void {
    void this.router.navigate(['/marketplace-partners'], {
      queryParams: { tab: 'applications' },
    });
  }

  async queueProfessionalCaregiver(): Promise<void> {
    if (!this.selectedUser || this.isUpdating || !this.canQueueProfessionalListing(this.selectedUser)) return;
    const confirmed = window.confirm(
      `${this.displayName(this.selectedUser)} will be marked as a professional carer and queued for Marketplace review (same flow as caregivers who opt in from their profile). Continue?`,
    );
    if (!confirmed) return;
    this.isUpdating = true;
    try {
      const updated = await this.fireStoreService.queueProfessionalCaregiverListing(this.selectedUser.id);
      this.selectedUser = { ...this.selectedUser, ...updated } as PlatformUser;
      this.notification.create(
        'success',
        'Queued for review',
        'Open Marketplace partners → Applications (or Caregivers) to approve the listing.',
        SUCCESS_NOTIFICATION_BOX_POSITION,
      );
    } catch (error) {
      this.notification.create(
        'error',
        'Action failed',
        error instanceof Error ? error.message : 'Could not queue this caregiver.',
        ERROR_NOTIFICATION_BOX_POSITION,
      );
    } finally {
      this.isUpdating = false;
    }
  }

  async markAsClinicAdmin(): Promise<void> {
    if (!this.selectedUser || this.isUpdating) return;
    const confirmed = window.confirm(
      `${this.displayName(this.selectedUser)} will be treated as a clinic administrator, not a practicing doctor. Continue?`
    );
    if (!confirmed) return;
    this.isUpdating = true;
    try {
      await this.fireStoreService.markAsClinicAdmin(this.selectedUser.id);
      this.notification.create(
        'success',
        'Updated',
        'This account is now a clinic admin.',
        SUCCESS_NOTIFICATION_BOX_POSITION
      );
    } catch (error) {
      this.notification.create(
        'error',
        'Action failed',
        error instanceof Error ? error.message : 'Could not reclassify this account.',
        ERROR_NOTIFICATION_BOX_POSITION
      );
    } finally {
      this.isUpdating = false;
    }
  }

  openPatientImport(): void {
    if (!this.canImportPatients) return;
    this.importModalVisible = true;
  }

  closePatientImport(): void {
    this.importModalVisible = false;
  }

  onImportModalVisibleChange(visible: boolean): void {
    this.importModalVisible = visible;
  }

  async setAccountStatus(status: 'on_hold' | 'suspended' | 'active'): Promise<void> {
    if (!this.selectedUser || this.isUpdating) return;
    let reason: string | undefined;
    if (status !== 'active') {
      const prompted = window.prompt(
        status === 'on_hold'
          ? 'Reason for holding this account for further review (required):'
          : 'Reason for suspending this account (required):'
      );
      if (prompted === null) return;
      reason = prompted.trim();
      if (!reason) {
        this.notification.create(
          'error',
          'Reason required',
          'Please provide a reason before continuing.',
          ERROR_NOTIFICATION_BOX_POSITION
        );
        return;
      }
    }
    this.isUpdating = true;
    try {
      await this.fireStoreService.updateUserAccountStatus(this.selectedUser.id, status, reason);
      this.notification.create(
        'success',
        'Updated',
        status === 'active'
          ? 'Account reinstated.'
          : status === 'on_hold'
            ? 'Account held for further review.'
            : 'Account suspended.',
        SUCCESS_NOTIFICATION_BOX_POSITION
      );
    } catch (error) {
      this.notification.create(
        'error',
        'Action failed',
        error instanceof Error ? error.message : 'Could not update account status.',
        ERROR_NOTIFICATION_BOX_POSITION
      );
    } finally {
      this.isUpdating = false;
    }
  }
}

import { Component, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import {
  combineLatest,
  map,
  Observable,
  of,
  shareReplay,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { FirestoreService } from '../../services/firestore.service';
import {
  formatConsultTypesSummary,
  formatMedicalAidSummary,
  formatMemberRole,
  formatMemberStatus,
  formatPracticeLocations,
  formatPracticeOrgLabel,
  formatPublicListingSummary,
  formatRoomsSummary,
  getPracticeName,
  getPracticeOrgType,
  isClinicAdminMember,
  isClinicianMember,
  memberContactLine,
  normalizeBillingProfile,
  otherStaffMembers,
  practiceMatchesSearch,
  PracticeMemberRecord,
  PracticeRecord,
} from '../../utils/practice-record.utils';
import { formatUserTimestamp, PlatformUser } from '../../utils/user-record.utils';
import { paginateItems } from '../../utils/pagination.utils';

@Component({
  selector: 'app-establishments',
  standalone: false,
  templateUrl: './establishments.component.html',
  styleUrl: './establishments.component.css',
})
export class EstablishmentsComponent implements OnInit {
  isLoadingSkeleton = true;
  selectedPractice: PracticeRecord | null = null;
  detailModalVisible = false;
  detailLoading = false;
  searchQuery = new FormControl('');
  pageIndex = 1;
  pageSize = 25;
  clinicList$!: Observable<PracticeRecord[]>;
  filteredClinics$!: Observable<PracticeRecord[]>;
  members$!: Observable<PracticeMemberRecord[]>;
  clinicCount$!: Observable<number>;

  constructor(private firestoreService: FirestoreService) {}

  ngOnInit(): void {
    this.clinicList$ = combineLatest([
      this.firestoreService.getUsers({ role: 'doctor', limit: 100 }),
      this.firestoreService.getDoctors(undefined, { limit: 100 }),
    ]).pipe(
      switchMap(([users, doctors]) =>
        this.firestoreService.getPracticesForAdmin(
          users as PlatformUser[],
          doctors as Array<Record<string, unknown> & { id: string }>
        )
      ),
      map((practices) => practices.filter((p) => getPracticeOrgType(p) === 'clinic')),
      tap({
        next: () => (this.isLoadingSkeleton = false),
        error: () => (this.isLoadingSkeleton = false),
      }),
      shareReplay(1)
    );

    this.filteredClinics$ = combineLatest([
      this.clinicList$,
      this.searchQuery.valueChanges.pipe(startWith(this.searchQuery.value)),
    ]).pipe(
      map(([practices, query]) =>
        practices.filter((practice) => practiceMatchesSearch(practice, query || ''))
      )
    );

    this.clinicCount$ = this.clinicList$.pipe(map((items) => items.length));

    this.members$ = of([]);

    this.searchQuery.valueChanges.pipe(startWith(this.searchQuery.value)).subscribe(() => {
      this.pageIndex = 1;
    });
  }

  pageItems(practices: PracticeRecord[] | null): PracticeRecord[] {
    return paginateItems(practices ?? [], this.pageIndex, this.pageSize);
  }

  onPageIndexChange(page: number): void {
    this.pageIndex = page;
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.pageIndex = 1;
  }

  name(practice: PracticeRecord): string {
    return getPracticeName(practice);
  }

  locations(practice: PracticeRecord): string {
    return formatPracticeLocations(practice);
  }

  created(practice: PracticeRecord): string {
    return formatUserTimestamp(practice.createdAt);
  }

  updated(practice: PracticeRecord): string {
    return formatUserTimestamp(practice.updatedAt);
  }

  orgLabel(practice: PracticeRecord): string {
    return formatPracticeOrgLabel(practice);
  }

  clinicCode(practice: PracticeRecord): string {
    return String(practice.clinicCode ?? '').trim() || 'Not provided';
  }

  medicalAid(practice: PracticeRecord): string {
    return formatMedicalAidSummary(practice);
  }

  consultTypes(practice: PracticeRecord): string {
    return formatConsultTypesSummary(practice);
  }

  rooms(practice: PracticeRecord): string {
    return formatRoomsSummary(practice);
  }

  publicListing(practice: PracticeRecord) {
    return formatPublicListingSummary(practice);
  }

  billing(practice: PracticeRecord) {
    return normalizeBillingProfile(practice.billingProfile);
  }

  practiceLocations(practice: PracticeRecord) {
    return Array.isArray(practice.locations) ? practice.locations : [];
  }

  memberStatus(member: PracticeMemberRecord): string {
    return formatMemberStatus(member);
  }

  memberContact(member: PracticeMemberRecord): string {
    return memberContactLine(member);
  }

  staffMembers(members: PracticeMemberRecord[] | null): PracticeMemberRecord[] {
    return otherStaffMembers(members);
  }

  memberRole(member: PracticeMemberRecord): string {
    return formatMemberRole(member.role);
  }

  memberKind(member: PracticeMemberRecord): string {
    if (isClinicAdminMember(member)) return 'Clinic admin';
    if (member.isClinician === true || member.role === 'doctor') return 'Doctor';
    return formatMemberRole(member.role);
  }

  clinicAdmins(members: PracticeMemberRecord[] | null): PracticeMemberRecord[] {
    return (members ?? []).filter((m) => isClinicAdminMember(m));
  }

  doctors(members: PracticeMemberRecord[] | null): PracticeMemberRecord[] {
    return (members ?? []).filter((m) => isClinicianMember(m));
  }

  selectPractice(practice: PracticeRecord): void {
    this.selectedPractice = practice;
    this.detailLoading = true;
    this.members$ = this.firestoreService.getPracticeMembers(practice.id);
    this.detailModalVisible = true;
    this.firestoreService.getPracticeById(practice.id).subscribe({
      next: (full) => {
        if (full && this.selectedPractice?.id === full.id) {
          this.selectedPractice = full;
        }
        this.detailLoading = false;
      },
      error: () => {
        this.detailLoading = false;
      },
    });
  }

  clearSelection(): void {
    this.detailModalVisible = false;
    this.selectedPractice = null;
    this.detailLoading = false;
    this.members$ = of([]);
  }

  onDetailModalVisibleChange(visible: boolean): void {
    this.detailModalVisible = visible;
    if (!visible) {
      this.selectedPractice = null;
      this.detailLoading = false;
      this.members$ = of([]);
    }
  }
}

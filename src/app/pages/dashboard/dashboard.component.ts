import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, combineLatest, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { COMMUNITIES } from '../../../../const';
import { AuthService } from '../../services/auth.service';
import { FirestoreService } from '../../services/firestore.service';
import { PostService } from '../../services/post.service';
import { DjangoApiService } from '../../services/django-api.service';
import {
  DoctorRecord,
  formatTimestamp,
  getDoctorDisplayName,
  isDoctorVerificationCandidate,
  normalizeVerificationStatus,
} from '../../utils/doctor-record.utils';
import {
  PlatformUser,
  formatUserTimestamp,
  getUserDisplayName,
  getUserRole,
} from '../../utils/user-record.utils';
import { paginateItems } from '../../utils/pagination.utils';

type AttentionItem = {
  id: string;
  title: string;
  detail: string;
  tone: 'amber' | 'green' | 'blue' | 'red';
  route: string[];
  queryParams?: Record<string, string>;
};

type MetricCard = {
  id: string;
  label: string;
  value: string | number;
  hint: string;
  icon: string;
  tone?: 'green' | 'amber' | 'slate';
  route?: string;
  queryParams?: Record<string, string>;
  disabled?: boolean;
};

type QuickAction = {
  id: string;
  label: string;
  description: string;
  icon: string;
  route: string;
  queryParams?: Record<string, string>;
  primary?: boolean;
};

type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  when: string;
  whenMs: number;
  tone: 'amber' | 'green' | 'blue' | 'slate';
};

type AdminStats = {
  totalUsers: number;
  patients: number;
  doctors: number;
  clinicAdmins: number;
  marketplacePartners?: number;
  caregivers: number;
  admins: number;
  pendingActivations: number;
  pendingDoctors: number;
  verifiedDoctors: number;
  pendingMarketplacePartners: number;
  pendingSponsorPartners?: number;
  sponsorOrganizations?: number;
};

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit, OnDestroy {
  isLoading = true;
  /** Set when the platform totals request failed; metrics are hidden instead of showing zeros. */
  statsError: string | null = null;
  greetingName = 'Admin';
  greetingLine = 'Good day';

  totalPatients = 0;
  verifiedDoctors = 0;
  pendingDoctors = 0;
  communityPosts = 0;
  pendingActivations = 0;
  pendingMarketplacePartners = 0;
  pendingSponsorPartners = 0;
  sponsorOrganizations = 0;
  marketplacePartners = 0;
  communities = COMMUNITIES.length;
  /** Pending Patient reports in the moderation queue (null until loaded, or not permitted). */
  pendingReports: number | null = null;

  attentionItems: AttentionItem[] = [];
  activityItems: ActivityItem[] = [];
  activityPageIndex = 1;
  activityPageSize = 5;
  metricCards: MetricCard[] = [];

  get featuredMetric(): MetricCard | null {
    return this.metricCards.find((m) => m.id === 'patients') ?? null;
  }

  get mosaicMetrics(): MetricCard[] {
    const featuredId = this.featuredMetric?.id;
    return this.metricCards.filter((m) => m.id !== featuredId);
  }

  formatMetricValue(value: string | number): string {
    if (typeof value === 'number') return value.toLocaleString('en-ZA');
    return value;
  }

  quickActions: QuickAction[] = [
    {
      id: 'create-content',
      label: 'Create content',
      description: 'Publish community articles and updates',
      icon: 'file-pen',
      route: '/content/new',
      primary: true,
    },
    {
      id: 'review-doctors',
      label: 'Review doctors',
      description: 'Verify credentials and approve access',
      icon: 'stethoscope',
      route: '/doctor-verification',
      queryParams: { status: 'pending' },
    },
    {
      id: 'manage-users',
      label: 'Manage users',
      description: 'Browse patients and platform accounts',
      icon: 'users',
      route: '/users',
    },
    {
      id: 'pending-activations',
      label: 'Pending activations',
      description: 'Roster patients who have not activated yet',
      icon: 'clipboard-list',
      route: '/pending-activations',
    },
  ];

  todayLabel = '';

  private sub = new Subscription();

  constructor(
    private firestoreService: FirestoreService,
    private postService: PostService,
    private authService: AuthService,
    private router: Router,
    private djangoApi: DjangoApiService,
  ) {}

  ngOnInit(): void {
    this.setGreeting();
    this.todayLabel = new Intl.DateTimeFormat('en-ZA', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Africa/Johannesburg',
    }).format(new Date());
    this.sub.add(
      this.authService.adminUser$.subscribe((admin) => {
        this.greetingName = admin?.displayName?.split(' ')[0] || 'Admin';
      })
    );

    this.loadStats();
    void this.loadPendingReports();

    // Secondary: activity feed + community post count (does not block KPI paint).
    this.sub.add(
      combineLatest([
        this.firestoreService.getDoctors(undefined, { limit: 40 }),
        this.firestoreService.getUsers({ limit: 15 }),
        this.postService.fetchAdminPost().pipe(catchError(() => of({ data: [] }))),
      ]).subscribe({
        next: ([doctors, users, postsRes]) => {
          this.applyActivity(
            doctors as DoctorRecord[],
            users as PlatformUser[],
            postsRes.data || [],
          );
        },
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  open(item: AttentionItem): void {
    void this.router.navigate(item.route, { queryParams: item.queryParams });
  }

  loadStats(): void {
    this.isLoading = true;
    this.statsError = null;
    this.sub.add(
      this.firestoreService.getAdminStats().subscribe({
        next: (stats) => {
          this.applyStats(stats as AdminStats);
          this.isLoading = false;
        },
        error: (err: unknown) => {
          // Never show zeros as if they were real platform counts.
          this.statsError =
            err instanceof Error && err.message ? err.message : 'Could not load platform totals.';
          this.isLoading = false;
        },
      })
    );
  }

  /** Count what Patients reported (posts, comments, people) from the moderation queue. */
  async loadPendingReports(): Promise<void> {
    if (!this.authService.hasPermission('manageContent')) return;
    try {
      const reports = await this.djangoApi.listCommunityReports('pending');
      this.pendingReports = reports.length;
    } catch {
      this.pendingReports = null;
    }
    this.mergeReportAttention();
  }

  private mergeReportAttention(): void {
    const others = this.attentionItems.filter((i) => i.id !== 'community-reports');
    if (!this.pendingReports) {
      this.attentionItems = others;
      return;
    }
    const count = this.pendingReports;
    this.attentionItems = [
      {
        id: 'community-reports',
        title: `${count}${count >= 200 ? '+' : ''} community report${count === 1 ? '' : 's'} awaiting review`,
        detail: 'Patients reported posts, comments, or people. Review and remove or dismiss.',
        tone: 'red',
        route: ['/content/reports'],
      },
      ...others,
    ];
  }

  go(path: string, queryParams?: Record<string, string>): void {
    void this.router.navigate([path], { queryParams });
  }

  openMetric(metric: MetricCard): void {
    if (metric.disabled || !metric.route) return;
    this.go(metric.route, metric.queryParams);
  }

  get pagedActivityItems(): ActivityItem[] {
    return paginateItems(this.activityItems, this.activityPageIndex, this.activityPageSize);
  }

  onActivityPageIndexChange(page: number): void {
    this.activityPageIndex = page;
  }

  onActivityPageSizeChange(size: number): void {
    this.activityPageSize = size;
    this.activityPageIndex = 1;
  }

  private setGreeting(): void {
    const hour = new Date().getHours();
    if (hour < 12) this.greetingLine = 'Good morning';
    else if (hour < 18) this.greetingLine = 'Good afternoon';
    else this.greetingLine = 'Good evening';
  }

  private applyStats(stats: AdminStats): void {
    this.pendingDoctors = stats.pendingDoctors ?? 0;
    this.verifiedDoctors = stats.verifiedDoctors ?? 0;
    this.totalPatients = stats.patients ?? 0;
    this.pendingActivations = stats.pendingActivations ?? 0;
    this.pendingMarketplacePartners = stats.pendingMarketplacePartners ?? 0;
    this.pendingSponsorPartners = stats.pendingSponsorPartners ?? 0;
    this.sponsorOrganizations = stats.sponsorOrganizations ?? 0;
    this.marketplacePartners = stats.marketplacePartners ?? 0;

    this.attentionItems = [];
    if (this.pendingActivations > 0) {
      this.attentionItems.push({
        id: 'pending-activations',
        title: `${this.pendingActivations.toLocaleString()} patient${this.pendingActivations === 1 ? '' : 's'} pending activation`,
        detail: 'Imported roster patients who have not activated their Anixi account yet.',
        tone: 'amber',
        route: ['/pending-activations'],
      });
    }
    if (this.pendingMarketplacePartners > 0) {
      this.attentionItems.push({
        id: 'pending-marketplace',
        title: `${this.pendingMarketplacePartners} marketplace partner${this.pendingMarketplacePartners === 1 ? '' : 's'} awaiting approval`,
        detail: 'Review wellness and pharmacy applications before they appear on the patient Market.',
        tone: 'amber',
        route: ['/marketplace-partners'],
        queryParams: { tab: 'applications' },
      });
    }
    if (this.pendingSponsorPartners > 0) {
      this.attentionItems.push({
        id: 'pending-sponsors',
        title: `${this.pendingSponsorPartners} corporate or insurance partner${this.pendingSponsorPartners === 1 ? '' : 's'} awaiting approval`,
        detail: 'Review applications from the partner portal before organisations and programmes go live.',
        tone: 'amber',
        route: ['/corporates-insurances'],
        queryParams: { tab: 'applications' },
      });
    }
    if (this.pendingDoctors > 0) {
      this.attentionItems.push({
        id: 'pending-doctors',
        title: `${this.pendingDoctors} doctor${this.pendingDoctors === 1 ? '' : 's'} awaiting verification`,
        detail: 'Review credentials before approving practice access on Anixi.',
        tone: 'amber',
        route: ['/doctor-verification'],
        queryParams: { status: 'pending' },
      });
    }
    this.mergeReportAttention();
    this.rebuildMetricCards();
  }

  private applyActivity(doctors: DoctorRecord[], users: PlatformUser[], posts: any[]): void {
    const clinicalDoctors = doctors.filter((d) => isDoctorVerificationCandidate(d));
    const pending = clinicalDoctors.filter(
      (d) => normalizeVerificationStatus(d.verificationStatus as string) === 'pending'
    );
    const suspended = clinicalDoctors.filter(
      (d) => normalizeVerificationStatus(d.verificationStatus as string) === 'suspended'
    );
    const published = posts.filter((p) => (p?.status ?? 'Published') === 'Published');
    this.communityPosts = published.length;

    const extras: AttentionItem[] = [];
    if (suspended.length) {
      extras.push({
        id: 'suspended-doctors',
        title: `${suspended.length} suspended doctor account${suspended.length === 1 ? '' : 's'}`,
        detail: 'Confirm whether access should remain restricted.',
        tone: 'blue',
        route: ['/doctor-verification'],
        queryParams: { status: 'suspended' },
      });
    }
    if (pending.length && !this.attentionItems.some((i) => i.id === 'pending-doctors')) {
      extras.unshift({
        id: 'pending-doctors',
        title: `${pending.length} doctor${pending.length === 1 ? '' : 's'} awaiting verification`,
        detail: 'Review credentials before approving practice access on Anixi.',
        tone: 'amber',
        route: ['/doctor-verification'],
        queryParams: { status: 'pending' },
      });
    }
    if (extras.length) {
      this.attentionItems = [
        ...this.attentionItems.filter((i) => !extras.some((e) => e.id === i.id)),
        ...extras,
      ];
    }

    const doctorActivity = [...clinicalDoctors]
      .sort(
        (a, b) =>
          this.toMillis(b.verifiedAt ?? b.createdAt) - this.toMillis(a.verifiedAt ?? a.createdAt)
      )
      .slice(0, 25)
      .map((doctor, index) => {
        const status = normalizeVerificationStatus(doctor.verificationStatus as string);
        const name = getDoctorDisplayName(doctor);
        const whenSource = doctor.verifiedAt ?? doctor.createdAt;
        const whenMs = this.toMillis(whenSource);
        if (status === 'approved') {
          return {
            id: `doc-${doctor.id || index}`,
            title: 'Doctor approved',
            detail: `${name} was approved for Anixi practice access.`,
            when: formatTimestamp(whenSource),
            whenMs,
            tone: 'green' as const,
          };
        }
        if (status === 'suspended') {
          return {
            id: `doc-${doctor.id || index}`,
            title: 'Doctor suspended',
            detail: `${name} access was restricted.`,
            when: formatTimestamp(whenSource),
            whenMs,
            tone: 'slate' as const,
          };
        }
        if (status === 'rejected') {
          return {
            id: `doc-${doctor.id || index}`,
            title: 'Application rejected',
            detail: `${name} was not approved.`,
            when: formatTimestamp(whenSource),
            whenMs,
            tone: 'slate' as const,
          };
        }
        return {
          id: `doc-${doctor.id || index}`,
          title: 'Doctor application submitted',
          detail: `${name} is awaiting credential review.`,
          when: formatTimestamp(doctor.createdAt),
          whenMs: this.toMillis(doctor.createdAt),
          tone: 'amber' as const,
        };
      });

    const userActivity = [...users]
      .sort((a, b) => this.toMillis(b.createdAt) - this.toMillis(a.createdAt))
      .slice(0, 15)
      .map((user, index) => ({
        id: `user-${user.id || index}`,
        title: 'User created',
        detail: `${getUserDisplayName(user)} joined as ${getUserRole(user)}.`,
        when: formatUserTimestamp(user.createdAt),
        whenMs: this.toMillis(user.createdAt),
        tone: 'blue' as const,
      }));

    const postActivity = [...posts]
      .sort((a, b) => this.toMillis(b.timeStamp) - this.toMillis(a.timeStamp))
      .slice(0, 15)
      .map((post, index) => ({
        id: `post-${post.id || index}`,
        title: 'Community article published',
        detail: `${post.title || 'Untitled article'} · ${post.groupName || 'Community'}`,
        when: formatTimestamp(post.timeStamp),
        whenMs: this.toMillis(post.timeStamp),
        tone: 'green' as const,
      }));

    this.activityItems = [...doctorActivity, ...postActivity, ...userActivity]
      .sort((a, b) => b.whenMs - a.whenMs)
      .slice(0, 50);
    this.activityPageIndex = 1;
    this.rebuildMetricCards();
  }

  private rebuildMetricCards(): void {
    this.metricCards = [
      {
        id: 'patients',
        label: 'Total patients',
        value: this.totalPatients,
        hint: 'Registered Patient accounts on Anixi',
        icon: 'users',
        route: '/users',
        queryParams: { role: 'patient' },
      },
      {
        id: 'verified-doctors',
        label: 'Verified doctors',
        value: this.verifiedDoctors,
        hint: 'Approved to practice',
        icon: 'shield-check',
        tone: 'green',
        route: '/doctor-verification',
        queryParams: { status: 'approved' },
      },
      {
        id: 'pending-doctors',
        label: 'Pending review',
        value: this.pendingDoctors,
        hint: 'Awaiting credential verification',
        icon: 'clock',
        tone: this.pendingDoctors > 0 ? 'amber' : undefined,
        route: '/doctor-verification',
        queryParams: { status: 'pending' },
      },
      {
        id: 'community-posts',
        label: 'Community posts',
        value: this.communityPosts,
        hint: `Across ${this.communities} communities`,
        icon: 'message-square',
        route: '/content',
      },
      {
        id: 'pending-activations',
        label: 'Pending activation',
        value: this.pendingActivations,
        hint: 'Patient accounts yet to activate',
        icon: 'clipboard-list',
        tone: this.pendingActivations > 0 ? 'amber' : undefined,
        route: '/pending-activations',
      },
      {
        id: 'marketplace-partners',
        label: 'Marketplace partners',
        value: this.marketplacePartners,
        hint:
          this.pendingMarketplacePartners > 0
            ? `${this.pendingMarketplacePartners} awaiting approval`
            : 'Pharmacy & wellness partners',
        icon: 'store',
        tone: this.pendingMarketplacePartners > 0 ? 'amber' : 'slate',
        route: '/marketplace-partners',
      },
      {
        id: 'corporates-insurances',
        label: 'Corporates & Insurances',
        value: this.sponsorOrganizations,
        hint:
          this.pendingSponsorPartners > 0
            ? `${this.pendingSponsorPartners} application${this.pendingSponsorPartners === 1 ? '' : 's'} awaiting approval`
            : 'Active insurance & employer partners',
        icon: 'handshake',
        tone: this.pendingSponsorPartners > 0 ? 'amber' : 'slate',
        route: '/corporates-insurances',
      },
    ];
  }

  private toMillis(value: unknown): number {
    if (!value) return 0;
    if (typeof value === 'object' && value !== null && 'toDate' in value) {
      const date = (value as { toDate: () => Date }).toDate?.();
      return date ? date.getTime() : 0;
    }
    if (value instanceof Date) return value.getTime();
    const parsed = new Date(value as string | number);
    return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
  }
}

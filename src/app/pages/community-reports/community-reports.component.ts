import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NzNotificationService } from 'ng-zorro-antd/notification';
import { ERROR_NOTIFICATION_BOX_POSITION, SUCCESS_NOTIFICATION_BOX_POSITION } from '../../../../const';
import { DjangoApiService } from '../../services/django-api.service';
import {
  CommunityReport,
  CommunityReportAction,
  CommunityReportPerson,
  CommunityReportStatusFilter,
} from '../../models/community-report';
import { paginateItems } from '../../utils/pagination.utils';

type StatusTab = { value: CommunityReportStatusFilter; label: string };

const STATUS_TABS: StatusTab[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'all', label: 'All' },
];

const REASON_LABELS: Record<string, string> = {
  spam: 'Spam',
  harassment: 'Harassment',
  misinformation: 'Misinformation',
  inappropriate: 'Inappropriate content',
  other: 'Other',
};

@Component({
  selector: 'app-community-reports',
  standalone: false,
  templateUrl: './community-reports.component.html',
  styleUrl: './community-reports.component.css',
})
export class CommunityReportsComponent implements OnInit {
  readonly tabs = STATUS_TABS;
  activeStatus: CommunityReportStatusFilter = 'pending';
  reports: CommunityReport[] = [];
  isLoading = true;
  loadError: string | null = null;
  pageIndex = 1;
  pageSize = 25;

  /** Report awaiting confirmation in the action modal. */
  pendingAction: { report: CommunityReport; action: CommunityReportAction } | null = null;
  actionNote = '';
  isSubmitting = false;

  private destroyRef = inject(DestroyRef);
  private requestSeq = 0;

  constructor(
    private djangoApi: DjangoApiService,
    private notif: NzNotificationService,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const status = params.get('status');
      const next = STATUS_TABS.some((t) => t.value === status)
        ? (status as CommunityReportStatusFilter)
        : 'pending';
      this.activeStatus = next;
      this.pageIndex = 1;
      void this.load();
    });
  }

  selectTab(status: CommunityReportStatusFilter): void {
    if (status === this.activeStatus) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status: status === 'pending' ? null : status },
      queryParamsHandling: 'merge',
    });
  }

  async load(): Promise<void> {
    const seq = ++this.requestSeq;
    this.isLoading = true;
    this.loadError = null;
    try {
      const rows = await this.djangoApi.listCommunityReports(this.activeStatus);
      if (seq !== this.requestSeq) return;
      this.reports = rows;
    } catch (error) {
      if (seq !== this.requestSeq) return;
      this.reports = [];
      this.loadError =
        error instanceof Error && error.message ? error.message : 'Could not load reports.';
    } finally {
      if (seq === this.requestSeq) this.isLoading = false;
    }
  }

  get pagedReports(): CommunityReport[] {
    return paginateItems(this.reports, this.pageIndex, this.pageSize);
  }

  onPageIndexChange(page: number): void {
    this.pageIndex = page;
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.pageIndex = 1;
  }

  targetLabel(report: CommunityReport): string {
    switch (report.targetType) {
      case 'post':
        return 'Post';
      case 'comment':
        return 'Comment';
      case 'user':
        return 'Person';
      default:
        return 'Content';
    }
  }

  reportedText(report: CommunityReport): string {
    if (report.targetType === 'comment') return report.comment?.text?.trim() || '';
    if (report.targetType === 'post') return report.post?.text?.trim() || '';
    return '';
  }

  /** Whether the reported content is still visible to Warriors. */
  contentState(report: CommunityReport): string | null {
    if (report.targetType === 'comment' && report.comment) {
      return report.comment.active ? 'Visible' : 'Hidden';
    }
    if (report.targetType === 'post' && report.post) {
      return report.post.published ? 'Published' : 'Not published';
    }
    return null;
  }

  thumbnailUrl(report: CommunityReport): string | null {
    if (report.targetType !== 'post') return null;
    return this.djangoApi.resolveMediaUrl(report.post?.mediaUrl);
  }

  reasonLabel(reason: string): string {
    const key = (reason || '').trim().toLowerCase();
    if (!key) return 'Not given';
    return REASON_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
  }

  personLabel(person: CommunityReportPerson | null): string {
    if (!person) return 'Not set';
    return person.name?.trim() || person.email || 'Unnamed account';
  }

  statusBadgeClass(report: CommunityReport): string {
    switch (report.status) {
      case 'pending':
        return 'ops-badge ops-badge--pending';
      case 'reviewed':
        return 'ops-badge ops-badge--green';
      default:
        return 'ops-badge ops-badge--slate';
    }
  }

  statusLabel(report: CommunityReport): string {
    switch (report.status) {
      case 'pending':
        return 'Pending';
      case 'reviewed':
        return 'Content removed';
      case 'dismissed':
        return 'Dismissed';
      default:
        return report.status;
    }
  }

  canRemove(report: CommunityReport): boolean {
    if (report.status !== 'pending') return false;
    if (report.targetType === 'post') return Boolean(report.post);
    if (report.targetType === 'comment') return Boolean(report.comment);
    return false;
  }

  canDismiss(report: CommunityReport): boolean {
    return report.status === 'pending';
  }

  openAction(report: CommunityReport, action: CommunityReportAction): void {
    this.pendingAction = { report, action };
    this.actionNote = '';
  }

  closeAction(): void {
    if (this.isSubmitting) return;
    this.pendingAction = null;
    this.actionNote = '';
  }

  get actionTitle(): string {
    if (!this.pendingAction) return '';
    const { report, action } = this.pendingAction;
    if (action === 'dismiss') return 'Dismiss this report?';
    return report.targetType === 'comment' ? 'Remove this comment?' : 'Remove this post?';
  }

  get actionDescription(): string {
    if (!this.pendingAction) return '';
    const { report, action } = this.pendingAction;
    if (action === 'dismiss') {
      return 'The content stays as it is. Every open report on the same target is closed as dismissed.';
    }
    return report.targetType === 'comment'
      ? 'The comment is hidden from Warriors. Every open report on this comment is closed as reviewed.'
      : 'The post is unpublished and marked as removed. Every open report on this post is closed as reviewed.';
  }

  async confirmAction(): Promise<void> {
    if (!this.pendingAction || this.isSubmitting) return;
    const { report, action } = this.pendingAction;
    this.isSubmitting = true;
    try {
      const result = await this.djangoApi.resolveCommunityReport(report.id, action, this.actionNote);
      const resolved = Number(result?.resolved ?? 1);
      const extra = resolved > 1 ? ` ${resolved} reports on the same target were closed.` : '';
      this.notif.create(
        'success',
        action === 'remove' ? 'Content removed' : 'Report dismissed',
        `${action === 'remove' ? 'The reported content was removed.' : 'The report was dismissed.'}${extra}`,
        SUCCESS_NOTIFICATION_BOX_POSITION,
      );
      this.isSubmitting = false;
      this.pendingAction = null;
      this.actionNote = '';
      await this.load();
    } catch (error) {
      this.isSubmitting = false;
      this.notif.create(
        'error',
        action === 'remove' ? 'Remove failed' : 'Dismiss failed',
        error instanceof Error && error.message ? error.message : 'Could not update the report.',
        ERROR_NOTIFICATION_BOX_POSITION,
      );
    }
  }

  emptyTitle(): string {
    switch (this.activeStatus) {
      case 'pending':
        return 'No reports waiting for review';
      case 'reviewed':
        return 'No content has been removed yet';
      case 'dismissed':
        return 'No dismissed reports';
      default:
        return 'No reports yet';
    }
  }
}

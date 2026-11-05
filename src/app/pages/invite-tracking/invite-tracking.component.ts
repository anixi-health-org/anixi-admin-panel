import { Component, OnDestroy, OnInit } from '@angular/core';
import { AppInviteRow, AppInviteStage, AppInviteSummary } from '../../models/admin-user';
import { DjangoApiService } from '../../services/django-api.service';

type StageFilter = AppInviteStage | 'not_activated' | '';

type FunnelStep = {
  key: keyof AppInviteSummary;
  label: string;
  hint: string;
  stage: StageFilter;
};

type TimelineStep = {
  label: string;
  at: string | null;
};

const STAGE_LABELS: Record<AppInviteStage, string> = {
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Not delivered',
  link_opened: 'Opened link',
  app_opened: 'Opened the app',
  activated: 'Activated',
};

const STAGE_TONE: Record<AppInviteStage, string> = {
  sent: 'slate',
  delivered: 'blue',
  read: 'blue',
  failed: 'red',
  link_opened: 'pending',
  app_opened: 'pending',
  activated: 'green',
};

@Component({
  selector: 'app-invite-tracking',
  standalone: false,
  templateUrl: './invite-tracking.component.html',
  styleUrl: './invite-tracking.component.css',
})
export class InviteTrackingComponent implements OnInit, OnDestroy {
  summary: AppInviteSummary | null = null;
  rows: AppInviteRow[] = [];
  total = 0;
  pageIndex = 1;
  pageSize = 25;
  days = 90;
  stage: StageFilter = '';
  channel = '';
  search = '';
  isLoading = true;
  error: string | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private requestId = 0;

  readonly funnel: FunnelStep[] = [
    { key: 'invited', label: 'Invited', hint: 'Patients sent an invite', stage: '' },
    { key: 'delivered', label: 'Received', hint: 'Delivered to their phone', stage: 'delivered' },
    { key: 'read', label: 'Read', hint: 'Opened the WhatsApp message', stage: 'read' },
    { key: 'appOpened', label: 'Downloaded', hint: 'Opened the Anixi app', stage: 'app_opened' },
    { key: 'activated', label: 'Activated', hint: 'Set up their account', stage: 'activated' },
    { key: 'failed', label: 'Not delivered', hint: 'WhatsApp could not deliver', stage: 'failed' },
  ];

  /**
   * Tile numbers count everyone who ever reached a step (cumulative), but the list
   * filter shows patients whose furthest step is that one. These labels say so.
   */
  readonly currentlyAtLabels: Record<string, string> = {
    activated: 'Activated',
    app_opened: 'Opened the app, not activated',
    link_opened: 'Opened link, no app yet',
    read: 'Read, no link tap yet',
    delivered: 'Received, not read yet',
    sent: 'Sent, no receipt yet',
    failed: 'Not delivered, no later step',
    not_activated: 'Not activated yet',
  };

  readonly stageOptions: { value: StageFilter; label: string }[] = [
    { value: '', label: 'Every step' },
    { value: 'not_activated', label: 'Not activated yet' },
    { value: 'activated', label: 'Activated' },
    { value: 'app_opened', label: 'Opened the app, not activated' },
    { value: 'link_opened', label: 'Opened link, no app yet' },
    { value: 'read', label: 'Read, no link tap yet' },
    { value: 'delivered', label: 'Delivered, not read' },
    { value: 'sent', label: 'Sent, no receipt yet' },
    { value: 'failed', label: 'Not delivered' },
  ];

  constructor(private djangoApi: DjangoApiService) {}

  ngOnInit(): void {
    void this.load();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  async load(): Promise<void> {
    const requestId = ++this.requestId;
    this.isLoading = true;
    this.error = null;
    try {
      const { data, metadata } = await this.djangoApi.listAppInvites({
        days: this.days,
        stage: this.stage,
        channel: this.channel,
        q: this.search.trim(),
        page: this.pageIndex,
        pageSize: this.pageSize,
      });
      if (requestId !== this.requestId) return;
      this.summary = data.summary;
      this.rows = data.results;
      this.total = Number(metadata?.['total'] ?? data.results.length);
    } catch (err) {
      if (requestId !== this.requestId) return;
      this.error = err instanceof Error ? err.message : 'Could not load invites.';
      this.rows = [];
      this.total = 0;
    } finally {
      if (requestId === this.requestId) this.isLoading = false;
    }
  }

  applyFilters(): void {
    this.pageIndex = 1;
    void this.load();
  }

  onSearchChange(value: string): void {
    this.search = value;
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.applyFilters(), 350);
  }

  focusStage(stage: StageFilter): void {
    this.stage = this.stage === stage ? '' : stage;
    this.applyFilters();
  }

  onPageIndexChange(page: number): void {
    this.pageIndex = page;
    void this.load();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.applyFilters();
  }

  share(value: number): string {
    const invited = this.summary?.invited ?? 0;
    if (!invited) return '';
    return `${Math.round((value / invited) * 100)}% of invited reached this`;
  }

  currentlyAtLabel(stage: StageFilter): string {
    return stage ? (this.currentlyAtLabels[stage] ?? stage) : '';
  }

  metricValue(step: FunnelStep): number {
    return Number(this.summary?.[step.key] ?? 0);
  }

  stageLabel(stage: AppInviteStage): string {
    return STAGE_LABELS[stage] ?? stage;
  }

  stageTone(stage: AppInviteStage): string {
    return STAGE_TONE[stage] ?? 'slate';
  }

  timeline(row: AppInviteRow): TimelineStep[] {
    return [
      { label: 'Sent', at: row.sentAt },
      { label: 'Delivered', at: row.deliveredAt },
      { label: 'Read', at: row.readAt },
      { label: 'Link tap', at: row.linkOpenedAt },
      { label: 'App open', at: row.appOpenedAt },
      { label: 'Activated', at: row.activatedAt },
    ];
  }

  sourceLabel(row: AppInviteRow): string {
    const channel = row.lastChannel === 'email' ? 'Email' : 'WhatsApp';
    const source = row.lastSource === 'admin_reminder' ? 'Anixi reminder' : 'Clinic invite';
    return `${channel} · ${source}`;
  }
}

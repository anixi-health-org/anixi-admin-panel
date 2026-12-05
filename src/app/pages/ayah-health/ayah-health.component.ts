import { Component, OnInit } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { AyahHandoff, DjangoApiService } from '../../services/django-api.service';

type Health = {
  windowHours: number;
  runs: number;
  failed: number;
  averageLatencyMs: number;
  scribe?: { sessions: number; recording: number };
};

type UsageRow = { practiceId: string; practiceName: string; metrics: Record<string, number> };

type DraftRates = {
  windowDays: number;
  total: number;
  approved: number;
  edited: number;
  rejected: number;
  approvalRate: number | null;
};

type AuditRow = {
  id: string;
  action: string;
  actorId: string | null;
  patientId: string | null;
  createdAt: string | null;
};

@Component({
  selector: 'app-ayah-health',
  standalone: false,
  templateUrl: './ayah-health.component.html',
  styleUrl: './ayah-health.component.css',
})
export class AyahHealthComponent implements OnInit {
  loading = true;
  error = '';
  health: Health | null = null;
  usage: UsageRow[] = [];
  usagePeriod = '';
  drafts: DraftRates | null = null;
  handoffs: AyahHandoff[] = [];
  handoffBusyId = '';
  handoffError = '';
  audit: AuditRow[] = [];

  constructor(
    private api: DjangoApiService,
    private auth: AuthService,
  ) {}

  /** Read-only ops users see the queue; Django also enforces manageHandoffs on every action. */
  get canManageHandoffs(): boolean {
    return this.auth.hasPermission('manageHandoffs');
  }

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const [health, usage, drafts, open, acknowledged, audit] = await Promise.all([
        this.api.getAyahHealth(),
        this.api.getAyahUsage(),
        this.api.getAyahDraftRates(),
        this.api.listAyahHandoffs('open'),
        this.api.listAyahHandoffs('acknowledged'),
        this.api.listAyahConsentAudit(),
      ]);
      this.health = health;
      this.usage = usage.practices ?? [];
      this.usagePeriod = usage.period ?? '';
      this.drafts = drafts;
      this.handoffs = sortHandoffs([...(open ?? []), ...(acknowledged ?? [])]);
      this.audit = audit ?? [];
    } catch (err) {
      this.error = err instanceof Error ? err.message : 'Could not load Ayah ops.';
    } finally {
      this.loading = false;
    }
  }

  metricTotal(row: UsageRow): number {
    return Object.values(row.metrics || {}).reduce((sum, value) => sum + Number(value || 0), 0);
  }

  urgencyLabel(row: AyahHandoff): string {
    return URGENCY_LABELS[row.urgency] ?? 'Routine';
  }

  urgencyBadge(row: AyahHandoff): string {
    if (row.urgency === 'emergency') return 'ops-badge--red';
    if (row.urgency === 'urgent') return 'ops-badge--pending';
    return 'ops-badge--slate';
  }

  routedLabel(row: AyahHandoff): string {
    const team = ROUTED_LABELS[row.routedTo] ?? 'Not routed';
    return row.practiceName && row.routedTo !== 'anixi_support' ? `${team} (${row.practiceName})` : team;
  }

  statusLabel(row: AyahHandoff): string {
    return row.status === 'acknowledged' ? 'Acknowledged' : row.status === 'closed' ? 'Closed' : 'Open';
  }

  async actOnHandoff(row: AyahHandoff, decision: 'acknowledge' | 'close'): Promise<void> {
    if (this.handoffBusyId) return;
    this.handoffBusyId = row.handoffId;
    this.handoffError = '';
    try {
      const updated = await this.api.actOnAyahHandoff(row.handoffId, decision);
      const next = { ...row, ...(updated ?? {}) };
      this.handoffs =
        next.status === 'closed'
          ? this.handoffs.filter((item) => item.handoffId !== row.handoffId)
          : this.handoffs.map((item) => (item.handoffId === row.handoffId ? next : item));
    } catch (err) {
      this.handoffError = err instanceof Error ? err.message : 'Could not update this handoff.';
    } finally {
      this.handoffBusyId = '';
    }
  }
}

const URGENCY_LABELS: Record<AyahHandoff['urgency'], string> = {
  emergency: 'Emergency',
  urgent: 'Urgent',
  routine: 'Routine',
};

const ROUTED_LABELS: Record<AyahHandoff['routedTo'], string> = {
  practice: 'Practice care team',
  anixi_support: 'Anixi support',
  both: 'Practice and Anixi support',
};

const URGENCY_RANK: Record<string, number> = { emergency: 0, urgent: 1, routine: 2 };

/** Emergency first, then urgent, then routine; newest first within each. */
export function sortHandoffs(rows: AyahHandoff[]): AyahHandoff[] {
  return [...rows].sort((a, b) => {
    const rank = (URGENCY_RANK[a.urgency] ?? 3) - (URGENCY_RANK[b.urgency] ?? 3);
    if (rank !== 0) return rank;
    return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
  });
}

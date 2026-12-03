import { Component, OnInit } from '@angular/core';
import { DjangoApiService } from '../../services/django-api.service';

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

type Handoff = Record<string, unknown>;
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
  handoffs: Handoff[] = [];
  audit: AuditRow[] = [];

  constructor(private api: DjangoApiService) {}

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const [health, usage, drafts, handoffs, audit] = await Promise.all([
        this.api.getAyahHealth(),
        this.api.getAyahUsage(),
        this.api.getAyahDraftRates(),
        this.api.listAyahHandoffs('open'),
        this.api.listAyahConsentAudit(),
      ]);
      this.health = health;
      this.usage = usage.practices ?? [];
      this.usagePeriod = usage.period ?? '';
      this.drafts = drafts;
      this.handoffs = handoffs ?? [];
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

  handoffLabel(row: Handoff): string {
    return String(row['reason'] || row['kind'] || row['status'] || row['id'] || 'Handoff');
  }
}

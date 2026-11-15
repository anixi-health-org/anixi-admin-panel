import { AfterViewChecked, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { AyahCard, DjangoApiService } from '../../services/django-api.service';
import { AyahResponse, cleanAyahText } from './ayah-response/ayah-response.model';

type Preview = {
  previewId: string;
  status: string;
  patient: { id: string; displayName: string } | null;
  fills: string[];
};

type Practice = {
  id: string;
  name: string;
};

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** Ayah's structured answer; when present it replaces the streamed text. */
  response?: AyahResponse | null;
};

const FILL_LABELS: Record<string, string> = {
  gender: 'Gender',
  dateOfBirth: 'Date of birth',
  idNumber: 'ID number',
  phone: 'Cell phone',
  address: 'Address',
  insuranceName: 'Medical aid',
  plan: 'Plan',
  groupNumber: 'Group number',
  pastMedicalHistory: 'Past medical history',
  previousSurgeries: 'Past surgical history',
  familyHistory: 'Family history',
  socialHistory: 'Social history',
  problems: 'Problems',
  medications: 'Medications',
  encounters: 'Encounters',
  chartId: 'UniCharts file number',
};

@Component({
  selector: 'app-ayah-ops',
  standalone: false,
  templateUrl: './ayah-ops.component.html',
  styleUrl: './ayah-ops.component.css',
})
export class AyahOpsComponent implements OnInit, AfterViewChecked {
  @ViewChild('thread') private thread?: ElementRef<HTMLElement>;
  /** Set when something new lands in the chat, so the view follows it to the bottom. */
  private scrollPending = false;
  practices: Practice[] = [];
  file: File | null = null;
  preview: Preview | null = null;
  status = '';
  statusError = false;
  chartBusy = false;
  bulkBusy = false;
  ayahBusy = false;
  practiceId = '';
  note = '';
  reply = '';
  isDragOver = false;
  chatMessages: ChatMessage[] = [];
  cards: AyahCard[] = [];
  cardBusy: Record<string, boolean> = {};
  cardNotice = '';
  cardNoticeError = false;
  /** One conversation per visit, so Ayah remembers what was said a moment ago. */
  private readonly threadId = `ops-ayah-${Date.now()}`;
  readonly quickPromptReminders =
    'How many Warriors still have not activated their account? Then remind all of them by WhatsApp, in batches.';
  readonly quickPromptOverview = 'What needs my attention on the platform today?';
  readonly quickPromptBulk =
    'Which patients will this bulk UniCharts file create vs update, and what should I watch for?';

  private chatSeq = 0;

  constructor(private api: DjangoApiService) {}

  ngOnInit(): void {
    this.chatMessages = [
      {
        id: this.nextChatId(),
        role: 'assistant',
        content:
          'Hi. Ask me anything about the platform, or tell me what to do: remind Warriors to activate, review doctors, handle community reports, partners, programmes and more. I prepare it as a card below for you to approve. I can also import UniCharts PDFs.',
      },
    ];
    void this.loadPractices();
    void this.loadCards();
  }

  get selectedPracticeName(): string {
    const match = this.practices.find((p) => p.id === this.practiceId);
    return match?.name ?? '';
  }

  async loadPractices(): Promise<void> {
    try {
      const raw = await this.api.listPractices();
      this.practices = raw.map((p: Record<string, unknown>) => ({
        id: String(p['id']),
        name: String(p['name'] || p['practiceName'] || 'Unnamed'),
      }));
    } catch {
      this.practices = [];
    }
  }

  onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    this.setFile(input.files?.[0] ?? null);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    const dropped = event.dataTransfer?.files?.[0];
    if (dropped && dropped.type === 'application/pdf') {
      this.setFile(dropped);
    }
  }

  private setFile(next: File | null) {
    this.file = next;
    this.preview = null;
    this.reply = '';
    if (next) {
      this.status = '';
      this.statusError = false;
      this.pushChat(
        'assistant',
        `Attached ${next.name}. Choose bulk import or preview on the left when you are ready.`,
      );
    }
  }

  clearFile(): void {
    this.setFile(null);
  }

  dismissPreview(): void {
    this.preview = null;
  }

  setQuickNote(text: string): void {
    this.note = text;
  }

  onComposerEnter(event: Event): void {
    const ke = event as KeyboardEvent;
    if (ke.shiftKey) return;
    ke.preventDefault();
    void this.ask();
  }

  private nextChatId(): string {
    this.chatSeq += 1;
    return `ayah-chat-${this.chatSeq}`;
  }

  private pushChat(role: ChatMessage['role'], content: string, response: AyahResponse | null = null): void {
    this.chatMessages = [...this.chatMessages, { id: this.nextChatId(), role, content, response }];
    this.scrollPending = true;
  }

  ngAfterViewChecked(): void {
    if (!this.scrollPending || !this.thread) return;
    this.scrollPending = false;
    const el = this.thread.nativeElement;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }

  label(key: string): string {
    return FILL_LABELS[key] ?? key;
  }

  async previewChart() {
    if (!this.file) return;
    this.chartBusy = true;
    this.status = '';
    this.statusError = false;
    try {
      this.preview = await this.api.previewUnichart(this.file);
      if (this.preview.status === 'matched') {
        this.status = `${this.preview.patient?.displayName ?? 'Patient'} matched. Review fields below, then confirm.`;
      } else if (this.preview.status === 'already_applied') {
        this.status = 'This chart was already applied.';
      } else {
        this.status = 'Ayah cannot tell which patient this chart belongs to. Nothing was written.';
      }
    } catch (err) {
      this.status = err instanceof Error ? err.message : 'Chart preview failed';
      this.statusError = true;
    } finally {
      this.chartBusy = false;
    }
  }

  async runBulkImport() {
    if (!this.file || !this.practiceId.trim()) return;
    this.bulkBusy = true;
    this.status = 'Uploading PDF and starting background OCR…';
    this.statusError = false;
    try {
      const { jobId } = await this.api.startUnichartPdfImport(this.file, this.practiceId.trim());
      for (;;) {
        const job = await this.api.getImportJobStatus(jobId);
        if (job.totalRows > 0) {
          this.status = `Processing ${job.processedRows}/${job.totalRows} charts · ${job.importedCount} updated or created`;
        }
        if (job.status === 'completed') {
          this.status = `Done: ${job.importedCount} updated or created, ${job.skippedCount} skipped, ${job.errorCount} errors.`;
          break;
        }
        if (job.status === 'failed') {
          this.status = 'Import job failed.';
          this.statusError = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    } catch (err) {
      this.status = err instanceof Error ? err.message : 'Bulk import failed';
      this.statusError = true;
    } finally {
      this.bulkBusy = false;
    }
  }

  async confirm() {
    if (!this.preview) return;
    this.chartBusy = true;
    this.statusError = false;
    try {
      const result = await this.api.applyUnichart(this.preview.previewId);
      const filled = (result.filled ?? []).map((key) => this.label(key)).join(', ');
      this.status =
        result.status === 'already_applied'
          ? 'This chart was already applied.'
          : `Filled ${filled || 'nothing new'} for this patient.`;
      this.preview = null;
      this.file = null;
    } catch (err) {
      this.status = err instanceof Error ? err.message : 'Could not apply this chart';
      this.statusError = true;
    } finally {
      this.chartBusy = false;
    }
  }

  async ask() {
    const message = this.note.trim();
    if (!message) return;
    this.pushChat('user', message);
    this.note = '';
    this.ayahBusy = true;
    this.scrollPending = true;
    this.reply = '';
    const previewNote = this.preview
      ? ` Preview ${this.preview.previewId} status ${this.preview.status} for ${this.preview.patient?.displayName ?? 'no patient'}. Missing: ${this.preview.fills.join(', ') || 'none'}.`
      : '';
    try {
      const { text, response } = await this.api.streamCompanion(`${message}${previewNote}`, 'ops-admin', {
        threadId: this.threadId,
        context: {
          clientSurface: 'admin-ayah',
          pageContext: { route: '/ayah', screen: 'Ayah (ops console)', ids: {} },
        },
      });
      this.reply = cleanAyahText(text);
      this.pushChat('assistant', this.reply || (response ? '' : 'I could not answer that just now. Try again.'), response);
      void this.loadCards();
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Ayah is unavailable right now.';
      this.reply = errText;
      this.pushChat('assistant', errText);
    } finally {
      this.ayahBusy = false;
    }
  }

  /** Cards Ayah prepared that wait for this admin's approval. */
  async loadCards(): Promise<void> {
    try {
      this.cards = await this.api.listAyahCards();
      if (this.cards.length) this.scrollPending = true;
    } catch {
      this.cards = [];
    }
  }

  /** An option on Ayah's card: sent back to her as the admin's next message. */
  chooseOption(prompt: string): void {
    if (this.ayahBusy) return;
    this.note = prompt;
    void this.ask();
  }

  askQuick(prompt: string): void {
    this.note = prompt;
    void this.ask();
  }

  async resolveCard(card: AyahCard, decision: 'approved' | 'rejected'): Promise<void> {
    this.cardBusy = { ...this.cardBusy, [card.id]: true };
    this.cardNotice = '';
    this.cardNoticeError = false;
    try {
      const done = await this.api.resolveAyahCard(card.id, decision);
      this.cardNotice = decision === 'rejected' ? 'Declined. Nothing was changed.' : this.doneText(done);
    } catch (err) {
      this.cardNotice = err instanceof Error ? err.message : 'That could not be done.';
      this.cardNoticeError = true;
    } finally {
      this.cardBusy = { ...this.cardBusy, [card.id]: false };
      await this.loadCards();
    }
  }

  private doneText(card: AyahCard): string {
    const result = (card.payload?.result ?? {}) as Record<string, unknown>;
    if (typeof result['queuedCount'] === 'number') {
      const count = result['queuedCount'] as number;
      const batches = Number(result['batches'] ?? 0);
      return count
        ? `Queued ${count} reminders in ${batches} batches. They go out over the next while; anyone reminded in the last 12 hours is skipped.`
        : 'Nobody is waiting to activate in that group.';
    }
    return card.payload?.copy?.done || 'Done.';
  }
}

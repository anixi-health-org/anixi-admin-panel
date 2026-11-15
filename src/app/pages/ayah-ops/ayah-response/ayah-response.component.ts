import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AyahResponse, AyahTone } from './ayah-response.model';

const STATUS_LABELS: Record<AyahResponse['status'], string> = {
  success: 'Done',
  partial_success: 'Partial answer',
  needs_confirmation: 'Needs your decision',
  failed: 'Could not finish',
  info: 'Answer',
};

let cardCount = 0;

@Component({
  selector: 'app-ayah-response',
  standalone: false,
  templateUrl: './ayah-response.component.html',
  styleUrl: './ayah-response.component.css',
})
export class AyahResponseComponent {
  @Input({ required: true }) response!: AyahResponse;
  /** True while Ayah is answering, so a second choice cannot be sent. */
  @Input() disabled = false;
  /** When a draft card is waiting below, remind admins that chat cannot approve it. */
  @Input() showApprovalHint = false;
  /** The chosen option's prompt, sent back to Ayah as the admin's next message. */
  @Output() choose = new EventEmitter<string>();

  selected = 0;
  showChecks = false;
  /** Radio group name, unique per card so choices in older cards keep their selection. */
  readonly choiceGroup = `ayah-choice-${++cardCount}`;

  get statusLabel(): string {
    return STATUS_LABELS[this.response.status] ?? 'Answer';
  }

  findingIcon(tone: AyahTone | null): string {
    if (tone === 'warning' || tone === 'critical') return 'triangle-alert';
    if (tone === 'success') return 'check-circle';
    return 'info';
  }

  submit(): void {
    const option = this.response.nextAction?.options[this.selected];
    if (option && !this.disabled) this.choose.emit(option.prompt);
  }

  pick(prompt: string): void {
    if (!this.disabled) this.choose.emit(prompt);
  }
}

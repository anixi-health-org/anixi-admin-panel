/**
 * Ayah's structured answer, as validated by Django (`apps/companion/agent_response.py`).
 * The source schema is `anixi-agents/src/mastra/lib/agent-response.ts`.
 */
export type AyahTone = 'info' | 'success' | 'warning' | 'critical';

export type AyahResponse = {
  status: 'success' | 'partial_success' | 'needs_confirmation' | 'failed' | 'info';
  title: string;
  lead: string | null;
  metrics: Array<{ label: string; value: string; hint: string | null; tone: AyahTone | null }>;
  findings: Array<{ heading: string; detail: string; tone: AyahTone | null }>;
  table: { caption: string | null; columns: string[]; rows: string[][] } | null;
  checks: Array<{ step: string; status: 'done' | 'failed' | 'skipped' }>;
  limitations: string[];
  nextAction: {
    question: string;
    options: Array<{ label: string; prompt: string }>;
    submitLabel: string | null;
  } | null;
};

/** Accept an `ayah-response` stream event only when its shape is what the card renders. */
export function readAyahResponse(event: unknown): AyahResponse | null {
  if (!event || typeof event !== 'object') return null;
  const record = event as { type?: unknown; response?: unknown };
  if (record.type !== 'ayah-response' || !record.response || typeof record.response !== 'object') {
    return null;
  }
  const response = record.response as Partial<AyahResponse>;
  if (typeof response.title !== 'string' || !response.title) return null;
  return {
    status: response.status ?? 'info',
    title: response.title,
    lead: response.lead ?? null,
    metrics: Array.isArray(response.metrics) ? response.metrics : [],
    findings: Array.isArray(response.findings) ? response.findings : [],
    table: response.table ?? null,
    checks: Array.isArray(response.checks) ? response.checks : [],
    limitations: Array.isArray(response.limitations) ? response.limitations : [],
    nextAction: response.nextAction ?? null,
  };
}

/** Plain-text replies: drop markdown emphasis and headings the model may still write. */
export function cleanAyahText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\s*\u2014\s*/g, ', ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

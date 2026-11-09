import { cleanAyahText, readAyahResponse } from './ayah-response.model';

describe('readAyahResponse', () => {
  it('reads a validated ayah-response event', () => {
    const response = readAyahResponse({
      type: 'ayah-response',
      response: {
        status: 'partial_success',
        title: 'Patient activation campaign',
        metrics: [{ label: 'Pending activations', value: '12,472', hint: null, tone: null }],
      },
    });
    expect(response?.title).toBe('Patient activation campaign');
    expect(response?.metrics.length).toBe(1);
    expect(response?.findings).toEqual([]);
    expect(response?.nextAction).toBeNull();
  });

  it('ignores other events and cards without a title', () => {
    expect(readAyahResponse({ type: 'text-delta', payload: { text: 'hi' } })).toBeNull();
    expect(readAyahResponse({ type: 'ayah-response', response: { status: 'info' } })).toBeNull();
    expect(readAyahResponse(null)).toBeNull();
  });
});

describe('cleanAyahText', () => {
  it('removes markdown emphasis, headings, and em dashes', () => {
    const raw = '**Summary**\n- **Pending:** 12,472 Warriors — most on WhatsApp\n\n\n## Next';
    expect(cleanAyahText(raw)).toBe('Summary\n• Pending: 12,472 Warriors, most on WhatsApp\n\nNext');
  });
});

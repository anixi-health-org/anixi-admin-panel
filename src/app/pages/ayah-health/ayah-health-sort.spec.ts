import { AyahHandoff } from '../../services/django-api.service';
import { sortHandoffs } from './ayah-health.component';

function handoff(handoffId: string, urgency: AyahHandoff['urgency'], createdAt: string): AyahHandoff {
  return { handoffId, urgency, createdAt, status: 'open', routedTo: 'practice' };
}

describe('sortHandoffs', () => {
  it('puts emergencies first, then urgent, then routine, newest first within each', () => {
    const rows = [
      handoff('a', 'routine', '2026-12-04T10:00:00Z'),
      handoff('b', 'emergency', '2026-12-04T08:00:00Z'),
      handoff('c', 'urgent', '2026-12-04T09:00:00Z'),
      handoff('d', 'emergency', '2026-12-04T11:00:00Z'),
    ];
    expect(sortHandoffs(rows).map((row) => row.handoffId)).toEqual(['d', 'b', 'c', 'a']);
    expect(rows[0].handoffId).toBe('a');
  });
});

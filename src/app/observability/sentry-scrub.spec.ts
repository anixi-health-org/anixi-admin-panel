import { scrubBreadcrumb, scrubEvent, stripUrl } from './sentry-scrub';

describe('sentry-scrub', () => {
  it('strips query and fragment from urls', () => {
    expect(stripUrl('https://a.com/p/1?token=x#h')).toBe('https://a.com/p/1');
    expect(stripUrl('/patients?name=jo')).toBe('/patients');
    expect(stripUrl('/plain')).toBe('/plain');
    expect(stripUrl(undefined)).toBeUndefined();
  });

  it('scrubs request data, cookies, headers, query and user from events', () => {
    const ev: any = {
      request: { url: 'https://a.com/x?id=1#f', data: { n: 1 }, cookies: { s: 'x' }, headers: { A: 'b' }, query_string: 'id=1', method: 'POST' },
      user: { id: '1', email: 'a@b.c' },
      message: 'boom',
    };
    const out: any = scrubEvent(ev);
    expect(out.request.url).toBe('https://a.com/x');
    expect(out.request.method).toBe('POST');
    for (const k of ['data', 'cookies', 'headers', 'query_string']) expect(k in out.request).toBeFalse();
    expect('user' in out).toBeFalse();
    expect(out.message).toBe('boom');
  });

  it('handles events without request', () => {
    expect(() => scrubEvent({ user: { id: '1' } } as any)).not.toThrow();
  });

  it('drops console breadcrumbs', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'patient X' })).toBeNull();
  });

  it('keeps only method, status and clean url for fetch/xhr', () => {
    for (const category of ['fetch', 'xhr']) {
      const out: any = scrubBreadcrumb({
        category, message: 'leak',
        data: { method: 'GET', status_code: 200, url: 'https://a.com/p?q=1#z', request_body_size: 5, response_body_size: 9 },
      });
      expect(out.data).toEqual({ method: 'GET', status_code: 200, url: 'https://a.com/p' });
      expect('message' in out).toBeFalse();
    }
  });

  it('strips navigation urls', () => {
    const out: any = scrubBreadcrumb({ category: 'navigation', data: { from: '/a?x=1', to: '/b#h' } });
    expect(out.data).toEqual({ from: '/a', to: '/b' });
  });

  it('passes other breadcrumbs through', () => {
    const c = { category: 'ui.click', message: 'button' };
    expect(scrubBreadcrumb(c)).toBe(c);
  });
});

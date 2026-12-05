/**
 * Privacy scrubbing for Sentry events. Anixi handles patient health data (POPIA),
 * so nothing request-shaped, user-shaped or console-shaped may leave the browser.
 * These are pure functions so they can be unit tested without the SDK.
 */
import type { Breadcrumb, ErrorEvent } from '@sentry/angular';

/** Strip query string and fragment. Handles absolute and relative URLs without throwing. */
export function stripUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

export function scrubEvent<T extends ErrorEvent>(event: T): T {
  const e = event as any;
  if (e.request) {
    delete e.request.data;
    delete e.request.cookies;
    delete e.request.headers;
    delete e.request.query_string;
    if ('url' in e.request) {
      const clean = stripUrl(e.request.url);
      if (clean === undefined) delete e.request.url;
      else e.request.url = clean;
    }
  }
  delete e.user;
  return event;
}

const NETWORK_AND_NAV = new Set(['fetch', 'xhr', 'navigation']);

/** Returns null to drop the breadcrumb. */
export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb.category === 'console') return null;
  if (crumb.category && NETWORK_AND_NAV.has(crumb.category)) {
    const d = (crumb.data ?? {}) as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (d['method'] !== undefined) data['method'] = d['method'];
    if (d['status_code'] !== undefined) data['status_code'] = d['status_code'];
    if (d['url'] !== undefined) data['url'] = stripUrl(d['url']);
    if (d['from'] !== undefined) data['from'] = stripUrl(d['from']);
    if (d['to'] !== undefined) data['to'] = stripUrl(d['to']);
    // Free-text message could embed URLs or payloads.
    return { category: crumb.category, type: crumb.type, level: crumb.level, timestamp: crumb.timestamp, data };
  }
  return crumb;
}

import { Pipe, PipeTransform } from '@angular/core';
import linkifyHtml from 'linkify-html';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Turns URLs in plain text (community posts written by Warriors) into links. */
@Pipe({
  name: 'linkify',
  standalone: false,
})
export class LinkifyPipe implements PipeTransform {
  transform(value: string | null): string {
    if (!value) return '';
    // Post text is untrusted: escape it first so only the links linkify adds are markup,
    // and return a plain string so Angular's [innerHTML] sanitizer still runs.
    const escaped = value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
    return linkifyHtml(escaped, {
      target: '_blank',
      rel: 'noopener noreferrer',
      className: 'linkified',
    });
  }
}

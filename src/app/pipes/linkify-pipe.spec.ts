import { LinkifyPipe } from './linkify-pipe';

describe('LinkifyPipe', () => {
  const pipe = new LinkifyPipe();

  it('links URLs in plain text', () => {
    const html = pipe.transform('See https://anixihealth.com today');
    expect(html).toContain('href="https://anixihealth.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('escapes markup written into a post', () => {
    const html = pipe.transform('<img src=x onerror="alert(1)"> hi');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('returns an empty string for empty input', () => {
    expect(pipe.transform(null)).toBe('');
  });
});

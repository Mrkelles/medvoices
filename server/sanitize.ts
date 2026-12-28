const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
]);

function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

/**
 * Sanitizes rich-text HTML from the admin WYSIWYG editor using a strict tag & attribute allowlist.
 */
export function sanitizeRichHtml(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';

  // Remove script/style/iframe/object/embed blocks completely
  let cleaned = raw
    .replace(/<\s*(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|iframe|object|embed|meta|link|base)[^>]*\/?>/gi, '');

  // Strip comments
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, '');

  // Filter every remaining tag against allowlist
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }
    const isClosing = full.startsWith('</');
    if (isClosing) {
      return `</${tag}>`;
    }
    if (tag === 'br') {
      return '<br />';
    }
    if (tag === 'a') {
      const hrefMatch =
        rawAttrs.match(/href\s*=\s*"([^"]*)"/i) ||
        rawAttrs.match(/href\s*=\s*'([^']*)'/i) ||
        rawAttrs.match(/href\s*=\s*([^\s>]+)/i);
      const href = hrefMatch ? hrefMatch[1] : '';
      if (!isSafeHref(href)) {
        return '<span>';
      }
      const escapedHref = href.replace(/"/g, '&quot;');
      return `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer">`;
    }
    return `<${tag}>`;
  });

  return cleaned.trim();
}

/**
 * Splits sanitized HTML or plain text into clean paragraph/block strings for storage in body_paragraphs.
 */
export function normalizeBodyBlocks(input: { bodyHtml?: string; bodyText?: string }): string[] {
  if (input.bodyHtml && input.bodyHtml.trim()) {
    const sanitized = sanitizeRichHtml(input.bodyHtml);
    if (!sanitized) return [];
    // Extract top-level block elements when present, preserving formatted HTML cleanly
    const blocks: string[] = [];
    const blockRegex = /<(p|h2|h3|blockquote|ul|ol)\b[^>]*>[\s\S]*?<\/\1>/gi;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(sanitized)) !== null) {
      const between = sanitized.slice(lastIndex, match.index).trim();
      if (between) {
        blocks.push(between.startsWith('<') ? between : `<p>${between}</p>`);
      }
      blocks.push(match[0].trim());
      lastIndex = blockRegex.lastIndex;
    }
    const tail = sanitized.slice(lastIndex).trim();
    if (tail) {
      blocks.push(tail.startsWith('<') ? tail : `<p>${tail}</p>`);
    }
    return blocks.length > 0 ? blocks : [sanitized];
  }

  const text = String(input.bodyText || '').trim();
  if (!text) return [];
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function estimateReadingTime(blocks: string[]): string {
  const plain = blocks.join(' ').replace(/<[^>]+>/g, ' ');
  const words = plain.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} min read`;
}

import React from 'react';

function isSafeLinkHref(href: string): boolean {
  try {
    const parsed = new URL(href.trim());
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Converts stored post blocks (either plain text paragraphs or sanitized HTML blocks)
 * into clean HTML for the WYSIWYG editor.
 */
export function blocksToEditorHtml(blocks: string[]): string {
  if (!blocks || blocks.length === 0) return '';
  return blocks
    .map((block) => {
      const trimmed = block.trim();
      if (/^<(p|h2|h3|blockquote|ul|ol)\b/i.test(trimmed)) {
        return trimmed;
      }
      return `<p>${escapeHtmlText(trimmed)}</p>`;
    })
    .join('\n');
}

function renderDomNode(node: ChildNode, key: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const children = Array.from(el.childNodes).map((child, idx) =>
    renderDomNode(child, `${key}-${idx}`)
  );

  switch (tag) {
    case 'p':
      return (
        <p key={key} className="leading-[1.8]">
          {children}
        </p>
      );
    case 'br':
      return <br key={key} />;
    case 'strong':
    case 'b':
      return (
        <strong key={key} className="font-semibold text-[#1C1917]">
          {children}
        </strong>
      );
    case 'em':
    case 'i':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <span key={key} className="underline underline-offset-4">
          {children}
        </span>
      );
    case 'h2':
      return (
        <h2 key={key} className="pt-4 font-serif text-2xl font-semibold text-[#1C1917]">
          {children}
        </h2>
      );
    case 'h3':
      return (
        <h3 key={key} className="pt-2 font-serif text-xl font-semibold text-[#1C1917]">
          {children}
        </h3>
      );
    case 'ul':
      return (
        <ul key={key} className="list-disc space-y-2 pl-6 text-[#1C1917]">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="list-decimal space-y-2 pl-6 text-[#1C1917]">
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={key} className="leading-[1.75]">
          {children}
        </li>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-6 border-y border-[#D6CEBE] py-4 text-center font-serif text-xl italic text-[#1C1917]"
        >
          {children}
        </blockquote>
      );
    case 'a': {
      const href = el.getAttribute('href') || '';
      if (!isSafeLinkHref(href)) {
        return <span key={key}>{children}</span>;
      }
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#9A3412] underline underline-offset-4 hover:text-[#7C2D12]"
        >
          {children}
        </a>
      );
    }
    case 'div':
    case 'span':
      return <React.Fragment key={key}>{children}</React.Fragment>;
    default:
      return <React.Fragment key={key}>{children}</React.Fragment>;
  }
}

export function SafeRichBlock({
  block,
  dropCap = false,
}: {
  block: string;
  dropCap?: boolean;
}) {
  const trimmed = block.trim();
  const looksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(trimmed);

  if (!looksLikeHtml) {
    return <p className={dropCap ? 'editorial-dropcap' : ''}>{trimmed}</p>;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, 'text/html');
  const nodes = Array.from(doc.body.childNodes);

  if (nodes.length === 1 && nodes[0].nodeType === Node.ELEMENT_NODE) {
    const el = nodes[0] as Element;
    if (el.tagName.toLowerCase() === 'p' && dropCap) {
      return (
        <p className="editorial-dropcap leading-[1.8]">
          {Array.from(el.childNodes).map((c, idx) => renderDomNode(c, `dc-${idx}`))}
        </p>
      );
    }
  }

  return <>{nodes.map((n, idx) => renderDomNode(n, `blk-${idx}`))}</>;
}

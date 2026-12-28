import {
  Bold,
  Eye,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  PenLine,
  Quote,
  RemoveFormatting,
  Undo2,
  Redo2,
  Underline,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SafeRichBlock } from './SafeRichContent';

interface RichTextEditorProps {
  valueHtml: string;
  onChange: (html: string, plainWordCount: number) => void;
  placeholder?: string;
}

function countWordsFromHtml(html: string): number {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function RichTextEditor({
  valueHtml,
  onChange,
  placeholder = 'Write your dispatch, lecture notes, or community dialogue here...',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [linkPopover, setLinkPopover] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const savedRangeRef = useRef<Range | null>(null);

  // Sync external valueHtml changes (e.g. when selecting another post to edit or resetting form)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== valueHtml) {
      el.innerHTML = valueHtml;
    }
  }, [valueHtml]);

  const wordCount = useMemo(() => countWordsFromHtml(valueHtml), [valueHtml]);
  const estMinutes = Math.max(1, Math.round(wordCount / 200));

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    onChange(html, countWordsFromHtml(html));
  };

  const exec = (command: string, value?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, value);
    emitChange();
  };

  const openLinkInput = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrl('https://');
    setLinkPopover((prev) => !prev);
  };

  const applyLink = () => {
    const trimmed = linkUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      return;
    }
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    document.execCommand('createLink', false, trimmed);
    setLinkPopover(false);
    emitChange();
  };

  return (
    <div className="border border-[#D6CEBE] bg-[#FCFBF8]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CEBE] bg-[#F7F4EE] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => exec('bold')}
            title="Bold"
            aria-label="Bold"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('italic')}
            title="Italic"
            aria-label="Italic"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('underline')}
            title="Underline"
            aria-label="Underline"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Underline className="h-4 w-4" />
          </button>

          <span className="mx-1 h-4 w-px bg-[#D6CEBE]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => exec('formatBlock', '<h2>')}
            title="Section Heading (H2)"
            aria-label="Section Heading"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Heading2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('formatBlock', '<h3>')}
            title="Subheading (H3)"
            aria-label="Subheading"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Heading3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('formatBlock', '<p>')}
            title="Paragraph"
            disabled={mode === 'preview'}
            className="px-2 py-1 text-xs font-semibold text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            P
          </button>
          <button
            type="button"
            onClick={() => exec('formatBlock', '<blockquote>')}
            title="Pull Quote / Blockquote"
            aria-label="Blockquote"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Quote className="h-4 w-4" />
          </button>

          <span className="mx-1 h-4 w-px bg-[#D6CEBE]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => exec('insertUnorderedList')}
            title="Bulleted List"
            aria-label="Bulleted List"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('insertOrderedList')}
            title="Numbered List"
            aria-label="Numbered List"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <ListOrdered className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={openLinkInput}
            title="Insert Link"
            aria-label="Insert Link"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Link2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('removeFormat')}
            title="Clear Formatting"
            aria-label="Clear Formatting"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <RemoveFormatting className="h-4 w-4" />
          </button>

          <span className="mx-1 h-4 w-px bg-[#D6CEBE]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => exec('undo')}
            title="Undo"
            aria-label="Undo"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('redo')}
            title="Redo"
            aria-label="Redo"
            disabled={mode === 'preview'}
            className="p-1.5 text-[#1C1917] hover:bg-[#EBE6DF] disabled:opacity-40 transition-colors"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 bg-[#EBE6DF] p-0.5">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === 'write' ? 'bg-[#FCFBF8] text-[#1C1917]' : 'text-[#57534E]'
            }`}
          >
            <PenLine className="h-3 w-3" />
            <span>Write</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${
              mode === 'preview' ? 'bg-[#FCFBF8] text-[#1C1917]' : 'text-[#57534E]'
            }`}
          >
            <Eye className="h-3 w-3" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {linkPopover && mode === 'write' && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#D6CEBE] bg-[#EBE6DF]/60 px-3 py-2 text-xs">
          <span className="font-medium text-[#1C1917]">Link URL:</span>
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://example.org"
            className="min-w-[220px] flex-1 border border-[#D6CEBE] bg-[#FCFBF8] px-2.5 py-1 text-xs text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
          />
          <button
            type="button"
            onClick={applyLink}
            className="bg-[#9A3412] px-3 py-1 text-xs font-semibold text-[#FCFBF8] hover:bg-[#7C2D12]"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setLinkPopover(false)}
            className="px-2 py-1 text-xs text-[#57534E] hover:text-[#1C1917]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Editor / Live Preview Surface */}
      <div className={mode === 'write' ? 'block' : 'hidden'}>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          data-placeholder={placeholder}
          className="min-h-[260px] max-h-[520px] overflow-y-auto px-5 py-4 text-[15px] leading-[1.8] text-[#1C1917] focus:outline-none [&_h2]:mt-4 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:font-serif [&_h3]:text-xl [&_h3]:font-semibold [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:my-4 [&_blockquote]:border-y [&_blockquote]:border-[#D6CEBE] [&_blockquote]:py-3 [&_blockquote]:text-center [&_blockquote]:font-serif [&_blockquote]:italic [&_a]:text-[#9A3412] [&_a]:underline empty:before:text-[#57534E] empty:before:content-[attr(data-placeholder)]"
        />
      </div>

      {mode === 'preview' && (
        <div className="min-h-[260px] max-h-[520px] overflow-y-auto bg-[#F7F4EE]/50 px-6 py-5 space-y-4 text-[16px] text-[#1C1917]">
          {valueHtml.trim() ? (
            <SafeRichBlock block={valueHtml} dropCap />
          ) : (
            <p className="text-sm italic text-[#57534E]">Nothing written yet.</p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#D6CEBE] bg-[#F7F4EE] px-4 py-2 text-[11px] text-[#57534E] tabular-nums">
        <span>Supports headings, bold, italics, lists, blockquotes, and links</span>
        <span>
          {wordCount} words · ~{estMinutes} min read
        </span>
      </div>
    </div>
  );
}

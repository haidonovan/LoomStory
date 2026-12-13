'use client';

// ---------------------------------------------------------------------------
// Markdown-lite rich text: **bold**, *italic*, __underline__, ~~strike~~,
// ==highlight==. Rendered as safe React nodes (no dangerouslySetInnerHTML).
// ---------------------------------------------------------------------------

import React, { Fragment, type ReactNode } from 'react';

const INLINE = /(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|~~[^~\n]+~~|==[^=\n]+==)/g;

function renderInline(line: string, keyBase: string): ReactNode[] {
  const parts = line.split(INLINE);
  return parts.map((part, i) => {
    const key = `${keyBase}-${i}`;
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
      return (
        <u key={key} className="decoration-current/60 underline-offset-2">
          {part.slice(2, -2)}
        </u>
      );
    }
    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <s key={key} className="opacity-60">
          {part.slice(2, -2)}
        </s>
      );
    }
    if (part.startsWith('==') && part.endsWith('==') && part.length > 4) {
      return (
        <mark key={key} className="rounded-sm bg-amber-300/25 px-0.5 text-amber-200">
          {part.slice(2, -2)}
        </mark>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

export function renderRich(text: string): ReactNode {
  const lines = (text ?? '').split('\n');
  return lines.map((line, li) => (
    <Fragment key={li}>
      {li > 0 && <br />}
      {renderInline(line, String(li))}
    </Fragment>
  ));
}

// ---------------------------------------------------------------------------
// Editor helpers: wrap the textarea selection with markdown markers.
// ---------------------------------------------------------------------------

export function wrapSelection(
  ta: HTMLTextAreaElement,
  before: string,
  after: string,
  onChange: (v: string) => void,
): void {
  const s = ta.selectionStart;
  const e = ta.selectionEnd;
  const v = ta.value;
  const sel = v.slice(s, e);
  const inner = sel || 'text';
  const next = v.slice(0, s) + before + inner + after + v.slice(e);
  onChange(next);
  requestAnimationFrame(() => {
    ta.focus();
    ta.selectionStart = s + before.length;
    ta.selectionEnd = s + before.length + inner.length;
  });
}

export function surroundShortcut(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  onChange: (v: string) => void,
): void {
  const ta = e.currentTarget;
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey) {
    const map: Record<string, [string, string]> = {
      b: ['**', '**'],
      i: ['*', '*'],
      u: ['__', '__'],
    };
    const m = map[e.key.toLowerCase()];
    if (m) {
      e.preventDefault();
      wrapSelection(ta, m[0], m[1], onChange);
    }
  }
}

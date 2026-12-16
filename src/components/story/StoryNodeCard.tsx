'use client';

// ---------------------------------------------------------------------------
// StoryNodeCard — the canvas card for every node type. Handles rich text
// display, fold/unfold, hover actions and the inline editor overlay.
// ---------------------------------------------------------------------------

import React, { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Compass,
  Feather,
  Flag,
  Image as ImageIcon,
  ImagePlus,
  LibraryBig,
  Orbit,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Swords,
  Target,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { StoryRFNode } from '@/lib/story/store';
import { useStoryStore } from '@/lib/story/store';
import {
  BIG_P_MAX,
  CHILD_TYPE,
  LABEL_COLOR,
  LABEL_DIGIT,
  NODE_WIDTH,
  PALETTE,
  STATUS_META,
  TYPE_CHIP,
  TYPE_NAME,
  genId,
  isPType,
  nodeColor,
  type LabelKind,
  type GuidanceChecklistItem,
  type NodeType,
  type StoryNode,
} from '@/lib/story/types';
import { canAddChild, grownPOf, pNumberOf } from '@/lib/story/tree';
import { renderRich, surroundShortcut, wrapSelection } from '@/lib/story/richtext';

const TYPE_ICON: Record<NodeType, LucideIcon> = {
  series: LibraryBig,
  arc: Orbit,
  act: Sparkles,
  chapter: Bookmark,
  bigp: Zap,
  smallp: Feather,
  label: Compass,
  guidance: ClipboardPaste,
};

const LABEL_ICON: Record<LabelKind, LucideIcon> = {
  situation: Compass,
  desire: Target,
  conflict: Swords,
  change: RefreshCw,
  result: Flag,
};

/** Confetti burst used when a node reaches "done". */
function burstAt(x: number, y: number) {
  const colors = ['#a3e635', '#34d399', '#fbbf24', '#f472b6', '#22d3ee', '#c084fc'];
  for (let i = 0; i < 26; i++) {
    const el = document.createElement('div');
    const c = colors[i % colors.length];
    const size = 5 + Math.random() * 6;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${size}px;border-radius:2px;background:${c};pointer-events:none;z-index:120;opacity:1;`;
    document.body.appendChild(el);
    const dx = (Math.random() - 0.5) * 260;
    const dy = -60 - Math.random() * 190;
    const rot = (Math.random() - 0.5) * 540;
    el.animate(
      [
        { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 240}px)) rotate(${rot}deg)`,
          opacity: 0,
        },
      ],
      { duration: 760 + Math.random() * 420, easing: 'cubic-bezier(.16,1,.3,1)' },
    ).onfinish = () => el.remove();
  }
}

// ---------------------------------------------------------------------------
// Inline editor overlay
// ---------------------------------------------------------------------------

function EditOverlay({ node }: { node: StoryNode }) {
  const commitEdit = useStoryStore((s) => s.commitEdit);
  const patchNode = useStoryStore((s) => s.patchNode);
  const startEdit = useStoryStore((s) => s.startEdit);
  const [draft, setDraft] = useState(node.text);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const isP = isPType(node.type) || node.type === 'chapter';

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }, []);

  const autosize = () => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(300, ta.scrollHeight)}px`;
  };
  useEffect(autosize, [draft]);

  const save = () => commitEdit(node.id, draft.trim().length ? draft : node.text);

  // Save on blur — but stay open when focus only moves to another control
  // inside this editor (words input, color swatch…), so the writer can use
  // the toolbar without the card snapping shut.
  const saveOnBlur = (e: React.FocusEvent) => {
    const rel = e.relatedTarget as Node | null;
    if (rel && boxRef.current?.contains(rel)) return;
    save();
  };

  return (
    <div
      ref={boxRef}
      // nopan/nodrag: keep React Flow from hijacking mouse drags inside the
      // editor, so the cursor can select text normally
      className="nodrag nopan flex select-text flex-col gap-1.5 p-2.5"
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <textarea
        ref={taRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            save();
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            save();
          } else {
            // Ctrl+B / Ctrl+I / Ctrl+U wrap the selected text (like most apps)
            surroundShortcut(e, draft, setDraft);
          }
        }}
        onBlur={saveOnBlur}
        className="story-scroll min-h-[52px] w-full resize-none bg-transparent text-[13px] leading-relaxed text-slate-100 outline-none placeholder:text-slate-500"
        placeholder="Write anything…  **bold**  *italic*  __underline__  ·  Ctrl+B / I / U"
      />
      <div className="flex flex-wrap items-center gap-1">
        {(
          [
            ['B', '**', '**', 'font-bold'],
            ['I', '*', '*', 'italic'],
            ['U', '__', '__', 'underline'],
            ['S', '~~', '~~', 'line-through'],
            ['H', '==', '==', 'bg-amber-300/30 rounded px-0.5'],
          ] as const
        ).map(([label, b, a, cls]) => (
          <button
            key={label}
            type="button"
            title={`Wrap selection with ${b}`}
            // keep the caret / selection in the textarea when clicking here
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => taRef.current && wrapSelection(taRef.current, b, a, setDraft)}
            className={`h-6 w-6 rounded-md bg-white/5 text-[11px] text-slate-300 transition hover:bg-white/15 hover:text-white ${cls}`}
          >
            {label}
          </button>
        ))}
        <div className="mx-0.5 h-5 w-px bg-white/10" />
        {PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            title="Card color"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => patchNode(node.id, { color: c })}
            className="h-4 w-4 rounded-full border border-white/20 transition hover:scale-125"
            style={{ background: c }}
          />
        ))}
        <button
          type="button"
          title="Back to automatic color"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => patchNode(node.id, { color: null })}
          className="h-6 rounded-md bg-white/5 px-1.5 text-[10px] uppercase tracking-wide text-slate-400 transition hover:bg-white/15 hover:text-white"
        >
          auto
        </button>
        {isP && (
          <input
            type="number"
            min={0}
            value={node.words ?? ''}
            onChange={(e) => patchNode(node.id, { words: e.target.value ? Number(e.target.value) : null })}
            placeholder="words"
            className="story-scroll h-6 w-16 rounded-md bg-white/5 px-1.5 text-[11px] text-slate-200 outline-none placeholder:text-slate-500 focus:bg-white/10"
          />
        )}
        <div className="flex-1" />
        <button
          type="button"
          onClick={save}
          title="Save (Esc)"
          className="flex h-6 items-center gap-1 rounded-md bg-emerald-400/15 px-2 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-400/30"
        >
          <Check size={12} /> Save
        </button>
        <button
          type="button"
          onClick={() => startEdit(null)}
          title="Close without saving changes made in toolbar"
          className="flex h-6 items-center rounded-md bg-white/5 px-1.5 text-slate-400 transition hover:bg-white/15 hover:text-white"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Node image — a media shelf that slides open under the text. Set it by
// pasting an image URL, or paste / clipboard-read a copied image itself.
// ---------------------------------------------------------------------------

const IMAGE_URL_RE = /^(https?:\/\/|data:image\/)/i;

function normalizeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (IMAGE_URL_RE.test(s)) return s;
  // same-origin path or a local http URL — don't force https onto it
  if (s.startsWith('/') || /^(localhost|127\.0\.0\.1)([:/]|$)/i.test(s)) {
    return s.startsWith('/') ? s : `http://${s}`;
  }
  return `https://${s}`;
}

/** Read a copied image into a data URL, downscaling big ones so saved maps stay light. */
async function blobToDataUrl(file: Blob): Promise<string> {
  const raw = await new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(new Error('read failed'));
    fr.readAsDataURL(file);
  });
  if (file.type === 'image/gif') return raw; // keep the animation
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const im = new window.Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('decode failed'));
      im.src = raw;
    });
    const maxSide = 900;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    if (scale >= 1 && raw.length < 420_000) return raw;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return raw;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
  } catch {
    return raw;
  }
}

function ImageShelf({ node, open }: { node: StoryNode; open: boolean }) {
  const patchNode = useStoryStore((s) => s.patchNode);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [zoom, setZoom] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isLabel = node.type === 'label';

  // Focus the URL box once the shelf has slid open with no image yet
  useEffect(() => {
    if (open && !node.image) {
      const t = setTimeout(() => inputRef.current?.focus(), 200);
      return () => clearTimeout(t);
    }
  }, [open, node.image]);

  // Fresh image — clear stale load errors (adjust-state-during-render pattern)
  const [lastImage, setLastImage] = useState(node.image);
  if (lastImage !== node.image) {
    setLastImage(node.image);
    setErr('');
  }

  const applyImage = (v: string | null) => {
    patchNode(node.id, { image: v });
    setUrl('');
    setErr('');
  };

  const applyUrl = () => {
    const u = normalizeUrl(url);
    if (!u) return;
    applyImage(u);
  };

  // Ctrl+V inside the URL box: a copied image (not text) becomes the image
  const onPaste = (e: React.ClipboardEvent) => {
    const img = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (!img) return;
    e.preventDefault();
    setBusy(true);
    blobToDataUrl(img)
      .then((d) => applyImage(d))
      .catch(() => setErr('Could not read that image.'))
      .finally(() => setBusy(false));
  };

  const pasteFromClipboard = async () => {
    setErr('');
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith('image/'));
        if (type) {
          setBusy(true);
          const blob = await it.getType(type);
          blobToDataUrl(blob)
            .then((d) => applyImage(d))
            .catch(() => setErr('Could not read that image.'))
            .finally(() => setBusy(false));
          return;
        }
      }
      // No image on the clipboard — maybe a copied URL
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setUrl(text.trim());
        inputRef.current?.focus();
      } else {
        setErr('Clipboard has no image or URL.');
      }
    } catch {
      setErr('Browser blocked clipboard reading — click the box and press Ctrl+V instead.');
    }
  };

  return (
    <>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="shelf"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div
              className={`nodrag nopan select-text ${isLabel ? 'pb-2 pl-4 pr-3' : 'pb-2.5 pl-5 pr-4'}`}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              {node.image ? (
                <div>
                  <img
                    src={node.image}
                    alt=""
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onLoad={() => setErr('')}
                    onError={() => setErr('Could not load this image URL.')}
                    onClick={() => setZoom(true)}
                    className="max-h-56 w-full cursor-zoom-in rounded-lg border border-white/15 bg-black/30 object-contain"
                  />
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[9px] text-slate-500">click image to enlarge</span>
                    <button
                      type="button"
                      title="Remove this image"
                      onClick={() => applyImage(null)}
                      className="flex h-5 items-center gap-1 rounded-md bg-white/5 px-1.5 text-[10px] text-slate-400 transition hover:bg-rose-400/15 hover:text-rose-300"
                    >
                      <Trash2 size={10} /> Remove
                    </button>
                  </div>
                  {err && <p className="mt-1 text-[9.5px] text-rose-300">{err}</p>}
                </div>
              ) : (
                <div className="rounded-lg border border-white/10 bg-black/25 p-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      ref={inputRef}
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      onPaste={onPaste}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applyUrl();
                        }
                        e.stopPropagation();
                      }}
                      placeholder="Paste an image URL, or Ctrl+V a copied image…"
                      className="h-6 min-w-0 flex-1 rounded-md bg-white/5 px-2 text-[11px] text-slate-200 outline-none placeholder:text-slate-500 focus:bg-white/10"
                    />
                    <button
                      type="button"
                      title="Paste the copied image"
                      onClick={pasteFromClipboard}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
                    >
                      <ClipboardPaste size={12} />
                    </button>
                    <button
                      type="button"
                      title="Use this URL"
                      onClick={applyUrl}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cyan-400/15 text-cyan-300 transition hover:bg-cyan-400/30"
                    >
                      <Check size={12} />
                    </button>
                  </div>
                  <p className="px-1 pt-1 text-[9px] leading-snug text-slate-500">
                    Copy an image address and paste it here — or copy the image itself and press the clipboard button / Ctrl+V.
                  </p>
                  {busy && <p className="px-1 pt-0.5 text-[9.5px] text-cyan-300">Reading image…</p>}
                  {err && <p className="px-1 pt-0.5 text-[9.5px] text-rose-300">{err}</p>}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {zoom &&
        node.image &&
        createPortal(
          <div
            className="nodrag nopan fixed inset-0 z-[300] flex items-center justify-center bg-black/85 p-8"
            onClick={() => setZoom(false)}
          >
            <button
              type="button"
              title="Close"
              onClick={() => setZoom(false)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-slate-200 transition hover:bg-white/20"
            >
              <X size={16} />
            </button>
            <motion.img
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              src={node.image}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[86vh] max-w-[88vw] rounded-xl border border-white/20 bg-black/40 object-contain shadow-2xl"
            />
          </div>,
          document.body,
        )}
    </>
  );
}

// ---------------------------------------------------------------------------
// The card itself
// ---------------------------------------------------------------------------

function GuidanceNodeCard({ node }: { node: StoryNode }) {
  const owner = useStoryStore((s) => (node.parentId ? s.data[node.parentId] ?? null : null));
  const patchNode = useStoryStore((s) => s.patchNode);
  const [editing, setEditing] = useState(true);
  const [newItem, setNewItem] = useState('');
  const [addingCondition, setAddingCondition] = useState(false);
  const checklist = owner?.checklist ?? [];
  const conditionItems = (owner?.condition ?? '')
    .split(/\r?\n|;\s*|(?<=[.!?])\s+(?=[A-Z“])/u)
    .map((item) => item.replace(/^\s*(?:\d+[.)]|[-*])\s*/, '').trim())
    .filter(Boolean);

  if (!owner) return null;

  const saveChecklist = (items: GuidanceChecklistItem[]) => patchNode(owner.id, { checklist: items });
  const addManualItem = () => {
    const text = newItem.trim();
    if (!text) return;
    saveChecklist([...checklist, { id: genId(), text, checked: false, source: 'manual' }]);
    setNewItem('');
    setAddingCondition(false);
  };
  return (
    <div
      className="relative nodrag nopan nowheel pointer-events-auto"
      style={{ width: NODE_WIDTH.guidance }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <Handle type="target" position={Position.Left} isConnectable={false} style={{ left: -5, top: '50%' }} />
      <div className="overflow-hidden rounded-[18px] border border-amber-300/25 bg-[#16132a]/95 p-3 text-slate-100 shadow-[0_18px_48px_rgba(0,0,0,.5),0_0_24px_rgba(251,191,36,.07)] backdrop-blur-md">
        {/* accent bar — same motif as the dark cards */}
        <div className="pointer-events-none absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-gradient-to-b from-amber-300 to-amber-300/10" />
        <div className={`flex items-center gap-2.5 ${editing ? 'mb-4 border-b border-white/10 pb-3' : ''}`}>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-300/15 text-amber-200">
              <Target size={13} strokeWidth={2.2} />
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-400/15 text-violet-200">
              <ClipboardPaste size={13} strokeWidth={2.2} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold text-slate-100">Goal &amp; Condition</p>
            <p className="truncate text-[10px] text-slate-400">{owner.text.split(/\r?\n/, 1)[0]}</p>
          </div>
          {editing ? (
            <button type="button" onClick={() => setEditing(false)} title="Close writing tools" aria-label="Close writing tools" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-slate-100"><X size={15} /></button>
          ) : (
            <button type="button" onClick={() => setEditing(true)} title="Write notes or edit checklist" aria-label="Open writing and checklist" className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-300/20 text-amber-100 shadow-sm transition hover:bg-amber-300/30"><Pencil size={14} /></button>
          )}
        </div>
        {editing && <>
        <div className="grid gap-3">
          <section className="rounded-xl border border-amber-300/25 bg-amber-300/[0.08] p-3">
            <h4 className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-300">Goal</h4>
            <label className="flex cursor-pointer items-start gap-2.5 text-[11px] leading-relaxed text-slate-200">
            <input
              type="checkbox"
              checked={!!owner.goalChecked}
              onChange={(e) => patchNode(owner.id, { goalChecked: e.target.checked })}
              aria-label={`Complete goal: ${owner.goal}`}
              className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400"
            />
              <span className={owner.goalChecked ? 'text-slate-500 line-through' : ''}><span className="mr-1 font-semibold">1.</span>{owner.goal}</span>
            </label>
          </section>
          <section className="rounded-xl border border-violet-400/25 bg-violet-400/[0.08] p-3">
            <h4 className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-violet-300">Condition</h4>
            <ol className="space-y-2">
              {conditionItems.map((item, index) => (
                <li key={`${index}-${item}`} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-300">
                  <span className="w-4 shrink-0 pt-px text-right text-[10px] font-semibold text-violet-300">{index + 1}.</span>
                  <input
                    type="checkbox"
                    checked={owner.conditionChecks?.[index] ?? false}
                    onChange={(e) => {
                      const checks = [...(owner.conditionChecks ?? [])];
                      checks[index] = e.target.checked;
                      patchNode(owner.id, { conditionChecks: checks });
                    }}
                    aria-label={`Complete condition ${index + 1}: ${item}`}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-violet-400"
                  />
                  <span className={owner.conditionChecks?.[index] ? 'text-slate-500 line-through' : ''}>{item}</span>
                </li>
              ))}
              {checklist.map((item, index) => (
                <li key={item.id} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-300">
                  <span className="w-4 shrink-0 pt-px text-right text-[10px] font-semibold text-violet-300">{conditionItems.length + index + 1}.</span>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => saveChecklist(checklist.map((current) => current.id === item.id ? { ...current, checked: e.target.checked } : current))}
                    aria-label={`Complete condition ${conditionItems.length + index + 1}: ${item.text}`}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-violet-400"
                  />
                  <span className={`min-w-0 flex-1 ${item.checked ? 'text-slate-500 line-through' : ''}`}>{item.text}</span>
                  <button type="button" onClick={() => saveChecklist(checklist.filter((current) => current.id !== item.id))} aria-label={`Remove condition: ${item.text}`} className="nodrag nopan flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 transition hover:bg-rose-400/15 hover:text-rose-300"><Trash2 size={10} /></button>
                </li>
              ))}
            </ol>
            <div className="mt-0.5 flex">
              {addingCondition ? (
                <div className="flex w-full gap-2">
                  <input
                    autoFocus
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addManualItem();
                      } else if (e.key === 'Escape') {
                        setNewItem('');
                        setAddingCondition(false);
                      }
                    }}
                    placeholder="Add a condition"
                    aria-label="Add a condition"
                    className="nodrag nopan pointer-events-auto select-text h-8 min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[10px] text-slate-100 outline-none placeholder:text-slate-500 focus:border-violet-300/60 focus:ring-2 focus:ring-violet-400/20"
                  />
                  <button
                    type="button"
                    onClick={addManualItem}
                    disabled={!newItem.trim()}
                    aria-label="Add condition"
                    className="nodrag nopan flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500 text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingCondition(true)}
                  title="Write a condition"
                  aria-label="Write a condition"
                  className="nodrag nopan flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 transition hover:bg-violet-400/15 hover:text-violet-200"
                >
                  <Pencil size={13} />
                </button>
              )}
            </div>
          </section>
        </div>
        </>}
      </div>
    </div>
  );
}

function StoryNodeCardInner(props: NodeProps<StoryRFNode>) {
  if (props.data.node.type === 'guidance') {
    return <GuidanceNodeCard node={props.data.node} />;
  }
  return <StoryNodeCardMain {...props} />;
}

function StoryNodeCardMain({ id, data }: NodeProps<StoryRFNode>) {
  const node = data.node;
  const treeData = useStoryStore((s) => s.data);
  const toggleCollapse = useStoryStore((s) => s.toggleCollapse);
  const addChild = useStoryStore((s) => s.addChild);
  const deleteNode = useStoryStore((s) => s.deleteNode);
  const startEdit = useStoryStore((s) => s.startEdit);
  const bumpStatus = useStoryStore((s) => s.bumpStatus);
  const focusNode = useStoryStore((s) => s.focusNode);
  const select = useStoryStore((s) => s.select);
  const toggleNodeGuidance = useStoryStore((s) => s.toggleNodeGuidance);
  const guidanceNodeIds = useStoryStore((s) => s.guidanceNodeIds ?? []);

  // Image shelf visibility — per card, session-local (the icon toggles it)
  const [imgOpen, setImgOpen] = useState(false);

  const color = nodeColor(node);
  const width = NODE_WIDTH[node.type];
  const isLabel = node.type === 'label';
  const isRoot = data.isRoot;
  const collapsed = !!node.collapsed;
  const hasKids = data.childCount > 0;
  const status = STATUS_META[node.status ?? 'idea'];

  const Icon = isLabel && node.labelKind ? LABEL_ICON[node.labelKind] : TYPE_ICON[node.type];
  const chip = TYPE_CHIP[node.type];
  const isP = isPType(node.type);

  // --- the P rule ---------------------------------------------------------
  // Every P shows its path number (1, 1.3, 1.3.2 …). The five beats combine
  // into one P: click + on a beat to grow the next smaller P out of it —
  // once it grew, the + becomes a chip that jumps to that P.
  const pNum = isP ? pNumberOf(treeData, node.id) : null;
  const grown = isLabel ? grownPOf(treeData, node.id) : null;
  const grownNum = grown ? pNumberOf(treeData, grown.id) : null;
  const labelDigit = isLabel && node.labelKind ? LABEL_DIGIT[node.labelKind] : null;
  const labelHostNum = isLabel && node.parentId ? pNumberOf(treeData, node.parentId) : null;
  const labelNextNum = labelDigit ? `${labelHostNum ?? '1'}.${labelDigit}` : null;
  const canGrow = canAddChild(treeData, node.id);

  const onStatusClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const wasDone = node.status === 'done';
    const next = bumpStatus(node.id);
    if (next === 'done' && !wasDone) {
      burstAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
  };

  return (
    <div
      className="group relative select-none"
      style={{ width }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        startEdit(node.id);
      }}
    >
      {/* edge anchors */}
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        style={{ left: -5, top: '50%' }}
      />
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        style={{ right: -5, left: 'auto', top: '50%' }}
      />
      {/* outer glow on selection */}
      <div
        className="pointer-events-none absolute -inset-[7px] rounded-[20px] transition-opacity duration-300"
        style={{
          opacity: data.selected ? 1 : 0,
          background: `radial-gradient(60% 60% at 50% 50%, ${color}2e 0%, transparent 75%)`,
        }}
      />
      {data.editing ? (
        // ---------------- inline writer (grows the card) ----------------
        <div
          className="relative rounded-[14px] border bg-[#16132a]/97"
          style={{
            borderColor: `${color}88`,
            boxShadow: `0 18px 60px rgba(0,0,0,.6), 0 0 0 1px ${color}33`,
          }}
        >
          <EditOverlay node={node} />
        </div>
      ) : (
      <div
        className="relative rounded-[14px] border backdrop-blur-md transition-[border-color,box-shadow] duration-200"
        style={{
          borderColor: data.selected ? `${color}aa` : `${color}44`,
          background: isLabel
            ? 'linear-gradient(160deg, rgba(255,255,255,.075), rgba(255,255,255,.03))'
            : 'linear-gradient(160deg, rgba(255,255,255,.07), rgba(255,255,255,.025))',
          boxShadow: data.selected
            ? `0 10px 44px ${color}30, 0 2px 10px rgba(0,0,0,.4)`
            : '0 6px 24px rgba(0,0,0,.35)',
        }}
      >
        {/* accent bar */}
        <div
          className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full transition-all group-hover:top-2 group-hover:bottom-2"
          style={{ background: `linear-gradient(180deg, ${color}, ${color}55)` }}
        />

        <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-1">
          <button
            type="button"
            onClick={onStatusClick}
            aria-label={`Status: ${status.label}; click to change`}
            title={`Status: ${status.label} (click to cycle idea / draft / done)`}
            className="nodrag nopan flex h-5 w-5 items-center justify-center rounded-full transition hover:bg-white/10"
          >
            <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white/10" style={{ background: status.color }} />
          </button>
          <button
            type="button"
            aria-label={collapsed ? 'Unfold this branch' : 'Fold this branch'}
            disabled={!hasKids}
            className="nodrag nopan flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:border-white/40 hover:bg-white/15 hover:text-white disabled:cursor-default disabled:opacity-35 disabled:hover:border-white/15 disabled:hover:bg-white/5"
            onClick={(e) => {
              e.stopPropagation();
              if (hasKids) toggleCollapse(node.id);
            }}
            title={hasKids ? (collapsed ? `Unfold ${data.descCount} hidden cards` : 'Fold this branch') : 'No branch to fold yet'}
          >
            {collapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
          </button>
        </div>

        {isLabel ? (
          // ---------------- beat label pill ----------------
          <div className="flex items-center gap-2 py-2 pl-4 pr-12">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
              style={{ background: `${color}1f`, color }}
            >
              <Icon size={13} strokeWidth={2.2} />
            </span>
            <div className="story-scroll nodrag nopan min-w-0 flex-1 select-text text-[12px] font-medium leading-snug text-slate-200" style={{ maxHeight: 88, overflow: 'hidden' }}>
              {renderRich(node.text)}
            </div>
            {grown && grownNum ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  select(grown.id);
                  focusNode(grown.id);
                }}
                title={`This beat already grew Small P ${grownNum} — click to jump to it`}
                className="nodrag flex h-5 shrink-0 items-center rounded-full border px-1.5 text-[9.5px] font-bold tabular-nums transition hover:scale-105"
                style={{ borderColor: `${color}55`, color, background: `${color}14` }}
              >
                → {grownNum}
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  addChild(node.id);
                }}
                title={labelNextNum ? `Grow Small P ${labelNextNum} from this beat (endless depth)` : 'Grow the next smaller P from this beat'}
                className="nodrag flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:scale-110 hover:border-white/40 hover:bg-white/15 hover:text-white"
              >
                <Plus size={11} />
              </button>
            )}
          </div>
        ) : (
          // ---------------- structural card ----------------
          <div className="pb-2.5 pl-5 pr-12 pt-2.5">
            <div className="mb-1 flex items-center gap-1.5">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-md"
                style={{ background: `${color}1f`, color }}
              >
                <Icon size={12} strokeWidth={2.2} />
              </span>
              <span
                className="text-[9.5px] font-bold uppercase tracking-[0.14em]"
                style={{ color: `${color}dd` }}
              >
                {TYPE_NAME[node.type]}
              </span>
              {isP && pNum && (
                <span
                  className="rounded bg-white/10 px-1 py-px text-[9.5px] font-bold tabular-nums"
                  style={{ color }}
                >
                  P {pNum}
                </span>
              )}
              {isP && node.words != null && (
                <span className="rounded bg-white/5 px-1 py-px text-[9px] text-slate-400">
                  {node.words}w
                </span>
              )}
            </div>
            <div
              className="story-scroll nodrag nopan select-text text-[13px] leading-relaxed text-slate-100"
              style={{ maxHeight: isRoot ? 200 : 176, overflowY: 'auto' }}
            >
              {renderRich(node.text)}
            </div>
            {(chip || (isP && data.childCount > 0)) && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[9.5px] text-slate-500">
                {chip && <span className="uppercase tracking-wide">{chip}</span>}
                {chip && isP && data.childCount > 0 && <span>·</span>}
                {isP && data.childCount > 0 && (
                  <span>
                    {data.childCount} card{data.childCount === 1 ? '' : 's'} in branch
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* image shelf — slides open under the text */}
        <ImageShelf node={node} open={imgOpen} />

        {/* collapsed beat dots preview */}
        {collapsed && isP && (
          <div className="flex items-center gap-1 px-4 pb-2 pl-5">
            {(Object.keys(LABEL_COLOR) as LabelKind[]).map((k) => (
              <span
                key={k}
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: LABEL_COLOR[k], opacity: 0.85 }}
              />
            ))}
            {data.childCount > 5 && (
              <span className="ml-0.5 text-[9px] font-medium text-slate-500">
                +{data.childCount - 5}
              </span>
            )}
          </div>
        )}
      </div>
      )}

      {/* hover action bar */}
      {data.editing ? null : (
        <div className="absolute -top-3 right-12 z-10 flex items-center gap-1 opacity-0 transition-all duration-150 group-hover:opacity-100">
          {node.prototype && (
            <button
              type="button"
              aria-label={`Show goal and condition for ${node.text.split(/\r?\n/, 1)[0]}`}
              aria-expanded={guidanceNodeIds.includes(node.id)}
              onClick={(e) => {
                e.stopPropagation();
                select(node.id);
                toggleNodeGuidance(node.id);
              }}
              className={`nodrag nopan flex h-6 w-6 items-center justify-center rounded-full border bg-[#1b1730] text-[13px] font-bold leading-none shadow-lg transition hover:scale-105 ${guidanceNodeIds.includes(node.id) ? 'border-amber-200 bg-amber-300/20 text-amber-100' : 'border-amber-300/40 text-amber-200 hover:border-amber-200 hover:bg-amber-300/15'}`}
              title="Show node goal and condition"
            >
              !
            </button>
          )}
          {canGrow && (
            <button
              type="button"
              className="nodrag flex h-6 items-center gap-0.5 rounded-full border border-white/15 bg-[#1b1730] px-1.5 text-[10px] font-semibold text-slate-200 shadow-lg transition hover:scale-105 hover:border-white/40"
              onClick={(e) => {
                e.stopPropagation();
                addChild(node.id);
              }}
              title={
                node.type === 'label'
                  ? labelNextNum
                    ? `Grow Small P ${labelNextNum} from this beat`
                    : 'Grow the next smaller P from this beat'
                  : node.type === 'chapter'
                    ? `Add Big P (with its 5 beats) — max ${BIG_P_MAX}`
                    : `Add ${TYPE_NAME[CHILD_TYPE[node.type] ?? 'arc']}`
              }
            >
              <Plus size={11} />
            </button>
          )}
          <button
            type="button"
            className={`nodrag flex h-6 w-6 items-center justify-center rounded-full border shadow-lg transition hover:scale-105 ${
              imgOpen
                ? 'border-cyan-300/60 bg-cyan-400/15 text-cyan-200'
                : 'border-white/15 bg-[#1b1730] text-slate-300 hover:border-white/40 hover:text-white'
            }`}
            onClick={(e) => {
              e.stopPropagation();
              setImgOpen((v) => !v);
            }}
            title={node.image ? (imgOpen ? 'Hide image' : 'Show image') : 'Add image'}
          >
            {node.image ? <ImageIcon size={11} /> : <ImagePlus size={11} />}
          </button>
          <button
            type="button"
            className="nodrag flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#1b1730] text-slate-300 shadow-lg transition hover:scale-105 hover:border-white/40 hover:text-white"
            onClick={(e) => {
              e.stopPropagation();
              startEdit(node.id);
            }}
            title="Write"
          >
            <Pencil size={11} />
          </button>
          {!isRoot && (
            <button
              type="button"
              className="nodrag flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#1b1730] text-slate-400 shadow-lg transition hover:scale-105 hover:border-rose-400/60 hover:text-rose-300"
              onClick={(e) => {
                e.stopPropagation();
                deleteNode(node.id);
              }}
              title="Delete branch"
            >
              <Trash2 size={11} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export const StoryNodeCard = memo(StoryNodeCardInner, (a, b) => {
  return (
    a.id === b.id &&
    a.data.node === b.data.node &&
    a.data.selected === b.data.selected &&
    a.data.editing === b.data.editing &&
    a.data.childCount === b.data.childCount &&
    a.data.descCount === b.data.descCount &&
    a.selected === b.selected
  );
});

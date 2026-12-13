'use client';

// ---------------------------------------------------------------------------
// Inspector — floating details panel for the selected node: rule hints,
// styling, status, word count and quick actions.
// ---------------------------------------------------------------------------

import { AnimatePresence, motion } from 'framer-motion';
import {
  Crosshair,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useStoryStore } from '@/lib/story/store';
import {
  BIG_P_MAX,
  LABEL_DIGIT,
  LABEL_RULE,
  PALETTE,
  STATUS_META,
  TYPE_COLOR,
  TYPE_NAME,
  TYPE_RULE,
  isPType,
  nodeColor,
} from '@/lib/story/types';
import { grownPOf, pNumberOf } from '@/lib/story/tree';
import { renderRich } from '@/lib/story/richtext';

export function Inspector() {
  const data = useStoryStore((s) => s.data);
  const selectedId = useStoryStore((s) => s.selectedId);
  const select = useStoryStore((s) => s.select);
  const addChild = useStoryStore((s) => s.addChild);
  const deleteNode = useStoryStore((s) => s.deleteNode);
  const startEdit = useStoryStore((s) => s.startEdit);
  const patchNode = useStoryStore((s) => s.patchNode);
  const bumpStatus = useStoryStore((s) => s.bumpStatus);
  const focusNode = useStoryStore((s) => s.focusNode);
  const rootId = useStoryStore((s) => s.rootId);

  const node = selectedId ? data[selectedId] : null;
  if (!node || !rootId) return null;

  const color = nodeColor(node);
  const status = STATUS_META[node.status ?? 'idea'];
  const isRoot = node.id === rootId;
  const isP = isPType(node.type);

  // --- the P rule (mirrors the card logic) --------------------------------
  const pNum = isP ? pNumberOf(data, node.id) : null;
  const grown = node.type === 'label' ? grownPOf(data, node.id) : null;
  const grownNum = grown ? pNumberOf(data, grown.id) : null;
  const labelDigit = node.type === 'label' && node.labelKind ? LABEL_DIGIT[node.labelKind] : null;
  const labelHostNum = node.type === 'label' && node.parentId ? pNumberOf(data, node.parentId) : null;
  const labelNextNum = labelDigit ? `${labelHostNum ?? '1'}.${labelDigit}` : null;
  const bigPCount = node.type === 'chapter'
    ? Object.values(data).filter((n) => n.parentId === node.id && n.type === 'bigp').length
    : 0;
  const canGrow =
    node.type === 'label'
      ? !grown
      : node.type === 'bigp' || node.type === 'smallp'
        ? false
        : node.type === 'chapter'
          ? bigPCount < BIG_P_MAX
          : true;
  const addTitle = !canGrow
    ? node.type === 'bigp' || node.type === 'smallp'
      ? 'More story lives inside one of the five beats — click + on a beat card'
      : node.type === 'chapter'
        ? `Big Ps stop at ${BIG_P_MAX} — "10 is the end"`
        : `This beat already grew Small P ${grownNum ?? ''} — jump to it on the canvas`
    : node.type === 'label'
      ? labelNextNum
        ? `Grow Small P ${labelNextNum} from this beat`
        : 'Grow the next smaller P from this beat'
      : node.type === 'chapter'
        ? `Add Big P (with its 5 beats) — max ${BIG_P_MAX}`
        : `Add ${TYPE_NAME[node.type] === 'Series' ? 'Arc' : 'child'} according to the rules`;

  const ancestors: string[] = [];
  let cur = node.parentId;
  while (cur && data[cur]) {
    ancestors.unshift(data[cur].text);
    cur = data[cur].parentId;
  }

  const children = Object.values(data)
    .filter((n) => n.parentId === node.id)
    .sort((a, b) => a.order - b.order);

  const rule =
    node.type === 'label' && node.labelKind ? LABEL_RULE[node.labelKind] : TYPE_RULE[node.type];

  return (
    <AnimatePresence>
      <motion.aside
        key="inspector"
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -16 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="story-scroll absolute left-3 top-[68px] z-30 max-h-[calc(100%-96px)] w-[286px] overflow-y-auto rounded-2xl border border-white/10 bg-[#100d1d]/95 p-4 shadow-2xl backdrop-blur-xl"
      >
        <div className="mb-2 flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {ancestors.length > 0 && (
              <p className="mb-0.5 truncate text-[10.5px] text-slate-500">
                {ancestors.join('  ›  ')}
              </p>
            )}
            <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color }}>
              {TYPE_NAME[node.type]}
              {isP && pNum ? ` · P ${pNum}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => select(null)}
            title="Close"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/10 hover:text-white"
          >
            <X size={13} />
          </button>
        </div>

        <div
          className="story-scroll mb-3 max-h-36 select-text overflow-y-auto rounded-xl border p-2.5 text-[12.5px] leading-relaxed text-slate-200"
          style={{ borderColor: `${color}33`, background: `${color}0d` }}
          data-testid="inspector-text"
        >
          {renderRich(node.text)}
        </div>

        <div className="mb-3 grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => startEdit(node.id)}
            className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 py-2 text-[10px] font-medium text-slate-300 transition hover:border-white/30 hover:text-white"
          >
            <Pencil size={13} /> Write
          </button>
          <button
            type="button"
            disabled={!canGrow}
            title={addTitle}
            onClick={() => addChild(node.id)}
            className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 py-2 text-[10px] font-medium text-slate-300 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-white/10"
          >
            <Plus size={13} /> {node.type === 'label' ? 'Grow P' : 'Add'}
          </button>
          <button
            type="button"
            onClick={() => focusNode(node.id)}
            className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 py-2 text-[10px] font-medium text-slate-300 transition hover:border-white/30 hover:text-white"
          >
            <Crosshair size={13} /> Focus
          </button>
          <button
            type="button"
            disabled={isRoot}
            onClick={() => deleteNode(node.id)}
            className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 py-2 text-[10px] font-medium text-slate-300 transition hover:border-rose-400/50 hover:text-rose-300 disabled:opacity-30"
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>

        <div className="mb-3 flex items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Style</span>
          <div className="flex flex-1 flex-wrap items-center gap-1">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                title="Card color"
                onClick={() => patchNode(node.id, { color: c })}
                className="h-4 w-4 rounded-full border transition hover:scale-125"
                style={{
                  background: c,
                  borderColor: node.color === c ? 'white' : 'rgba(255,255,255,.2)',
                  boxShadow: node.color === c ? `0 0 8px ${c}` : undefined,
                }}
              />
            ))}
            <button
              type="button"
              title="Automatic type color"
              onClick={() => patchNode(node.id, { color: null })}
              className="rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide transition hover:border-white/40"
              style={{
                borderColor: node.color ? 'rgba(255,255,255,.15)' : `${TYPE_COLOR[node.type]}88`,
                color: node.color ? '#94a3b8' : TYPE_COLOR[node.type],
              }}
            >
              auto
            </button>
          </div>
        </div>

        <div className="mb-3 flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</span>
          {(Object.keys(STATUS_META) as ('idea' | 'draft' | 'done')[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => patchNode(node.id, { status: s })}
              className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition"
              style={{
                borderColor: node.status === s || (!node.status && s === 'idea') ? `${STATUS_META[s].color}88` : 'rgba(255,255,255,.12)',
                color: node.status === s || (!node.status && s === 'idea') ? STATUS_META[s].color : '#94a3b8',
                background: node.status === s || (!node.status && s === 'idea') ? `${STATUS_META[s].color}18` : 'transparent',
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_META[s].color }} />
              {STATUS_META[s].label}
            </button>
          ))}
          {isP && (
            <span className="ml-auto flex items-center gap-1 text-[10px] text-slate-500">
              <input
                type="number"
                min={0}
                value={node.words ?? ''}
                onChange={(e) => patchNode(node.id, { words: e.target.value ? Number(e.target.value) : null })}
                placeholder="0"
                className="h-6 w-14 rounded-md bg-white/5 px-1.5 text-right text-[11px] text-slate-200 outline-none focus:bg-white/10"
              />
              words
            </span>
          )}
        </div>

        {children.length > 0 && (
          <div className="mb-3">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Inside this branch
            </p>
            <div className="flex flex-wrap gap-1.5">
              {children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => select(c.id)}
                  className="max-w-[130px] truncate rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition hover:scale-[1.03]"
                  style={{
                    borderColor: `${nodeColor(c)}44`,
                    color: nodeColor(c),
                    background: `${nodeColor(c)}0f`,
                  }}
                >
                  {c.text.replace(/\*\*|__|~~|==/g, '') || '…'}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-violet-400/15 bg-violet-400/[0.07] p-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-violet-300/90">Rule</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-300">{rule}</p>
        </div>
      </motion.aside>
    </AnimatePresence>
  );
}

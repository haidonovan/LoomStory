'use client';

// ---------------------------------------------------------------------------
// HistoryPanel — right-side timeline of every change made to the map.
// Click an entry to inspect exactly what changed (added / removed / edited
// fields), jump back to any point with one click, or use Ctrl+Z / Ctrl+Shift+Z.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CornerUpLeft, Redo2, Undo2, X } from 'lucide-react';
import { useStoryStore } from '@/lib/story/store';
import {
  KIND_META,
  describeNode,
  diffSnapshots,
  type HistoryEntry,
} from '@/lib/story/history';
import { STATUS_META } from '@/lib/story/types';
import { renderRich } from '@/lib/story/richtext';

function ago(t: number, now: number): string {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 8) return 'now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** The expandable "what changed" view of one entry. */
function EntryDiff({
  entry,
  entryIndex,
  isFuture,
}: {
  entry: HistoryEntry;
  entryIndex: number;
  isFuture: boolean;
}) {
  const jumpHistory = useStoryStore((s) => s.jumpHistory);
  const select = useStoryStore((s) => s.select);
  const focusNode = useStoryStore((s) => s.focusNode);
  const liveData = useStoryStore((s) => s.data);
  const { added, removed, changed } = diffSnapshots(entry.before, entry.after);
  const empty = !added.length && !removed.length && !changed.length;

  const chip = (id: string, snapshot: HistoryEntry['after'] | HistoryEntry['before'], tone: 'add' | 'del') => {
    const alive = id in liveData;
    return (
      <button
        key={`${tone}-${id}`}
        type="button"
        onClick={() => {
          if (!alive) return;
          select(id);
          focusNode(id);
        }}
        title={alive ? 'Show on canvas' : 'Not on the canvas anymore'}
        className={`flex max-w-full items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition ${
          alive ? 'hover:scale-[1.03]' : 'cursor-default opacity-70'
        }`}
        style={{
          borderColor: tone === 'add' ? 'rgba(52,211,153,.4)' : 'rgba(248,113,113,.4)',
          color: tone === 'add' ? '#6ee7b7' : '#fca5a5',
          background: tone === 'add' ? 'rgba(52,211,153,.08)' : 'rgba(248,113,113,.08)',
        }}
      >
        <span className="font-bold">{tone === 'add' ? '+' : '−'}</span>
        <span className="truncate">{describeNode(snapshot, id)}</span>
      </button>
    );
  };

  return (
    <div className="mt-2 space-y-2 rounded-xl border border-white/10 bg-black/25 p-2.5">
      {isFuture && (
        <p className="text-[10.5px] italic text-amber-300/80">
          Undone — restoring this point replays everything up to here.
        </p>
      )}

      {added.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {added.map((n) => chip(n.id, entry.after, 'add'))}
        </div>
      )}

      {removed.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {removed.map((n) => chip(n.id, entry.before, 'del'))}
        </div>
      )}

      {changed.map((d) => (
        <div key={d.id} className="space-y-1">
          <p className="truncate text-[10.5px] font-semibold text-slate-300">
            {describeNode(entry.after, d.id)}
          </p>
          {d.fields.map((f, i) =>
            f.isText ? (
              <div key={i} className="space-y-1 rounded-lg border border-white/10 p-1.5">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                  {f.field}
                </p>
                <div className="rounded-md bg-rose-400/[0.07] px-1.5 py-1 text-[11px] leading-relaxed text-rose-200/80 line-through decoration-rose-300/40">
                  {renderRich(f.before)}
                </div>
                <div className="rounded-md bg-emerald-400/[0.07] px-1.5 py-1 text-[11px] leading-relaxed text-emerald-100">
                  {renderRich(f.after)}
                </div>
              </div>
            ) : (
              <p key={i} className="flex flex-wrap items-center gap-1 text-[10.5px] text-slate-400">
                <span className="font-bold uppercase tracking-wide text-slate-500">{f.field}</span>
                {f.field === 'Color' ? (
                  <>
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-white/20"
                      style={{ background: f.before.startsWith('#') ? f.before : '#475569' }}
                    />
                    <span className="opacity-60">→</span>
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-white/20"
                      style={{ background: f.after.startsWith('#') ? f.after : '#475569' }}
                    />
                  </>
                ) : f.field === 'Status' ? (
                  <>
                    <span style={{ color: STATUS_META[f.before as 'idea']?.color }}>{f.before}</span>
                    <span className="opacity-60">→</span>
                    <span style={{ color: STATUS_META[f.after as 'idea']?.color }}>{f.after}</span>
                  </>
                ) : (
                  <>
                    <span className="line-through opacity-70">{f.before}</span>
                    <span className="opacity-60">→</span>
                    <span className="text-slate-200">{f.after}</span>
                  </>
                )}
              </p>
            ),
          )}
        </div>
      ))}

      {empty && <p className="text-[10.5px] italic text-slate-500">No node changes in this step.</p>}

      <button
        type="button"
        onClick={() => jumpHistory(entryIndex)}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-400/25 bg-violet-400/10 py-1.5 text-[11px] font-semibold text-violet-200 transition hover:border-violet-400/60 hover:bg-violet-400/20"
      >
        <CornerUpLeft size={12} />
        Restore this point
      </button>
    </div>
  );
}

export function HistoryPanel() {
  const open = useStoryStore((s) => s.historyOpen);
  const history = useStoryStore((s) => s.history);
  const historyIndex = useStoryStore((s) => s.historyIndex);
  const toggleHistory = useStoryStore((s) => s.toggleHistory);
  const undo = useStoryStore((s) => s.undo);
  const redo = useStoryStore((s) => s.redo);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // keep the relative timestamps fresh while the panel is open
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(t);
  }, [open]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="history"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="absolute right-3 top-[68px] z-30 flex max-h-[calc(100%-96px)] w-[336px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#100d1d]/95 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-center gap-2 border-b border-white/10 px-3.5 py-2.5">
            <span className="text-[12px] font-bold text-slate-100">History</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-400">
              {history.length}
            </span>
            <div className="flex-1" />
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-25 disabled:hover:bg-transparent"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title="Redo (Ctrl+Shift+Z)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-25 disabled:hover:bg-transparent"
            >
              <Redo2 size={14} />
            </button>
            <button
              type="button"
              onClick={toggleHistory}
              title="Close"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/10 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>

          <div className="story-scroll flex-1 overflow-y-auto px-3 py-2.5">
            {history.length === 0 && (
              <p className="px-1 py-6 text-center text-[12px] text-slate-500">
                No changes yet — everything you do will be listed here.
              </p>
            )}
            {[...history]
              .map((e, i) => ({ e, i }))
              .reverse()
              .map(({ e, i }) => {
                const meta = KIND_META[e.kind];
                const isNow = i === historyIndex;
                const isFuture = i > historyIndex;
                const isExpanded = expanded === e.id;
                return (
                  <div key={e.id} className="mb-1">
                    <button
                      type="button"
                      onClick={() => setExpanded(isExpanded ? null : e.id)}
                      className={`flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                        isNow
                          ? 'border-violet-400/40 bg-violet-400/[0.09]'
                          : 'border-transparent hover:border-white/10 hover:bg-white/[0.04]'
                      } ${isFuture ? 'opacity-45' : ''}`}
                    >
                      <span
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold"
                        style={{ background: `${meta.color}1f`, color: meta.color }}
                      >
                        {meta.label.slice(0, 2)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-1.5">
                          <span className="text-[12px] font-semibold text-slate-200">{e.action}</span>
                          <span className="ml-auto shrink-0 text-[9.5px] tabular-nums text-slate-500">
                            {ago(e.at, now)}
                          </span>
                        </span>
                        <span className="block truncate text-[10.5px] text-slate-400">{e.detail}</span>
                        {isNow && (
                          <span className="mt-0.5 inline-block rounded-full bg-violet-400/15 px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-violet-300">
                            current
                          </span>
                        )}
                      </span>
                    </button>
                    {isExpanded && <EntryDiff entry={e} entryIndex={i} isFuture={isFuture} />}
                  </div>
                );
              })}
          </div>

          <div className="border-t border-white/10 px-3.5 py-2 text-[10px] text-slate-500">
            Click a change to inspect it ·{' '}
            <span className="font-semibold text-slate-400">Ctrl+Z</span> back ·{' '}
            <span className="font-semibold text-slate-400">Ctrl+Shift+Z</span> forward
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

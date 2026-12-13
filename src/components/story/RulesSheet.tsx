'use client';

// ---------------------------------------------------------------------------
// RulesSheet — the Rule Book: the novelist's writing rules + shortcuts.
// ---------------------------------------------------------------------------

import React, { createPortal } from 'react-dom';
import {
  Drama,
  Network,
  RefreshCw,
  Repeat,
  Sigma,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react';
import { RULE_SECTIONS, SHORTCUTS, HIERARCHY } from '@/lib/story/rules';
import { TYPE_COLOR, TYPE_NAME, LABEL_COLOR } from '@/lib/story/types';

const ICONS: Record<string, LucideIcon> = {
  RefreshCw,
  Drama,
  Sigma,
  Repeat,
  TrendingUp,
  Network,
};

export function RulesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-label="Rule book">
      <button
        type="button"
        aria-label="Close rules"
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
      />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0e0b1a]/97 shadow-2xl">
        <div className="flex items-center gap-2 border-b border-white/5 px-5 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-400/15 text-violet-300">
            <Network size={16} />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-white">The Rule Book</h2>
            <p className="text-[11px] text-slate-400">Your story tree, by the rules</p>
          </div>
          <div className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="story-scroll flex-1 overflow-y-auto px-5 py-4">
          {/* hierarchy map */}
          <section className="mb-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <h3 className="mb-3 text-[12px] font-bold uppercase tracking-[0.14em] text-slate-300">
              The Story Tree
            </h3>
            <ol className="space-y-2">
              {HIERARCHY.map((h, i) => (
                <li key={`${h.label}-${i}`} className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold"
                    style={{ background: `${TYPE_COLOR[h.type]}1f`, color: TYPE_COLOR[h.type] }}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <span className="text-[13px] font-semibold text-white">{h.label}</span>
                    <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: `${TYPE_COLOR[h.type]}aa` }}>
                      {TYPE_NAME[h.type]}
                    </span>
                    <p className="text-[12px] leading-snug text-slate-400">{h.rule}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {RULE_SECTIONS.map((s) => {
            const Icon = ICONS[s.icon] ?? Network;
            return (
              <section key={s.id} className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-400/10 text-teal-300">
                    <Icon size={14} />
                  </span>
                  <h3 className="text-[13.5px] font-bold text-white">{s.title}</h3>
                </div>
                {s.summary && <p className="mb-2 text-[12.5px] leading-relaxed text-slate-400">{s.summary}</p>}
                {s.chips && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {s.chips.map((c) => (
                      <span
                        key={c.text}
                        className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                        style={{ background: `${c.color}1c`, color: c.color }}
                      >
                        {c.text}
                      </span>
                    ))}
                  </div>
                )}
                <ul className="space-y-1.5">
                  {s.lines.map((l, i) => (
                    <li key={i} className="flex gap-2 text-[12.5px] leading-relaxed text-slate-300">
                      <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-violet-400/70" />
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          {/* shortcuts */}
          <section className="mb-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="mb-3 text-[13.5px] font-bold text-white">Keyboard & Mouse</h3>
            <ul className="space-y-2">
              {SHORTCUTS.map((k) => (
                <li key={k.keys} className="flex items-center gap-3 text-[12.5px] text-slate-300">
                  <kbd className="min-w-[64px] rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-center text-[11px] font-semibold text-slate-200">
                    {k.keys}
                  </kbd>
                  <span className="text-slate-400">{k.action}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Beat colors — <span style={{ color: LABEL_COLOR.situation }}>Situation</span>,{' '}
              <span style={{ color: LABEL_COLOR.desire }}>Desire</span>,{' '}
              <span style={{ color: LABEL_COLOR.conflict }}>Conflict</span>,{' '}
              <span style={{ color: LABEL_COLOR.change }}>Change</span>,{' '}
              <span style={{ color: LABEL_COLOR.result }}>Result</span> — stay the same at every level of
              the tree, so you always know where you are.
            </p>
          </section>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

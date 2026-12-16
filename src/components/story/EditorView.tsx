'use client';

// ---------------------------------------------------------------------------
// EditorView — loads a map, wires the store, hosts canvas + panels.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { BookOpenText, X } from 'lucide-react';
import { useStoryStore } from '@/lib/story/store';
import { Canvas } from './Canvas';
import { TopBar } from './TopBar';
import { Inspector } from './Inspector';
import { HistoryPanel } from './HistoryPanel';
import { RulesSheet } from './RulesSheet';
import { CanvasBackgroundLayer } from './CanvasBackgroundLayer';

function AuroraBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <div
        className="aurora-blob absolute -left-40 -top-40 h-[540px] w-[540px] rounded-full opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(167,139,250,.5), transparent 65%)' }}
      />
      <div
        className="aurora-blob absolute -bottom-48 right-[-160px] h-[560px] w-[560px] rounded-full opacity-[0.22] blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(34,211,238,.5), transparent 65%)' }}
      />
      <div
        className="aurora-blob absolute left-[38%] top-[16%] h-[420px] w-[420px] rounded-full opacity-[0.17] blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(251,113,133,.55), transparent 65%)' }}
      />
    </div>
  );
}

function HintPill() {
  const [open, setOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (localStorage.getItem('sl-hint-dismissed') !== '1') setOpen(true);
      } catch {
        /* noop */
      }
    }, 400);
    return () => clearTimeout(t);
  }, []);
  if (!open) return null;
  return (
    <div className="absolute bottom-5 left-1/2 z-30 -translate-x-1/2">
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#141126]/92 px-3 py-1.5 text-[11.5px] text-slate-300 shadow-xl backdrop-blur-md">
        <span className="hidden sm:inline">Double-click a card to write ·</span>
        <span className="hidden sm:inline">hover it and press + to grow the tree ·</span>
        <span>drag canvas to pan, scroll to zoom</span>
        <button
          type="button"
          onClick={() => setRulesOpen(true)}
          title="Open the rule book"
          className="ml-1 flex h-6 w-6 items-center justify-center rounded-full text-violet-300 transition hover:bg-white/10"
        >
          <BookOpenText size={13} />
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            try {
              localStorage.setItem('sl-hint-dismissed', '1');
            } catch {
              /* noop */
            }
          }}
          className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
          title="Dismiss"
        >
          <X size={13} />
        </button>
      </div>
      <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}

export function EditorView({ mapId, onExit }: { mapId: string; onExit: () => void }) {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    const store = useStoryStore.getState();
    store.reset();
    fetch(`/api/mindmaps/${mapId}`)
      .then((r) =>
        r.ok
          ? r.json()
          : Promise.reject(new Error(r.status === 404 ? 'This map does not exist anymore.' : 'Could not load this map.')),
      )
      .then((j) => {
        if (!live) return;
        useStoryStore.getState().loadMap(j);
        setPhase('ready');
      })
      .catch((e: Error) => {
        if (!live) return;
        setError(e.message || 'Something went wrong.');
        setPhase('error');
      });

    const flush = () => useStoryStore.getState().flushSave();
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      live = false;
      flush();
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [mapId]);

  // keyboard shortcuts
  useEffect(() => {
    if (phase !== 'ready') return;
    const onKey = (e: KeyboardEvent) => {
      const s = useStoryStore.getState();
      const el = document.activeElement as HTMLElement | null;
      const tag = (el?.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || el?.isContentEditable;
      if (typing) return;
      // undo / redo — like most apps: Ctrl+Z back, Ctrl+Shift+Z or Ctrl+Y forward
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'z') {
          e.preventDefault();
          if (e.shiftKey) s.redo();
          else s.undo();
          return;
        }
        if (k === 'y') {
          e.preventDefault();
          s.redo();
          return;
        }
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        s.addChild(s.selectedId ?? s.rootId ?? '');
      } else if (e.key === 'Enter') {
        if (s.selectedId) {
          e.preventDefault();
          s.startEdit(s.selectedId);
        }
      } else if (e.key === ' ') {
        if (s.selectedId) {
          e.preventDefault();
          s.toggleCollapse(s.selectedId);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (s.selectedId) {
          e.preventDefault();
          s.deleteNode(s.selectedId);
        }
      } else if (e.key.toLowerCase() === 'f') {
        s.fitView();
      } else if (e.key === 'Escape') {
        s.select(null);
      } else if (e.key === '+' || e.key === '=') {
        s.zoomBy(1.25);
      } else if (e.key === '-') {
        s.zoomBy(1 / 1.25);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  if (phase === 'loading') {
    return (
      <div className="flex h-full items-center justify-center bg-[#0b0913]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-violet-400/30 border-t-violet-300" />
          <p className="text-[13px] text-slate-400">Opening your story…</p>
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="flex h-full items-center justify-center bg-[#0b0913] px-6">
        <div className="max-w-sm rounded-2xl border border-rose-400/25 bg-rose-400/[0.07] p-6 text-center">
          <p className="mb-1 text-[15px] font-semibold text-rose-200">Map unavailable</p>
          <p className="mb-4 text-[13px] text-slate-400">{error}</p>
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[13px] font-medium text-slate-200 transition hover:bg-white/10"
          >
            Back to library
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative isolate h-full overflow-hidden">
      <AuroraBackdrop />
      {/* cinematic vignette above the backdrop / custom background, below the canvas */}
      <div className="story-vignette pointer-events-none absolute inset-0 z-[15]" aria-hidden />
      <CanvasBackgroundLayer />
      <div className="relative z-20 h-full">
        <Canvas />
      </div>
      <TopBar onExit={onExit} />
      <Inspector />
      <HistoryPanel />
      <HintPill />
    </div>
  );
}

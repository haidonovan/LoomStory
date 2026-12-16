'use client';

// ---------------------------------------------------------------------------
// EditorView — loads a map, wires the store, hosts canvas + panels.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronUp, FolderOpen } from 'lucide-react';
import { useStoryStore } from '@/lib/story/store';
import { Canvas } from './Canvas';
import { TopBar } from './TopBar';
import { Inspector } from './Inspector';
import { HistoryPanel } from './HistoryPanel';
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

// ---------------------------------------------------------------------------
// MapSwitcher — bottom-left popover listing every map alphabetically (A→Z).
// One click jumps straight to another map without a trip to the library.
// ---------------------------------------------------------------------------

interface MapSummary {
  id: string;
  name: string;
  nodeCount: number;
}

function MapSwitcher() {
  const mapId = useStoryStore((s) => s.mapId);
  const mapName = useStoryStore((s) => s.mapName);
  const [open, setOpen] = useState(false);
  const [maps, setMaps] = useState<MapSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dir, setDir] = useState<'asc' | 'desc'>('asc');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    fetch('/api/mindmaps')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load your maps.'))))
      .then((j: { maps?: MapSummary[] }) => setMaps(j.maps ?? []))
      .catch((e: Error) => setError(e.message || 'Could not load your maps.'))
      .finally(() => setLoading(false));
  }, []);

  // refresh the list each time the popover opens
  useEffect(() => {
    if (open) load();
  }, [open, load]);

  // Escape closes the popover
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const sorted = useMemo(() => {
    const list = [...(maps ?? [])];
    list.sort((a, b) => {
      const cmp = (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      return dir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [maps, dir]);

  const switchTo = (id: string) => {
    setOpen(false);
    if (id === mapId) return;
    // save the current canvas, then let the hash router load the other map
    useStoryStore.getState().flushSave();
    window.location.hash = `#/map/${id}`;
  };

  return (
    <>
      {open && <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />}
      <div className="absolute bottom-5 left-3 z-40">
        <AnimatePresence>
          {open && (
            <motion.div
              key="switcher"
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="absolute bottom-12 left-0 w-[292px] overflow-hidden rounded-2xl border border-white/10 bg-[#100d1d]/95 shadow-2xl backdrop-blur-xl"
            >
              <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
                <span className="text-[12px] font-bold text-slate-100">Your maps</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-1.5 py-px text-[10px] font-semibold tabular-nums text-slate-400">
                  {maps?.length ?? '…'}
                </span>
                <div className="flex-1" />
                <button
                  type="button"
                  onClick={() => setDir(dir === 'asc' ? 'desc' : 'asc')}
                  title={dir === 'asc' ? 'Sorted A → Z — click to flip' : 'Sorted Z → A — click to flip'}
                  className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold tracking-wide text-slate-300 transition hover:border-violet-400/50 hover:text-violet-200"
                >
                  {dir === 'asc' ? 'A→Z' : 'Z→A'}
                </button>
              </div>
              <div className="story-scroll max-h-[300px] overflow-y-auto p-1.5">
                {loading && !maps && (
                  <p className="px-2 py-5 text-center text-[12px] text-slate-500">Loading your maps…</p>
                )}
                {error && (
                  <div className="px-2 py-4 text-center">
                    <p className="mb-2 text-[11.5px] text-rose-300">{error}</p>
                    <button
                      type="button"
                      onClick={load}
                      className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-slate-200 transition hover:bg-white/10"
                    >
                      Retry
                    </button>
                  </div>
                )}
                {maps && sorted.length === 0 && (
                  <p className="px-2 py-5 text-center text-[12px] text-slate-500">No maps yet.</p>
                )}
                {maps &&
                  sorted.map((m) => {
                    const current = m.id === mapId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => switchTo(m.id)}
                        title={current ? 'You are here' : `Open “${m.name || 'Untitled Story'}”`}
                        className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          current ? 'bg-violet-400/[0.13] text-violet-100' : 'text-slate-200 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                            current ? 'bg-violet-400/20 text-violet-200' : 'bg-white/5 text-slate-400'
                          }`}
                        >
                          <FolderOpen size={12} />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[12px] font-medium">
                          {m.name || 'Untitled Story'}
                        </span>
                        <span className="shrink-0 rounded-full bg-white/5 px-1.5 py-px text-[9.5px] font-semibold tabular-nums text-slate-400">
                          {m.nodeCount} cards
                        </span>
                        {current && <Check size={13} className="shrink-0 text-violet-300" />}
                      </button>
                    );
                  })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title="Switch between your maps"
          aria-expanded={open}
          className={`flex h-10 max-w-[240px] items-center gap-2 rounded-full border px-3 text-slate-200 shadow-xl backdrop-blur-md transition ${
            open
              ? 'border-violet-400/60 bg-violet-400/15'
              : 'border-white/10 bg-[#141126]/92 hover:border-white/30 hover:bg-[#1a1630]/92'
          }`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet-400/15 text-violet-200">
            <FolderOpen size={13} />
          </span>
          <span className="min-w-0 truncate text-[12px] font-semibold">{mapName || 'Maps'}</span>
          <ChevronUp size={14} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
    </>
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
      <MapSwitcher />
    </div>
  );
}

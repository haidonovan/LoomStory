'use client';

// ---------------------------------------------------------------------------
// TopBar — map name, autosave status and global actions.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import { BookOpenText, ChevronLeft, Download, History, Image as ImageIcon, Redo2, Sparkles, Undo2 } from 'lucide-react';
import { useStoryStore } from '@/lib/story/store';
import { RulesSheet } from './RulesSheet';
import { BackgroundSettings } from './BackgroundSettings';

function SaveBadge() {
  const status = useStoryStore((s) => s.saveStatus);
  const map = {
    idle: { dot: 'bg-slate-500', text: 'Synced' },
    dirty: { dot: 'bg-amber-400 animate-pulse', text: 'Unsaved' },
    saving: { dot: 'bg-sky-400 animate-pulse', text: 'Saving…' },
    saved: { dot: 'bg-emerald-400', text: 'Saved' },
    error: { dot: 'bg-rose-500', text: 'Save failed' },
  }[status];
  return (
    <span className="hidden items-center gap-1.5 text-[11px] text-slate-500 sm:flex" title="Your map saves automatically">
      <span className={`h-1.5 w-1.5 rounded-full ${map.dot}`} />
      {map.text}
    </span>
  );
}

export function TopBar({ onExit }: { onExit: () => void }) {
  const mapName = useStoryStore((s) => s.mapName);
  const renameMap = useStoryStore((s) => s.renameMap);
  const arrange = useStoryStore((s) => s.arrange);
  const flushSave = useStoryStore((s) => s.flushSave);
  const exportJson = useStoryStore((s) => s.exportJson);
  const undo = useStoryStore((s) => s.undo);
  const redo = useStoryStore((s) => s.redo);
  const historyOpen = useStoryStore((s) => s.historyOpen);
  const toggleHistory = useStoryStore((s) => s.toggleHistory);
  const canUndo = useStoryStore((s) => s.historyIndex > 0);
  const canRedo = useStoryStore((s) => s.historyIndex < s.history.length - 1);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [backgroundOpen, setBackgroundOpen] = useState(false);

  const exportFile = () => {
    flushSave();
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(mapName || 'story').replace(/[^\w-]+/g, '-').toLowerCase()}.storyloom.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  return (
    <div className="absolute inset-x-0 top-0 z-40 flex h-14 items-center gap-2 border-b border-white/5 bg-[#0b0913]/85 px-3 backdrop-blur-xl">
      <span
        title="Storyloom"
        className="mr-0.5 hidden h-7 w-7 shrink-0 select-none items-center justify-center rounded-lg bg-gradient-to-br from-violet-400 via-fuchsia-400 to-cyan-300 text-[13px] font-black text-[#0b0913] shadow-lg shadow-fuchsia-500/25 sm:flex"
      >
        S
      </span>
      <button
        type="button"
        onClick={onExit}
        title="Back to your library"
        className="flex h-9 items-center gap-1 rounded-xl px-2.5 text-slate-300 transition hover:bg-white/5 hover:text-white"
      >
        <ChevronLeft size={17} />
        <span className="hidden text-[13px] font-medium sm:block">Library</span>
      </button>
      <div className="h-6 w-px bg-white/10" />
      <input
        value={mapName}
        onChange={(e) => renameMap(e.target.value)}
        aria-label="Map name"
        className="w-32 min-w-0 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-[14px] font-semibold text-slate-100 outline-none transition hover:border-white/10 focus:border-violet-400/40 focus:bg-white/5 sm:w-52"
      />
      <SaveBadge />
      <div className="flex-1" />
      <button
        type="button"
        onClick={undo}
        disabled={!canUndo}
        title="Undo (Ctrl+Z)"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/30 hover:bg-white/10 disabled:opacity-25 disabled:hover:border-white/10 disabled:hover:bg-white/5"
      >
        <Undo2 size={14} />
      </button>
      <button
        type="button"
        onClick={redo}
        disabled={!canRedo}
        title="Redo (Ctrl+Shift+Z)"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/30 hover:bg-white/10 disabled:opacity-25 disabled:hover:border-white/10 disabled:hover:bg-white/5"
      >
        <Redo2 size={14} />
      </button>
      <button
        type="button"
        onClick={toggleHistory}
        title="Change history — click any change to inspect it"
        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
          historyOpen
            ? 'border-violet-400/60 bg-violet-400/20 text-violet-200'
            : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/30 hover:bg-white/10'
        }`}
      >
        <History size={14} />
      </button>
      <button
        type="button"
        onClick={arrange}
        title="Auto-arrange the whole tree"
        className="flex h-9 items-center gap-1.5 rounded-xl border border-violet-400/25 bg-violet-400/10 px-3 text-[12.5px] font-semibold text-violet-200 transition hover:border-violet-400/60 hover:bg-violet-400/20"
      >
        <Sparkles size={14} />
        <span className="hidden sm:block">Arrange</span>
      </button>
      <button
        type="button"
        onClick={() => setBackgroundOpen(true)}
        title="Change canvas background"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/30 hover:bg-white/10"
      >
        <ImageIcon size={14} />
      </button>
      <button
        type="button"
        onClick={() => setRulesOpen(true)}
        title="Open the Rule Book"
        className="flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-[12.5px] font-medium text-slate-200 transition hover:border-white/30 hover:bg-white/10"
      >
        <BookOpenText size={14} />
        <span className="hidden sm:block">Rules</span>
      </button>
      <button
        type="button"
        onClick={exportFile}
        title="Export as JSON"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/30 hover:bg-white/10"
      >
        <Download size={14} />
      </button>
      <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <BackgroundSettings open={backgroundOpen} onClose={() => setBackgroundOpen(false)} />
    </div>
  );
}

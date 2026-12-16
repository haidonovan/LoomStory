'use client';

// ---------------------------------------------------------------------------
// HomeView — the library: create, open, rename, import, delete mind maps.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpenText,
  Clock,
  FilePlus2,
  Network,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Feather,
  MousePointer2,
  Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { RulesSheet } from './RulesSheet';

interface MapMeta {
  id: string;
  name: string;
  nodeCount: number;
  updatedAt: string;
}

const CARD_GRADIENTS = [
  'from-violet-400/30 to-fuchsia-400/10',
  'from-cyan-300/25 to-teal-400/10',
  'from-amber-300/25 to-rose-400/10',
  'from-lime-300/25 to-emerald-400/10',
];

function timeAgo(iso: string): string {
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.floor(d / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function HomeView({ onOpen }: { onOpen: (id: string) => void }) {
  const [maps, setMaps] = useState<MapMeta[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [template, setTemplate] = useState<'story' | 'blank' | 'sanderson-prototype'>('story');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MapMeta | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/mindmaps');
      const j = await r.json();
      setMaps(j.maps ?? []);
    } catch {
      setMaps([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const r = await fetch('/api/mindmaps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim() || 'Untitled Story', template }),
      });
      const j = await r.json();
      if (j?.id) onOpen(j.id);
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (file: File) => {
    try {
      const text = await file.text();
      const obj = JSON.parse(text);
      const nodes = obj?.data?.nodes ?? obj?.nodes;
      if (!Array.isArray(nodes) || nodes.length === 0) {
        throw new Error('No nodes found in this file.');
      }
      const r = await fetch('/api/mindmaps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: (obj?.name ?? file.name.replace(/\.(json|canvas)$/i, '')).slice(0, 120),
          data: { nodes, viewport: obj?.data?.viewport ?? obj?.viewport ?? null },
        }),
      });
      const j = await r.json();
      if (j?.id) onOpen(j.id);
    } catch (e) {
      alert(`Import failed: ${(e as Error).message}`);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await fetch(`/api/mindmaps/${pendingDelete.id}`, { method: 'DELETE' });
    setPendingDelete(null);
    void load();
  };

  const saveRename = async () => {
    if (!renaming) return;
    await fetch(`/api/mindmaps/${renaming.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: renaming.name.trim() || 'Untitled Story' }),
    });
    setRenaming(null);
    void load();
  };

  return (
    <div className="story-scroll h-full overflow-y-auto">
      {/* aurora */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div
          className="aurora-blob absolute -left-44 -top-44 h-[560px] w-[560px] rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(167,139,250,.55), transparent 65%)' }}
        />
        <div
          className="aurora-blob absolute -right-40 top-24 h-[520px] w-[520px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(34,211,238,.5), transparent 65%)' }}
        />
        <div
          className="aurora-blob absolute bottom-[-180px] left-[30%] h-[520px] w-[520px] rounded-full opacity-[0.16] blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(251,113,133,.5), transparent 65%)' }}
        />
      </div>

      <main className="relative mx-auto w-full max-w-5xl px-5 pb-20 pt-14 sm:px-8">
        <header className="mb-12 text-center">
          <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-200">
            <Feather size={12} /> For novelists
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_0_28px_rgba(167,139,250,0.35)] sm:text-5xl">
            Story
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-cyan-300 bg-clip-text text-transparent">
              loom
            </span>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-slate-400">
            Rule-tree mind maps for your novel. Every level follows your writing rules —
            Situation → Desire → Conflict → Change → Result — and the whole map re-arranges itself,
            beautifully, every time it grows.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Button
              onClick={() => {
                setNewName('');
                setCreating(true);
              }}
              size="lg"
              className="h-11 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 text-[14px] font-semibold text-white shadow-lg shadow-violet-500/25 hover:from-violet-400 hover:to-fuchsia-400"
            >
              <Plus size={16} className="mr-1.5" /> New mind map
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => fileRef.current?.click()}
              className="h-11 rounded-xl border-white/15 bg-white/5 px-4 text-[13.5px] text-slate-200 hover:border-white/35 hover:bg-white/10"
            >
              <Upload size={15} className="mr-1.5" /> Import JSON
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setRulesOpen(true)}
              className="h-11 rounded-xl border-white/15 bg-white/5 px-4 text-[13.5px] text-slate-200 hover:border-white/35 hover:bg-white/10"
            >
              <BookOpenText size={15} className="mr-1.5" /> Rule book
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.canvas,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importFile(f);
                e.target.value = '';
              }}
            />
          </div>
        </header>

        {/* feature strip */}
        <section className="mb-12 grid gap-3 sm:grid-cols-3" aria-label="Features">
          {[
            {
              icon: Network,
              title: 'A tree that follows the rules',
              body: 'Series → Arc → three Acts → Chapters → Big P → beats. Add a child and the engine attaches the right 5 beats automatically.',
              color: '#a78bfa',
            },
            {
              icon: Layers,
              title: 'Auto-arranging, never messy',
              body: 'Expand anything and the map re-flows into a tidy tree — no overlapping cards, no stacked labels, ever.',
              color: '#22d3ee',
            },
            {
              icon: MousePointer2,
              title: 'Pan, zoom, write in style',
              body: 'Free pan and zoom anywhere. Rich text with bold / italic / underline / highlight, custom card colors and status dots.',
              color: '#fb7185',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.06]"
            >
              <span
                className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-xl"
                style={{ background: `${f.color}1c`, color: f.color }}
              >
                <f.icon size={16} />
              </span>
              <h3 className="mb-1 text-[13.5px] font-bold text-white">{f.title}</h3>
              <p className="text-[12.5px] leading-relaxed text-slate-400">{f.body}</p>
            </div>
          ))}
        </section>

        {/* maps */}
        <section aria-label="Your mind maps">
          <div className="mb-4 flex items-center gap-2">
            <h2 className="text-[16px] font-bold text-white">Your mind maps</h2>
            {maps && <span className="text-[12px] text-slate-500">· {maps.length}</span>}
            <div className="flex-1" />
            <button
              type="button"
              onClick={() => {
                setNewName('');
                setCreating(true);
              }}
              className="flex items-center gap-1 text-[12.5px] font-medium text-violet-300 transition hover:text-violet-200"
            >
              <Plus size={14} /> new
            </button>
          </div>

          {maps === null ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[148px] animate-pulse rounded-2xl border border-white/10 bg-white/5" />
              ))}
            </div>
          ) : maps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-10 text-center">
              <Sparkles className="mx-auto mb-2 text-violet-300" size={22} />
              <p className="mb-1 text-[14px] font-semibold text-white">No maps yet</p>
              <p className="text-[12.5px] text-slate-400">Create your first story tree above.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {maps.map((m, i) => (
                <article
                  key={m.id}
                  className="group relative cursor-pointer rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.07] hover:shadow-xl hover:shadow-violet-500/10"
                  onClick={() => onOpen(m.id)}
                >
                  <div
                    className={`mb-3 flex h-[64px] items-center justify-center rounded-xl bg-gradient-to-br ${CARD_GRADIENTS[i % CARD_GRADIENTS.length]} transition-transform duration-300 group-hover:scale-[1.02]`}
                  >
                    <Network size={26} className="text-white/85" strokeWidth={1.6} />
                  </div>
                  <h3 className="mb-1 truncate pr-14 text-[14.5px] font-bold text-white">{m.name}</h3>
                  <p className="flex items-center gap-1 text-[11.5px] text-slate-500">
                    <Layers size={11} /> {m.nodeCount} cards
                    <span className="mx-0.5">·</span>
                    <Clock size={11} /> {timeAgo(m.updatedAt)}
                  </p>
                  <div className="absolute right-3 top-3 flex gap-1 opacity-0 transition group-hover:opacity-100">
                    <button
                      type="button"
                      title="Rename"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenaming({ id: m.id, name: m.name });
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#181430]/90 text-slate-300 transition hover:text-white"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingDelete(m);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#181430]/90 text-slate-400 transition hover:border-rose-400/50 hover:text-rose-300"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* new map dialog */}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="border-white/10 bg-[#12101f] text-slate-100 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">New mind map</DialogTitle>
            <DialogDescription className="text-slate-400">
              Pick a starting point — you can rename it any time.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. The Ashfall Chronicles"
            className="border-white/15 bg-white/5 text-slate-100 placeholder:text-slate-500 focus-visible:ring-violet-400/50"
            onKeyDown={(e) => e.key === 'Enter' && !busy && void create()}
          />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(
              [
                {
                  key: 'story' as const,
                  icon: Network,
                  title: 'Story Tree',
                  body: 'A sample story with 3 Arcs, 3 Acts in each, chapters and a worked-out Big P with beats.',
                },
                {
                  key: 'blank' as const,
                  icon: FilePlus2,
                  title: 'Blank',
                  body: 'Just a Series card. Grow the tree level by level with the + button.',
                },
                {
                  key: 'sanderson-prototype' as const,
                  icon: Sparkles,
                  title: 'Lecture 3 Prototype',
                  body: 'A separate three-Act story map with one clear lesson on each step.',
                },
              ]
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTemplate(t.key)}
                className={`rounded-xl border p-3 text-left transition ${
                  template === t.key
                    ? 'border-violet-400/60 bg-violet-400/10'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <t.icon size={16} className={template === t.key ? 'text-violet-300' : 'text-slate-400'} />
                <p className="mt-1.5 text-[13px] font-bold text-white">{t.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{t.body}</p>
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button
              onClick={() => void create()}
              disabled={busy}
              className="rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 font-semibold text-white hover:from-violet-400 hover:to-fuchsia-400"
            >
              {busy ? 'Creating…' : 'Create & open'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* rename dialog */}
      <Dialog open={!!renaming} onOpenChange={(v) => !v && setRenaming(null)}>
        <DialogContent className="border-white/10 bg-[#12101f] text-slate-100 sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-white">Rename map</DialogTitle>
          </DialogHeader>
          <Input
            value={renaming?.name ?? ''}
            onChange={(e) => setRenaming((r) => (r ? { ...r, name: e.target.value } : r))}
            className="border-white/15 bg-white/5 text-slate-100"
            onKeyDown={(e) => e.key === 'Enter' && void saveRename()}
          />
          <DialogFooter>
            <Button onClick={() => void saveRename()} className="rounded-xl bg-violet-500 font-semibold text-white hover:bg-violet-400">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* delete confirm */}
      <AlertDialog open={!!pendingDelete} onOpenChange={(v) => !v && setPendingDelete(null)}>
        <AlertDialogContent className="border-white/10 bg-[#12101f] text-slate-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete “{pendingDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              This removes the whole mind map and its {pendingDelete?.nodeCount ?? 0} cards. This cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/15 bg-white/5 text-slate-200 hover:bg-white/10">
              Keep it
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void confirmDelete()}
              className="bg-rose-500 text-white hover:bg-rose-400"
            >
              Delete map
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}

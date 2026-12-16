'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Link2, Trash2, Upload, Video, X } from 'lucide-react';
import { useStoryStore } from '@/lib/story/store';

export function BackgroundSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const background = useStoryStore((s) => s.canvasBackground);
  const setCanvasBackground = useStoryStore((s) => s.setCanvasBackground);
  const fileInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [urlKind, setUrlKind] = useState<'image' | 'video'>(background?.kind ?? 'image');
  const [error, setError] = useState('');
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    setPreviewError('');
  }, [background?.src]);

  if (!open) return null;

  const applyUrl = () => {
    const src = url.trim();
    if (!src) return;
    if (!/^(https?:\/\/|\/)/i.test(src)) {
      setError('Use an image or video URL starting with http://, https://, or /.');
      return;
    }
    setError('');
    setCanvasBackground({
      src,
      kind: urlKind,
      name: src.split('/').filter(Boolean).slice(-1)[0] ?? src,
      dim: background?.dim ?? 0.22,
    });
    setUrl('');
  };

  const chooseFile = (file?: File) => {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    const fileKind = file.type.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v'].includes(extension ?? '')
      ? 'video'
      : file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp'].includes(extension ?? '')
        ? 'image'
        : null;
    if (!fileKind) {
      setError('Choose an image or video file.');
      return;
    }
    setError('');
    setCanvasBackground({
      src: URL.createObjectURL(file),
      kind: fileKind,
      name: file.name,
      dim: background?.dim ?? 0.22,
    });
    if (fileInput.current) fileInput.current.value = '';
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="canvas-background-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141126] p-5 text-slate-100 shadow-2xl"
      >
        <header className="mb-5 flex items-start gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-400/15 text-violet-200"><ImageIcon size={17} /></span>
          <div className="min-w-0 flex-1">
            <h2 id="canvas-background-title" className="text-[15px] font-semibold">Canvas background</h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">Choose an image or looping video. It fills the screen behind your story nodes.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close background settings" className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"><X size={15} /></button>
        </header>

        <div className="space-y-4">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-300/25 bg-violet-400/10 px-3 py-3 text-[12px] font-medium text-violet-100 transition hover:bg-violet-400/20 disabled:opacity-60"
          >
            <Upload size={15} />
            Choose image or video file
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(e) => chooseFile(e.target.files?.[0])}
          />

          <div className="flex items-center gap-3 text-[9px] uppercase tracking-[0.16em] text-slate-500"><span className="h-px flex-1 bg-white/10" />or use a URL<span className="h-px flex-1 bg-white/10" /></div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setUrlKind('image')} className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[10px] ${urlKind === 'image' ? 'border-violet-300/40 bg-violet-400/15 text-violet-100' : 'border-white/10 text-slate-400 hover:bg-white/5'}`}><ImageIcon size={12} />Image</button>
            <button type="button" onClick={() => setUrlKind('video')} className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[10px] ${urlKind === 'video' ? 'border-violet-300/40 bg-violet-400/15 text-violet-100' : 'border-white/10 text-slate-400 hover:bg-white/5'}`}><Video size={12} />Video</button>
          </div>
          <div className="flex gap-2">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') applyUrl(); }}
              placeholder={urlKind === 'image' ? 'Paste a direct image address' : 'Paste a direct video address'}
              aria-label="Background image or video URL"
              className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-3 text-[11px] text-slate-100 outline-none placeholder:text-slate-500 focus:border-violet-400/60"
            />
            <button type="button" onClick={applyUrl} disabled={!url.trim()} aria-label="Use background URL" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/15 disabled:opacity-40"><Link2 size={14} /></button>
          </div>

          {background && (
            <>
              <div className="relative h-36 overflow-hidden rounded-xl border border-white/10 bg-black/30">
                {background.kind === 'video' ? (
                  <video
                    key={background.src}
                    src={background.src}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="h-full w-full object-cover"
                    onError={() => setPreviewError('This video could not load. Use a direct video file address or choose a local file.')}
                    onLoadedData={() => setPreviewError('')}
                  />
                ) : (
                  <img
                    key={background.src}
                    src={background.src}
                    alt="Canvas background preview"
                    className="h-full w-full object-cover"
                    onError={() => setPreviewError('This image could not load. Use a direct image file address or choose a local file.')}
                    onLoad={() => setPreviewError('')}
                  />
                )}
                <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-1 text-[9px] text-white/80">Canvas preview</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-2 text-[10px] text-slate-300">
                {background.kind === 'video' ? <Video size={13} /> : <ImageIcon size={13} />}
                <span className="min-w-0 flex-1 truncate">{background.name || background.src}</span>
                <button type="button" onClick={() => setCanvasBackground(null)} title="Restore the default background" aria-label="Remove background" className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 size={12} /></button>
              </div>
              <label className="block text-[10px] text-slate-400">
                Darken background <span className="float-right tabular-nums">{Math.round((background.dim ?? 0.22) * 100)}%</span>
                <input type="range" min="0" max="0.7" step="0.02" value={background.dim ?? 0.22} onChange={(e) => setCanvasBackground({ ...background, dim: Number(e.target.value) })} className="mt-2 block w-full accent-violet-400" />
              </label>
              {previewError && <p role="alert" className="text-[11px] text-rose-300">{previewError}</p>}
            </>
          )}

          {error && <p role="alert" className="text-[11px] text-rose-300">{error}</p>}
          <p className="text-[9px] leading-relaxed text-slate-500">For URLs, paste the direct image or video file address (a webpage link will not work). Image and video URLs are remembered for this map on this device, even after you close the tab; uploaded files last for this session only. Video plays muted behind the nodes.</p>
        </div>

        <footer className="mt-5 flex justify-end">
          <button type="button" onClick={onClose} className="flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-[11px] font-medium text-slate-200 transition hover:bg-white/15"><Check size={13} />Done</button>
        </footer>
      </section>
    </div>
  );
}

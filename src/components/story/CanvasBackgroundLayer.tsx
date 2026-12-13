'use client';

import { useEffect } from 'react';
import { useStoryStore } from '@/lib/story/store';

export function CanvasBackgroundLayer() {
  const background = useStoryStore((s) => s.canvasBackground);
  const src = background?.src;
  useEffect(() => () => {
    if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
  }, [src]);

  if (!background?.src) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
      {background.kind === 'video' ? (
        <video
          key={background.src}
          src={background.src}
          autoPlay
          muted
          loop
          playsInline
          className="h-full w-full object-cover"
        />
      ) : (
        <img src={background.src} alt="" className="h-full w-full object-cover" />
      )}
      <div className="absolute inset-0" style={{ background: `rgba(7, 6, 18, ${background.dim ?? 0.22})` }} />
    </div>
  );
}

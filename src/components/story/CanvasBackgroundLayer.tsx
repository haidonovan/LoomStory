'use client';

import { useEffect, useState } from 'react';
import { useStoryStore } from '@/lib/story/store';

export function CanvasBackgroundLayer() {
  const background = useStoryStore((s) => s.canvasBackground);
  const src = background?.src;
  const [failed, setFailed] = useState(false);

  // a new src may load fine even if the previous one failed
  useEffect(() => {
    setFailed(false);
  }, [src]);

  // release local-file blob URLs when replaced or when the editor unmounts
  useEffect(() => () => {
    if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
  }, [src]);

  if (!background?.src) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
      {failed ? (
        <div className="h-full w-full bg-[radial-gradient(120%_100%_at_50%_0%,#1b1440_0%,#0b0913_60%)]" />
      ) : background.kind === 'video' ? (
        <video
          key={background.src}
          src={background.src}
          autoPlay
          muted
          loop
          playsInline
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <img
          key={background.src}
          src={background.src}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
      <div className="absolute inset-0" style={{ background: `rgba(7, 6, 18, ${background.dim ?? 0.22})` }} />
    </div>
  );
}

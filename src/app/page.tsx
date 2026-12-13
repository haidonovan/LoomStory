'use client';

// ---------------------------------------------------------------------------
// Storyloom — single-page app: library <-> editor, switched client-side.
// Deep links: #/map/<id>  (hydration-safe via useSyncExternalStore)
// ---------------------------------------------------------------------------

import { useCallback, useSyncExternalStore } from 'react';
import { HomeView } from '@/components/story/HomeView';
import { EditorView } from '@/components/story/EditorView';

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener('hashchange', cb);
  window.addEventListener('popstate', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('hashchange', cb);
    window.removeEventListener('popstate', cb);
  };
}

function parseHash(): string | null {
  const m = window.location.hash.match(/#\/map\/([\w-]+)/);
  return m ? m[1] : null;
}

function notify() {
  for (const l of listeners) l();
}

export default function Page() {
  const mapId = useSyncExternalStore(
    subscribe,
    () => parseHash(),
    () => null, // server snapshot: the home view
  );

  const openMap = useCallback((id: string) => {
    window.location.hash = `#/map/${id}`;
    notify();
  }, []);

  const exitMap = useCallback(() => {
    window.history.pushState(null, '', window.location.pathname + window.location.search);
    notify();
  }, []);

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#0b0913] text-slate-100 antialiased">
      {mapId ? (
        <EditorView key={mapId} mapId={mapId} onExit={exitMap} />
      ) : (
        <HomeView onOpen={openMap} />
      )}
    </div>
  );
}

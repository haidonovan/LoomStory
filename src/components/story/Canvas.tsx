'use client';

// ---------------------------------------------------------------------------
// Canvas — the infinite pannable / zoomable board wired to the story store.
// ---------------------------------------------------------------------------

import { useEffect } from 'react';
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeChange,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react';
import { useStoryStore, type StoryRFNode } from '@/lib/story/store';
import { StoryNodeCard } from './StoryNodeCard';

const nodeTypes = { story: StoryNodeCard } as unknown as NodeTypes;

const MINIMAP_COLORS: Record<string, string> = {
  series: '#a78bfa',
  arc: '#e879f9',
  act: '#2dd4bf',
  chapter: '#a3e635',
  bigp: '#fbbf24',
  smallp: '#fb7185',
  situation: '#38bdf8',
  desire: '#fbbf24',
  conflict: '#f87171',
  change: '#c084fc',
  result: '#34d399',
  label: '#94a3b8',
  guidance: '#f8fafc',
};

function StoryMiniMap() {
  const nodeColor = (n: Node) => {
    const d = n.data as { node?: { color?: string | null; type?: string; labelKind?: string } } | undefined;
    const s = d?.node;
    if (!s) return '#334155';
    if (s.color) return s.color;
    return MINIMAP_COLORS[s.labelKind ?? s.type ?? 'label'] ?? '#334155';
  };
  return (
    <MiniMap
      pannable
      zoomable
      nodeColor={nodeColor}
      nodeStrokeWidth={0}
      maskColor="rgba(8,6,20,0.78)"
      bgColor="rgba(13,10,24,0.92)"
      style={{
        width: 176,
        height: 120,
        borderRadius: 14,
        border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 12px 40px rgba(0,0,0,.45)',
      }}
    />
  );
}

function FlowInner() {
  const nodes = useStoryStore((s) => s.nodes);
  const edges = useStoryStore((s) => s.edges);
  const minimapOpen = useStoryStore((s) => s.minimapOpen);
  const toggleMinimap = useStoryStore((s) => s.toggleMinimap);
  const zoom = useStoryStore((s) => s.zoom);
  const handleNodeChanges = useStoryStore((s) => s.handleNodeChanges);
  const select = useStoryStore((s) => s.select);
  const setViewport = useStoryStore((s) => s.setViewport);
  const setZoom = useStoryStore((s) => s.setZoom);
  const setRfInstance = useStoryStore((s) => s.setRfInstance);
  const afterInit = useStoryStore((s) => s.afterInit);
  const fitView = useStoryStore((s) => s.fitView);
  const zoomBy = useStoryStore((s) => s.zoomBy);
  const rf = useReactFlow();

  useEffect(() => {
    setRfInstance(rf);
    afterInit();
  }, [rf]);

  return (
    <ReactFlow<StoryRFNode>
      nodes={nodes}
      edges={edges as Edge[]}
      nodeTypes={nodeTypes}
      onNodesChange={(changeset) => handleNodeChanges(changeset.toArray() as NodeChange[])}
      onPaneClick={() => select(null)}
      onMove={(_, vp) => setZoom(vp.zoom)}
      onMoveEnd={(_, vp) => setViewport(vp)}
      nodesDraggable={false}
      nodesConnectable={false}
      edgesFocusable={false}
      minZoom={0.06}
      maxZoom={2.4}
      proOptions={{ hideAttribution: true }}
      defaultEdgeOptions={{ type: 'default' }}
      className="story-flow"
      style={{ background: 'transparent' }}
    >
      <Background
        id="dots"
        variant={BackgroundVariant.Dots}
        gap={26}
        size={1.4}
        color="rgba(167,139,250,0.22)"
        bgColor="transparent"
      />
      {minimapOpen && (
        <div className="absolute bottom-[72px] right-4 z-10">
          <StoryMiniMap />
        </div>
      )}
      <div className="absolute bottom-4 right-4 z-10 flex items-center gap-0.5 rounded-full border border-white/10 bg-[#141126]/90 p-1 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.25)}
          title="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Minus size={15} />
        </button>
        <span className="w-10 text-center text-[11px] font-semibold tabular-nums text-slate-400">
          {Math.round((Number.isFinite(zoom) && zoom > 0 ? zoom : 1) * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.25)}
          title="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Plus size={15} />
        </button>
        <div className="h-5 w-px bg-white/10" />
        <button
          type="button"
          onClick={fitView}
          title="Fit the whole map (F)"
          className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Maximize2 size={14} />
        </button>
        <button
          type="button"
          onClick={toggleMinimap}
          title="Toggle minimap"
          className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/10 ${
            minimapOpen ? 'text-violet-300' : 'text-slate-300'
          }`}
        >
          <MapIcon size={14} />
        </button>
      </div>
    </ReactFlow>
  );
}

export function Canvas() {
  return (
    <ReactFlowProvider>
      <FlowInner />
    </ReactFlowProvider>
  );
}

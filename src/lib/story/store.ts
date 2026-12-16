'use client'

// ---------------------------------------------------------------------------
// The editor store. Owns the canonical tree data, the React Flow node/edge
// lists, the animated tidy-layout, selection/editing state and autosave.
// ---------------------------------------------------------------------------

import { create } from 'zustand';
import {
  Position,
  type Edge,
  type Node,
  type NodeChange,
  type ReactFlowInstance,
  type Viewport,
} from '@xyflow/react';
import { computeLayout, countDescendants, subtreeIds, type XY } from './layout';
import {
  cycleStatus,
  planAddChild,
  siblingsOf,
} from './tree';
import {
  HISTORY_LIMIT,
  describeNode,
  type HistoryEntry,
  type HistoryKind,
} from './history';
import {
  CHILD_TYPE,
  NODE_WIDTH,
  STATUS_META,
  TYPE_NAME,
  genId,
  isPType,
  nodeColor,
  type MindmapData,
  type CanvasBackground,
  type NodeStatus,
  type StoryNode,
} from './types';

export interface StoryRFData extends Record<string, unknown> {
  node: StoryNode;
  isRoot: boolean;
  childCount: number;
  descCount: number;
  editing: boolean;
  selected: boolean;
}

export type StoryRFNode = Node<StoryRFData, 'story'>;

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

interface StoryState {
  mapId: string;
  mapName: string;
  canvasBackground: CanvasBackground | null;
  data: Record<string, StoryNode>;
  rootId: string | null;
  nodes: StoryRFNode[];
  edges: Edge[];
  selectedId: string | null;
  guidanceNodeIds: string[];
  editingId: string | null;
  saveStatus: SaveStatus;
  minimapOpen: boolean;
  zoom: number;
  /** Change log — entries[historyIndex].after is the live data. */
  history: HistoryEntry[];
  historyIndex: number;
  historyOpen: boolean;

  undo: () => void;
  redo: () => void;
  jumpHistory: (index: number) => void;
  toggleHistory: () => void;

  loadMap: (map: { id: string; name: string; data: MindmapData }) => void;
  reset: () => void;
  setRfInstance: (rf: ReactFlowInstance) => void;
  afterInit: () => void;
  handleNodeChanges: (changes: NodeChange[]) => void;
  setViewport: (vp: Viewport) => void;
  setZoom: (z: number) => void;
  toggleMinimap: () => void;
  setCanvasBackground: (background: CanvasBackground | null) => void;

  select: (id: string | null) => void;
  toggleNodeGuidance: (id: string) => void;
  startEdit: (id: string | null) => void;
  commitEdit: (id: string, text: string) => void;
  addChild: (parentId: string) => void;
  deleteNode: (id: string) => void;
  toggleCollapse: (id: string) => void;
  patchNode: (id: string, patch: Partial<StoryNode>) => void;
  bumpStatus: (id: string) => NodeStatus;
  renameMap: (name: string) => void;
  arrange: () => void;
  fitView: () => void;
  zoomBy: (factor: number) => void;
  focusNode: (id: string) => void;
  flushSave: () => void;
  exportJson: () => string;
}

// ----- non-reactive module state -------------------------------------------
let heights: Record<string, number> = {};
let currentPos: Record<string, XY> = {};
let raf = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let measureTimer: ReturnType<typeof setTimeout> | null = null;
let fitTimer: ReturnType<typeof setTimeout> | null = null;
let rfRef: ReactFlowInstance | null = null;
let viewportRef: Viewport | null = null;
let didInitFit = false;

function fitSoon(duration = 550) {
  if (fitTimer) clearTimeout(fitTimer);
  fitTimer = setTimeout(() => {
    try {
      rfRef?.fitView({ duration, padding: 0.16, maxZoom: 1.05 });
    } catch {
      /* noop */
    }
  }, 70);
}

function dataWithGuidance(
  data: Record<string, StoryNode>,
  guidanceNodeIds: string[] = [],
): Record<string, StoryNode> {
  const storyData = Object.fromEntries(
    Object.entries(data).filter(([, node]) => node.type !== 'guidance'),
  );
  const rendered = { ...storyData };
  for (const ownerId of guidanceNodeIds) {
    const owner = storyData[ownerId];
    if (!owner?.prototype) continue;
    const siblingOrder = Object.values(storyData)
      .filter((node) => node.parentId === owner.id)
      .reduce((max, node) => Math.max(max, node.order), -1);
    const id = `guidance-${owner.id}`;
    const noteText = [
      owner.goal,
      owner.condition,
      owner.guidanceNotes,
      ...(owner.checklist ?? []).map((item) => item.text),
    ].filter(Boolean).join('\n');
    rendered[id] = {
      id,
      parentId: owner.id,
      type: 'guidance',
      text: noteText,
      prototype: true,
      goal: owner.goal,
      goalChecked: owner.goalChecked,
      condition: owner.condition,
      conditionChecks: owner.conditionChecks,
      guidanceNotes: owner.guidanceNotes,
      checklist: owner.checklist,
      order: siblingOrder + 1,
      collapsed: false,
      status: 'idea',
    };
  }
  return rendered;
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

// ----- canvas background persistence (per map, per device) ------------------

const bgKey = (mapId: string) => `storyloom:bg:${mapId}`;

function readStoredBackground(mapId: string): CanvasBackground | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(bgKey(mapId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CanvasBackground;
    if (!parsed || typeof parsed.src !== 'string' || !parsed.src) return null;
    // blob: URLs only live for the current tab session — never restore them.
    if (parsed.src.startsWith('blob:')) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredBackground(mapId: string, bg: CanvasBackground | null) {
  try {
    if (typeof window === 'undefined') return;
    const key = bgKey(mapId);
    if (!bg || bg.src.startsWith('blob:')) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(bg));
  } catch {
    /* private mode / quota — ignore */
  }
}

export const useStoryStore = create<StoryState>((set, get) => {
  // ----- layout + render pipeline -------------------------------------------

  const pushNodes = () => {
    const { data, rootId, selectedId, editingId, guidanceNodeIds } = get();
    if (!rootId) return;
    const renderData = dataWithGuidance(data, guidanceNodeIds);

    // children map + visibility walk
    const childrenMap = new Map<string, StoryNode[]>();
    for (const n of Object.values(renderData)) {
      if (!n.parentId) continue;
      const arr = childrenMap.get(n.parentId);
      if (arr) arr.push(n);
      else childrenMap.set(n.parentId, [n]);
    }
    for (const arr of childrenMap.values()) arr.sort((a, b) => a.order - b.order);

    const descCache = new Map<string, number>();
    const descOf = (id: string): number => {
      const c = descCache.get(id);
      if (c !== undefined) return c;
      let count = 0;
      for (const k of childrenMap.get(id) ?? []) {
        if (k.type !== 'guidance') count += 1 + descOf(k.id);
      }
      descCache.set(id, count);
      return count;
    };

    const nodes: StoryRFNode[] = [];
    const edges: Edge[] = [];
    const stack: string[] = rootId in data ? [rootId] : [];
    const seen = new Set<string>();
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const n = renderData[id];
      if (!n) continue;
      const kids = childrenMap.get(id) ?? [];
      const showKids = !n.collapsed;
      nodes.push({
        id,
        type: 'story',
        position: currentPos[id] ?? { x: 0, y: 0 },
        width: NODE_WIDTH[n.type],
        draggable: false,
        selectable: n.type !== 'guidance',
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        selected: id === selectedId,
        data: {
          node: n,
          isRoot: id === rootId,
          childCount: kids.filter((kid) => kid.type !== 'guidance').length,
          descCount: descOf(id),
          editing: id === editingId,
          selected: id === selectedId,
        },
      });
      if (showKids) {
        for (const k of kids) {
          if (currentPos[k.id]) stack.push(k.id);
          const color = nodeColor(k);
          edges.push({
            id: `e-${id}-${k.id}`,
            source: id,
            target: k.id,
            type: 'default',
            className: 'story-edge',
            style: { stroke: color, strokeWidth: 2, strokeOpacity: 0.72 },
          });
        }
      }
    }
    set({ nodes, edges });
  };

  const relayout = (opts: { animate?: boolean; fit?: boolean } = {}) => {
    const { data, guidanceNodeIds } = get();
    const result = computeLayout(dataWithGuidance(data, guidanceNodeIds), heights);
    const target = result.positions;
    if (Object.keys(target).length === 0) {
      currentPos = {};
      pushNodes();
      return;
    }

    const finish = () => {
      currentPos = target;
      pushNodes();
      if (opts.fit) fitSoon();
    };

    const animate = opts.animate !== false && Object.keys(currentPos).length > 0;
    if (!animate || Object.keys(target).length > 260) {
      finish();
      return;
    }

    cancelAnimationFrame(raf);
    const start: Record<string, XY> = { ...currentPos };
    // brand-new nodes grow out of their parent's position
    for (const id in target) {
      if (!(id in start)) {
        const pid = data[id]?.parentId;
        start[id] = (pid && start[pid]) || target[id];
      }
    }
    const t0 = performance.now();
    const D = 460;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / D);
      const e = easeOutCubic(t);
      const cur: Record<string, XY> = {};
      for (const id in target) {
        const s = start[id] ?? target[id];
        const tt = target[id];
        cur[id] = { x: s.x + (tt.x - s.x) * e, y: s.y + (tt.y - s.y) * e };
      }
      currentPos = cur;
      pushNodes();
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        finish();
      }
    };
    raf = requestAnimationFrame(step);
  };

  const scheduleSave = () => {
    set({ saveStatus: 'dirty' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => get().flushSave(), 900);
  };

  // ----- undo / redo (snapshot history) -------------------------------------

  /** Append a change entry, dropping any redoable future beyond the cursor. */
  const pushHistory = (
    kind: HistoryKind,
    action: string,
    detail: string,
    nodeIds: string[],
    before: Record<string, StoryNode>,
    after: Record<string, StoryNode>,
    nameBefore?: string,
  ) => {
    const { history, historyIndex, mapName } = get();
    const trimmed = history.slice(0, historyIndex + 1);
    const entry: HistoryEntry = {
      id: genId(),
      kind,
      action,
      detail,
      nodeIds,
      before,
      after,
      name: mapName,
      nameBefore,
      at: Date.now(),
    };
    let next = [...trimmed, entry];
    let idx = next.length - 1;
    if (next.length > HISTORY_LIMIT) {
      next = next.slice(next.length - HISTORY_LIMIT);
      idx = next.length - 1;
    }
    set({ history: next, historyIndex: idx });
  };

  /** Time-travel: make entries[idx].after the live state again. */
  const restoreAt = (idx: number) => {
    const { history, historyIndex, selectedId } = get();
    const e = history[idx];
    if (!e || idx === historyIndex) return;
    set({
      data: e.after,
      mapName: e.name,
      historyIndex: idx,
      selectedId: selectedId && selectedId in e.after ? selectedId : null,
      editingId: null,
    });
    scheduleSave();
    relayout({ animate: true });
  };

  // ----- store ---------------------------------------------------------------

  return {
    mapId: '',
    mapName: '',
    canvasBackground: null,
    data: {},
    rootId: null,
    nodes: [],
    edges: [],
    selectedId: null,
    guidanceNodeIds: [],
    editingId: null,
    saveStatus: 'idle',
    minimapOpen: true,
    zoom: 1,
    history: [],
    historyIndex: 0,
    historyOpen: false,

    loadMap: (map) => {
      cancelAnimationFrame(raf);
      heights = {};
      currentPos = {};
      viewportRef = map.data?.viewport ?? null;
      didInitFit = false;
      const data: Record<string, StoryNode> = {};
      for (const n of map.data?.nodes ?? []) data[n.id] = n;
      const root = Object.values(data).find((n) => n.parentId === null) ?? null;
      set({
        mapId: map.id,
        mapName: map.name,
        canvasBackground: readStoredBackground(map.id),
        data,
        rootId: root?.id ?? null,
        selectedId: null,
        guidanceNodeIds: [],
        editingId: null,
        saveStatus: 'idle',
        nodes: [],
        edges: [],
        history: [
          {
            id: genId(),
            kind: 'load',
            action: 'Opened map',
            detail: map.name,
            nodeIds: [],
            before: {},
            after: data,
            name: map.name,
            at: Date.now(),
          },
        ],
        historyIndex: 0,
      });
      relayout({ animate: false });
    },

    reset: () => {
      cancelAnimationFrame(raf);
      if (saveTimer) clearTimeout(saveTimer);
      if (measureTimer) clearTimeout(measureTimer);
      if (fitTimer) clearTimeout(fitTimer);
      rfRef = null;
      heights = {};
      currentPos = {};
      viewportRef = null;
      didInitFit = false;
      set({
        mapId: '',
        mapName: '',
        canvasBackground: null,
        data: {},
        rootId: null,
        nodes: [],
        edges: [],
        selectedId: null,
        guidanceNodeIds: [],
        editingId: null,
        saveStatus: 'idle',
        zoom: 1,
        history: [],
        historyIndex: 0,
        historyOpen: false,
      });
    },

    setRfInstance: (rf) => {
      rfRef = rf;
    },

    afterInit: () => {
      if (didInitFit) return;
      didInitFit = true;
      const vp = viewportRef;
      if (vp && vp.zoom > 0) {
        setTimeout(() => {
          try {
            rfRef?.setViewport(vp);
          } catch {
            /* noop */
          }
        }, 60);
      } else {
        setTimeout(() => {
          try {
            rfRef?.fitView({ duration: 650, padding: 0.18, maxZoom: 1 });
          } catch {
            /* noop */
          }
        }, 240);
        // second pass once real card sizes have been measured
        setTimeout(() => {
          try {
            rfRef?.fitView({ duration: 550, padding: 0.18, maxZoom: 1 });
          } catch {
            /* noop */
          }
        }, 820);
      }
    },

    handleNodeChanges: (changes) => {
      let measured = false;
      let selected: string | null | undefined;
      for (const ch of changes) {
        if (ch.type === 'dimensions') {
          const d = (ch as { dimensions?: { width?: number; height?: number } }).dimensions;
          const h = d?.height;
          if (h && Math.abs((heights[ch.id] ?? -1) - h) > 2) {
            heights[ch.id] = h;
            measured = true;
          }
        } else if (ch.type === 'select' && 'selected' in ch) {
          if (ch.selected) selected = ch.id;
          else if (selected === undefined) selected = null;
        }
      }
      if (selected !== undefined) get().select(selected);
      if (measured) {
        if (measureTimer) clearTimeout(measureTimer);
        measureTimer = setTimeout(() => relayout({ animate: true }), 140);
      }
    },

    setViewport: (vp) => {
      viewportRef = vp;
      set({ zoom: vp.zoom });
    },

    setZoom: (z) => set({ zoom: z }),

    toggleMinimap: () => set((s) => ({ minimapOpen: !s.minimapOpen })),

    setCanvasBackground: (canvasBackground) => {
      set({ canvasBackground });
      const { mapId } = get();
      if (mapId) writeStoredBackground(mapId, canvasBackground);
    },

    select: (id) => {
      if (get().selectedId === id) return;
      set({ selectedId: id });
      pushNodes();
    },

    toggleNodeGuidance: (id) => {
      const state = get();
      const guidanceNodeIds = state.guidanceNodeIds ?? [];
      const isOpen = guidanceNodeIds.includes(id);
      const owner = state.data[id];
      const data = !isOpen && owner?.collapsed
        ? { ...state.data, [id]: { ...owner, collapsed: false } }
        : state.data;
      set({ guidanceNodeIds: isOpen ? guidanceNodeIds.filter((nodeId) => nodeId !== id) : [...guidanceNodeIds, id], data });
      if (data !== state.data) scheduleSave();
      relayout({ animate: false });
    },

    startEdit: (id) => {
      set({ editingId: id, selectedId: id ?? get().selectedId });
      pushNodes();
    },

    commitEdit: (id, text) => {
      const { data } = get();
      const n = data[id];
      if (!n) return;
      if (n.text === text) {
        set({ editingId: null });
        pushNodes();
        return;
      }
      const next = { ...data, [id]: { ...n, text } };
      set({ data: next, editingId: null });
      pushHistory('edit', 'Edit text', describeNode(next, id), [id], data, next);
      scheduleSave();
      relayout({ animate: true });
    },

    addChild: (parentId) => {
      const { data } = get();
      const parent = data[parentId];
      if (!parent) return;
      const plan = planAddChild(data, parentId);
      if (!plan) return;
      const next = { ...data };
      next[plan.node.id] = plan.node;
      for (const e of plan.extra) next[e.id] = e;
      if (parent.collapsed) next[parentId] = { ...parent, collapsed: false };
      set({ data: next, selectedId: plan.node.id, editingId: plan.node.id });
      const isBeat = parent.type === 'label';
      pushHistory(
        'add',
        isBeat ? 'Grow P' : 'Add child',
        `${describeNode(next, plan.node.id)}${plan.extra.length ? ` · +${plan.extra.length} beats` : ''}`,
        [plan.node.id, ...plan.extra.map((e) => e.id)],
        data,
        next,
      );
      scheduleSave();
      relayout({ animate: true, fit: true });
    },

    deleteNode: (id) => {
      const { data, rootId } = get();
      if (!data[id] || id === rootId) return;
      const doomed = new Set(subtreeIds(data, id));
      const next: Record<string, StoryNode> = {};
      for (const [k, v] of Object.entries(data)) if (!doomed.has(k)) next[k] = v;
      const sel = get().selectedId;
      const ed = get().editingId;
      const selectedId = sel && doomed.has(sel) ? null : sel;
      const editingId = ed && doomed.has(ed) ? null : ed;
      set({ data: next, selectedId, editingId });
      pushHistory(
        'delete',
        'Delete',
        `${describeNode(data, id)}${doomed.size > 1 ? ` · ${doomed.size} nodes gone` : ''}`,
        [id],
        data,
        next,
      );
      scheduleSave();
      relayout({ animate: true, fit: true });
    },

    toggleCollapse: (id) => {
      const { data } = get();
      const n = data[id];
      if (!n) return;
      const next = { ...data, [id]: { ...n, collapsed: !n.collapsed } };
      set({ data: next });
      pushHistory(
        'collapse',
        next[id].collapsed ? 'Fold branch' : 'Unfold branch',
        describeNode(next, id),
        [id],
        data,
        next,
      );
      scheduleSave();
      relayout({ animate: true, fit: true });
    },

    patchNode: (id, patch) => {
      const { data } = get();
      const n = data[id];
      if (!n) return;
      const changedKeys = (Object.keys(patch) as (keyof StoryNode)[]).filter(
        (k) => ((n[k] ?? null) as unknown) !== ((patch[k] ?? null) as unknown),
      );
      if (!changedKeys.length) return;
      const next = { ...data, [id]: { ...n, ...patch } };
      set({ data: next });
      let kind: HistoryKind = 'edit';
      let action = 'Edit';
      if (changedKeys.includes('color')) {
        kind = 'color';
        action = 'Recolor';
      } else if (changedKeys.includes('status')) {
        kind = 'status';
        action = 'Set status';
      } else if (changedKeys.includes('words')) {
        kind = 'words';
        action = 'Set words';
      } else if (changedKeys.includes('image')) {
        kind = 'image';
        action = next[id].image ? 'Set image' : 'Remove image';
      }
      pushHistory(kind, action, describeNode(next, id), [id], data, next);
      scheduleSave();
      relayout({ animate: true });
    },

    bumpStatus: (id) => {
      const { data } = get();
      const n = data[id];
      if (!n) return 'idea';
      const status: NodeStatus = cycleStatus(n.status);
      const next = { ...data, [id]: { ...n, status } };
      set({ data: next });
      pushHistory('status', `Mark ${status}`, describeNode(next, id), [id], data, next);
      scheduleSave();
      pushNodes();
      return status;
    },

    renameMap: (name) => {
      const prev = get().mapName;
      if (name === prev) return;
      set({ mapName: name });
      // Coalesce rapid keystrokes of the name field into one entry.
      const { history, historyIndex } = get();
      const last = history[historyIndex];
      if (last && last.kind === 'rename' && Date.now() - last.at < 4000) {
        const next = history.slice();
        next[historyIndex] = { ...last, name, at: Date.now() };
        set({ history: next });
      } else {
        pushHistory('rename', 'Rename map', `“${prev}” → “${name}”`, [], get().data, get().data, prev);
      }
      scheduleSave();
    },

    undo: () => restoreAt(get().historyIndex - 1),

    redo: () => restoreAt(get().historyIndex + 1),

    jumpHistory: (index) => restoreAt(index),

    toggleHistory: () => set((s) => ({ historyOpen: !s.historyOpen })),

    arrange: () => {
      relayout({ animate: true, fit: true });
    },

    fitView: () => {
      try {
        rfRef?.fitView({ duration: 550, padding: 0.16, maxZoom: 1.05 });
      } catch {
        /* noop */
      }
    },

    zoomBy: (factor) => {
      try {
        rfRef?.zoomTo(Math.min(2.2, Math.max(0.08, get().zoom * factor)), { duration: 220 });
      } catch {
        /* noop */
      }
    },

    focusNode: (id) => {
      const { data, nodes } = get();
      const n = data[id];
      const pos = currentPos[id];
      if (!n || !pos || !rfRef) return;
      const h = heights[id] ?? 90;
      const x = pos.x + NODE_WIDTH[n.type] / 2;
      const y = pos.y + h / 2;
      void nodes;
      try {
        rfRef.setCenter(x, y, { zoom: Math.max(get().zoom, 0.85), duration: 450 });
      } catch {
        /* noop */
      }
    },

    flushSave: () => {
      if (saveTimer) clearTimeout(saveTimer);
      const { mapId, mapName, data, saveStatus } = get();
      if (!mapId || saveStatus === 'idle') return;
      const payload = {
        name: mapName,
        data: {
          nodes: Object.values(data).map((n) => ({
            id: n.id,
            parentId: n.parentId,
            type: n.type,
            labelKind: n.labelKind,
            text: n.text,
            prototype: n.prototype ?? false,
            goal: n.goal,
            goalChecked: n.goalChecked ?? false,
            condition: n.condition,
            conditionChecks: n.conditionChecks,
            guidanceNotes: n.guidanceNotes,
            checklist: n.checklist,
            collapsed: !!n.collapsed,
            color: n.color ?? null,
            status: n.status ?? 'idea',
            words: n.words ?? null,
            image: n.image ?? null,
            order: n.order,
          })),
          viewport: viewportRef ?? undefined,
        },
      };
      set({ saveStatus: 'saving' });
      fetch(`/api/mindmaps/${mapId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then((r) => set({ saveStatus: r.ok ? 'saved' : 'error' }))
        .catch(() => set({ saveStatus: 'error' }));
    },

    exportJson: () => {
      const { mapName, data } = get();
      return JSON.stringify(
        {
          app: 'storyloom',
          version: 1,
          name: mapName,
          data: { nodes: Object.values(data), viewport: viewportRef ?? undefined },
        },
        null,
        2,
      );
    },
  };
});

// ----- helpers used by components -------------------------------------------

export function statusMeta(s?: NodeStatus | null) {
  return STATUS_META[s ?? 'idea'];
}

export function childTypeName(type: StoryNode['type']): string | null {
  const ct = CHILD_TYPE[type];
  return ct ? TYPE_NAME[ct] : null;
}

export function isPluralP(type: StoryNode['type']) {
  return isPType(type);
}

export function siblingCountOf(data: Record<string, StoryNode>, id: string): string | number {
  const n = data[id];
  if (!n) return 0;
  return siblingsOf(data, n.parentId ?? '').length;
}

export { countDescendants, genId };

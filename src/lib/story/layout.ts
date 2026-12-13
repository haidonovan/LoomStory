// ---------------------------------------------------------------------------
// Tidy-tree layout engine (horizontal, left -> right).
//
// Guarantees of this layout:
//  - no node ever overlaps another node
//  - children are stacked vertically under (to the right of) their parent
//  - a parent is vertically centered on the span of its children
//  - sibling *subtrees* get extra breathing room so big branches never crowd
// ---------------------------------------------------------------------------

import type { NodeType, StoryNode } from './types';
import { NODE_WIDTH } from './types';

export interface XY {
  x: number;
  y: number;
}

const LEVEL_GAP = 104; // horizontal gap between depth columns
const LABEL_GAP = 10; // vertical gap between two beat labels
const LEAF_GAP = 18; // vertical gap between two leaf nodes
const SUBTREE_GAP = 34; // vertical gap when a sibling owns a subtree

function gapBetween(a: StoryNode, b: StoryNode | undefined): number {
  if (!b) return 0;
  const aLeaf = a.type === 'label';
  const bLeaf = b.type === 'label';
  if (aLeaf && bLeaf) return LABEL_GAP;
  if (aLeaf !== bLeaf) return LABEL_GAP + 8;
  if (a.type !== 'label' && b.type !== 'label' && (hasKidsFlag(a) || hasKidsFlag(b))) {
    return SUBTREE_GAP;
  }
  return LEAF_GAP;
}

// Cheap "does this node currently own children" flag set by computeLayout.
let childrenMapRef: Map<string, StoryNode[]> | null = null;
function hasKidsFlag(n: StoryNode): boolean {
  return (childrenMapRef?.get(n.id)?.length ?? 0) > 0;
}

/** Rough text height estimate used until React Flow measures the real card. */
export function estimateHeight(n: StoryNode): number {
  const w = NODE_WIDTH[n.type];
  const inner = n.type === 'label' ? w - 62 : w - 42;
  const cpl = Math.max(9, Math.floor(inner / (n.type === 'label' ? 6.6 : 7.1)));
  const text = (n.text ?? '').replace(/\*\*|__|~~|==|\*/g, '');
  let lines = 0;
  for (const raw of text.split('\n')) lines += Math.max(1, Math.ceil((raw.length || 1) / cpl));
  if (n.type === 'guidance') {
    // The card starts as a compact pencil button; React Flow measures its
    // expanded editor after the user opens it.
    return 64;
  }
  if (n.type === 'label') return Math.min(160, Math.max(44, 26 + lines * 17));
  return Math.min(280, Math.max(74, 46 + lines * 19));
}

export interface LayoutResult {
  positions: Record<string, XY>;
  /** ids in paint order (root first) */
  visible: string[];
}

/**
 * Compute the tidy layout for the visible part of the tree.
 * `heights` holds measured card heights; unknown ids fall back to estimates.
 */
export function computeLayout(
  data: Record<string, StoryNode>,
  heights: Record<string, number>,
): LayoutResult {
  const root = Object.values(data).find((n) => n.parentId === null);
  if (!root) return { positions: {}, visible: [] };

  // group children by parent, sorted by order
  const childrenMap = new Map<string, StoryNode[]>();
  for (const n of Object.values(data)) {
    if (!n.parentId) continue;
    const arr = childrenMap.get(n.parentId);
    if (arr) arr.push(n);
    else childrenMap.set(n.parentId, [n]);
  }
  for (const arr of childrenMap.values()) arr.sort((a, b) => a.order - b.order);
  childrenMapRef = childrenMap;

  const heightOf = (id: string) => heights[id] ?? estimateHeight(data[id]);
  const colX = (depth: number) => depth * (250 + LEVEL_GAP);

  const positions: Record<string, XY> = {};
  const visible: string[] = [];

  // returns the vertical span (height) consumed by the subtree of `id`
  const place = (id: string, depth: number, top: number): number => {
    const node = data[id];
    const h = heightOf(id);
    visible.push(id);
    const kids = (childrenMap.get(id) ?? []).filter((k) => !node?.collapsed);
    if (kids.length === 0) {
      positions[id] = { x: colX(depth), y: top };
      return h;
    }
    let cursor = top;
    let firstTop = top;
    let lastBottom = top;
    for (let i = 0; i < kids.length; i++) {
      const kid = kids[i];
      const kh = place(kid.id, depth + 1, cursor);
      lastBottom = cursor + kh;
      cursor = lastBottom + gapBetween(kid, kids[i + 1]);
    }
    const span = lastBottom - firstTop;
    // center the parent on its children span
    positions[id] = { x: colX(depth), y: top + Math.max(0, (span - h) / 2) };
    return Math.max(span, h);
  };

  place(root.id, 0, 0);

  // shift so the root's vertical center sits at y = 0
  const rootH = heightOf(root.id);
  const dy = -(positions[root.id].y + rootH / 2);
  if (dy !== 0) {
    for (const id of Object.keys(positions)) positions[id] = { x: positions[id].x, y: positions[id].y + dy };
  }

  return { positions, visible };
}

/** All descendant ids of a node (including itself), regardless of visibility. */
export function subtreeIds(data: Record<string, StoryNode>, id: string): string[] {
  const out: string[] = [id];
  const walk = (pid: string) => {
    for (const n of Object.values(data)) {
      if (n.parentId === pid) {
        out.push(n.id);
        walk(n.id);
      }
    }
  };
  walk(id);
  return out;
}

/** Number of descendants (visible ones only). */
export function countDescendants(
  data: Record<string, StoryNode>,
  id: string,
): number {
  let count = 0;
  const walk = (pid: string) => {
    for (const n of Object.values(data)) {
      if (n.parentId === pid) {
        count++;
        walk(n.id);
      }
    }
  };
  walk(id);
  return count;
}

export type { NodeType };

// ---------------------------------------------------------------------------
// History — snapshot-based undo/redo with per-entry diffs.
// Every mutating action stores a HistoryEntry holding the full node map
// before and after the change, so undo/redo is exact and every entry can
// show a human-readable diff of what changed.
// ---------------------------------------------------------------------------

import { TYPE_NAME, isPType, type StoryNode } from './types';
import { pNumberOf } from './tree';

export type HistoryKind =
  | 'load'
  | 'add'
  | 'delete'
  | 'edit'
  | 'status'
  | 'color'
  | 'words'
  | 'image'
  | 'collapse'
  | 'rename';

export interface HistoryEntry {
  id: string;
  kind: HistoryKind;
  /** Short verb, e.g. "Add child", "Edit text". */
  action: string;
  /** Human detail, e.g. "P 1.3 · Small P 1.3 · +5 beats". */
  detail: string;
  /** Node ids directly affected by this change. */
  nodeIds: string[];
  /** Full node-map snapshot before the change. */
  before: Record<string, StoryNode>;
  /** Full node-map snapshot after the change. */
  after: Record<string, StoryNode>;
  /** Map name after this entry (a rename also stores the previous name). */
  name: string;
  nameBefore?: string;
  at: number;
}

/** Keep the last 80 changes (snapshots share object refs, so this is cheap). */
export const HISTORY_LIMIT = 80;

/** Strip markdown markers for compact previews. */
export function plainText(t: string, max = 42): string {
  const s = (t ?? '')
    .replace(/\*\*|__|~~|==|\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

/** Compact human name of a node inside a snapshot: "P 1.3 · Small P 1.3". */
export function describeNode(data: Record<string, StoryNode>, id: string): string {
  const n = data[id];
  if (!n) return id;
  const num = isPType(n.type) ? pNumberOf(data, id) : null;
  const pfx = num ? `P ${num}` : TYPE_NAME[n.type];
  const t = plainText(n.text, 26);
  return t ? `${pfx} · ${t}` : pfx;
}

export type FieldDiff = { field: string; before: string; after: string; isText: boolean };

export interface NodeDiff {
  id: string;
  fields: FieldDiff[];
}

export interface SnapshotDiff {
  added: StoryNode[];
  removed: StoryNode[];
  changed: NodeDiff[];
}

const fieldLabel: Partial<Record<keyof StoryNode, string>> = {
  text: 'Text',
  color: 'Color',
  status: 'Status',
  collapsed: 'Folded',
  words: 'Words',
  image: 'Image',
  order: 'Order',
  parentId: 'Parent',
  type: 'Type',
  labelKind: 'Beat',
};

function fieldValue(n: StoryNode, f: keyof StoryNode): string {
  const v = n[f];
  if (f === 'color') return v ? String(v) : 'auto';
  if (f === 'status') return String(v ?? 'idea');
  if (f === 'collapsed') return v ? 'yes' : 'no';
  if (f === 'image') {
    if (!v) return 'none';
    const s = String(v);
    if (s.startsWith('data:')) return 'pasted image';
    return s.length > 42 ? `${s.slice(0, 42)}…` : s;
  }
  if (v === null || v === undefined) return '—';
  return String(v);
}

const DIFF_FIELDS: (keyof StoryNode)[] = [
  'text',
  'color',
  'status',
  'collapsed',
  'words',
  'image',
  'order',
  'parentId',
  'type',
  'labelKind',
];

/** Compare two snapshots into an inspectable diff. */
export function diffSnapshots(
  before: Record<string, StoryNode>,
  after: Record<string, StoryNode>,
): SnapshotDiff {
  const added: StoryNode[] = [];
  const removed: StoryNode[] = [];
  const changed: NodeDiff[] = [];
  for (const id of Object.keys(after)) {
    if (!(id in before)) {
      added.push(after[id]);
      continue;
    }
    const b = before[id];
    const a = after[id];
    const fields: FieldDiff[] = [];
    for (const f of DIFF_FIELDS) {
      const bv = (b[f] ?? null) as unknown;
      const av = (a[f] ?? null) as unknown;
      if (bv !== av) {
        fields.push({
          field: fieldLabel[f] ?? String(f),
          isText: f === 'text',
          before: f === 'text' ? plainText(String(b.text ?? ''), 70) : fieldValue(b, f),
          after: f === 'text' ? plainText(String(a.text ?? ''), 70) : fieldValue(a, f),
        });
      }
    }
    if (fields.length) changed.push({ id, fields });
  }
  for (const id of Object.keys(before)) {
    if (!(id in after)) removed.push(before[id]);
  }
  return { added, removed, changed };
}

/** Panel metadata per entry kind: label + accent color. */
export const KIND_META: Record<HistoryKind, { label: string; color: string }> = {
  load: { label: 'Opened', color: '#a78bfa' },
  add: { label: 'Add', color: '#34d399' },
  delete: { label: 'Delete', color: '#f87171' },
  edit: { label: 'Write', color: '#38bdf8' },
  status: { label: 'Status', color: '#fbbf24' },
  color: { label: 'Color', color: '#c084fc' },
  words: { label: 'Words', color: '#2dd4bf' },
  image: { label: 'Image', color: '#22d3ee' },
  collapse: { label: 'Fold', color: '#94a3b8' },
  rename: { label: 'Rename', color: '#e879f9' },
};

// ---------------------------------------------------------------------------
// Storyloom core types — a rule-tree mind map for novelists.
// The writing hierarchy (the "rules") every map follows:
//   Series > Arc > Volume > Act > Chapter > Big P > Small P > ... + Beat labels
// ---------------------------------------------------------------------------

export type NodeType =
  | 'series'
  | 'arc'
  | 'volume'
  | 'act'
  | 'chapter'
  | 'bigp'
  | 'smallp'
  | 'label';

export type LabelKind = 'situation' | 'desire' | 'conflict' | 'change' | 'result';

export type NodeStatus = 'idea' | 'draft' | 'done';

/** A single node of the story tree. */
export interface StoryNode {
  id: string;
  parentId: string | null;
  type: NodeType;
  /** For label nodes: which beat of the micro-engine this is. */
  labelKind?: LabelKind;
  text: string;
  collapsed?: boolean;
  /** Optional color override (hex). When absent the type color is used. */
  color?: string | null;
  status?: NodeStatus;
  /** Optional word count the writer tracks for P nodes. */
  words?: number | null;
  /** Optional image shown under the text — a web URL or a pasted data URL. */
  image?: string | null;
  /** Sibling sort key. */
  order: number;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface MindmapData {
  nodes: StoryNode[];
  viewport?: Viewport;
}

// ---------------------------------------------------------------------------
// Type metadata: color, label, the rule-defined child type, icon name and the
// hint that explains the writing rule for this level.
// ---------------------------------------------------------------------------

export const NODE_TYPES: NodeType[] = [
  'series',
  'arc',
  'volume',
  'act',
  'chapter',
  'bigp',
  'smallp',
  'label',
];

/** What type of node does "add child" create under this type? */
export const CHILD_TYPE: Partial<Record<NodeType, NodeType>> = {
  series: 'arc',
  arc: 'volume',
  volume: 'act',
  act: 'chapter',
  chapter: 'bigp',
  bigp: 'smallp',
  smallp: 'smallp',
};

export const TYPE_COLOR: Record<NodeType, string> = {
  series: '#a78bfa', // violet
  arc: '#e879f9', // fuchsia
  volume: '#22d3ee', // cyan
  act: '#2dd4bf', // teal
  chapter: '#a3e635', // lime
  bigp: '#fbbf24', // amber
  smallp: '#fb7185', // rose
  label: '#94a3b8', // slate (overridden per label kind)
};

export const LABEL_COLOR: Record<LabelKind, string> = {
  situation: '#38bdf8', // sky — where we are
  desire: '#fbbf24', // gold — what we want
  conflict: '#f87171', // red — what stands in the way
  change: '#c084fc', // purple — the turn
  result: '#34d399', // emerald — the outcome
};

export const TYPE_NAME: Record<NodeType, string> = {
  series: 'Series',
  arc: 'Arc',
  volume: 'Volume',
  act: 'Act',
  chapter: 'Chapter',
  bigp: 'Big P',
  smallp: 'Small P',
  label: 'Label',
};

/** Short rule hints shown on cards and in the inspector. */
export const TYPE_RULE: Record<NodeType, string> = {
  series: 'A Series chains multiple Arcs — each Arc is one complete 3-act story.',
  arc: '1 Arc = 1–6 Volumes telling one medium 3-act story.',
  volume: '1 Volume = 1 book, split into 3 Acts (Act 2 is always the longest) and 5–30 chapters.',
  act: '1 Act = 7–10 chapters. Act 1 ends on the Major Dramatic Question; Act 2 holds Try-Fail loops, the Midpoint Twist and "All Is Lost"; Act 3 delivers the Climax.',
  chapter: '1 chapter = max 5 Big P = 5 scenes. End every chapter on a turning point or hook.',
  bigp: 'A Big P = 1 scene of 1,500–2,500 words. Its five beats combine into one P — more story lives inside any one of them, numbered 1–10.',
  smallp: 'A Small P grows out of one beat of its parent P and carries the same five beats. Numbered parent.beat, like 1.3.',
  label: 'One of the five beats that combine into a P. Click + on it to grow the next smaller P from this beat.',
};

/** The digit a beat gives to a P that grows out of it (Conflict → x.3). */
export const LABEL_DIGIT: Record<LabelKind, number> = {
  situation: 1,
  desire: 2,
  conflict: 3,
  change: 4,
  result: 5,
};

/** Hard stop for Big P numbering — "10 is the end". */
export const BIG_P_MAX = 10;

export const LABEL_RULE: Record<LabelKind, string> = {
  situation: 'Open the beat: where we are and what is happening right now.',
  desire: 'What the point-of-view character wants in this beat — the goal of the moment.',
  conflict: 'The obstacle. The obvious solution should fail first (Try-Fail).',
  change: 'The turn of the beat — information or stakes shift (midpoint energy).',
  result: '"Yes, But / No, And" — success with complications, or failure that makes things worse.',
};

/** Chip shown in the card footer summarizing the level rule. */
export const TYPE_CHIP: Partial<Record<NodeType, string>> = {
  arc: '1–6 volumes',
  volume: '3 acts',
  act: '7–10 chapters',
  chapter: 'max 10 Big P',
  bigp: '1.5–2.5k words',
  smallp: 'grows from a beat',
};

/** Widths used by the layout engine and the card renderer. */
export const NODE_WIDTH: Record<NodeType, number> = {
  series: 260,
  arc: 236,
  volume: 236,
  act: 236,
  chapter: 236,
  bigp: 244,
  smallp: 244,
  label: 196,
};

export function isPType(t: NodeType): boolean {
  return t === 'chapter' || t === 'bigp' || t === 'smallp';
}

export function nodeColor(n: StoryNode): string {
  if (n.color) return n.color;
  if (n.type === 'label' && n.labelKind) return LABEL_COLOR[n.labelKind];
  return TYPE_COLOR[n.type];
}

/** The 5-beat label bundle every P node automatically carries. */
export const LABEL_DEFAULTS: { kind: LabelKind; text: string }[] = [
  { kind: 'situation', text: 'Situation' },
  { kind: 'desire', text: 'Desire Goal' },
  { kind: 'conflict', text: 'Conflict' },
  { kind: 'change', text: 'Change' },
  { kind: 'result', text: 'Result' },
];

export const STATUS_META: Record<NodeStatus, { color: string; label: string }> = {
  idea: { color: '#94a3b8', label: 'Idea' },
  draft: { color: '#fbbf24', label: 'Draft' },
  done: { color: '#34d399', label: 'Done' },
};

export const PALETTE = [
  '#f87171',
  '#fb923c',
  '#fbbf24',
  '#a3e635',
  '#34d399',
  '#22d3ee',
  '#c084fc',
  '#f472b6',
];

let seq = 0;
export function genId(): string {
  seq = (seq + 1) % 10000;
  const rnd = Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
  return `${Date.now().toString(16).slice(-8)}${rnd}${seq.toString(16)}`;
}

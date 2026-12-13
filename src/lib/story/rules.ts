// ---------------------------------------------------------------------------
// The Rule Book — the novelist's writing rules shipped inside the app,
// distilled from the writer's own story-tree canvas (Brandon Sanderson's
// 3-act lecture notes, scene/beat math, Try-Fail cycles, Yes-But/No-And).
// ---------------------------------------------------------------------------

import type { LabelKind, NodeType } from './types';
import { LABEL_COLOR, TYPE_COLOR, TYPE_NAME } from './types';

export interface RuleChip {
  text: string;
  color?: string;
}

export interface RuleSection {
  id: string;
  icon: string; // lucide icon key resolved in the drawer
  title: string;
  summary?: string;
  lines: string[];
  chips?: RuleChip[];
}

const HIERARCHY_RAW: { type: NodeType; label: string; rule: string }[] = [
  { type: 'series', label: 'Series', rule: 'Chains multiple Arcs — your whole saga.' },
  { type: 'arc', label: 'Arc', rule: '1–6 volumes. One complete, medium 3-act story.' },
  { type: 'volume', label: 'Volume', rule: 'One book. Completes a major milestone. 5–30 chapters.' },
  { type: 'act', label: 'Act', rule: '3 acts per volume — and Act 2 is always the longest.' },
  { type: 'chapter', label: 'Chapter', rule: '1–5 scenes. A group of scenes ending on a turning point or hook.' },
  { type: 'bigp', label: 'Big P', rule: 'One scene: 1,500–2,500 words. Numbered 1–10 — "10 is the end".' },
  { type: 'smallp', label: 'Small P', rule: 'Grows out of one beat of its parent P. Numbered parent.beat, like 1.3.' },
  { type: 'label', label: 'Beats', rule: 'The five beats that combine into a P. Click + on a beat to grow the next smaller P from it.' },
];

export const HIERARCHY = HIERARCHY_RAW;

export const RULE_SECTIONS: RuleSection[] = [
  {
    id: 'engine',
    icon: 'RefreshCw',
    title: 'The Beat Engine — never get writer’s block',
    summary:
      'Every level of the tree runs the exact same engine, just scaled up or down. Zoom out to plan a Volume (Big Goal → Big Conflict → Big Result); zoom in to write a single Beat (Small Desire → Small Obstacle → Small Result).',
    lines: [
      'Situation — open the beat: where we are, what is happening now.',
      'Desire / Goal — what the character wants in this beat.',
      'Conflict — the obstacle; let the obvious solution fail first.',
      'Change — the turn: information or stakes shift.',
      'Result — "Yes, But / No, And": success with complications, or failure that makes things worse.',
      'The five beats combine into one P — and more story lives inside any one of them.',
      'Click + on a beat: a smaller P (with the same five beats) grows out of it. Keep clicking, keep going — endlessly.',
      'Numbers trace the path: Big P 1 → its Conflict grows Small P 1.3 → 1.3.2 … Every digit is the beat it grew from (1–5, a P has only five beats), depth never ends (5.5.5.5.5 is legal), and Big Ps stop at 10.',
    ],
    chips: [
      { text: 'Situation', color: LABEL_COLOR.situation },
      { text: 'Desire', color: LABEL_COLOR.desire },
      { text: 'Conflict', color: LABEL_COLOR.conflict },
      { text: 'Change', color: LABEL_COLOR.change },
      { text: 'Result', color: LABEL_COLOR.result },
    ],
  },
  {
    id: 'acts',
    icon: 'Drama',
    title: 'The Three-Act Structure — chasing a climactic ending',
    summary:
      'The three-act structure is the classic framework, adapted for novelists by emphasizing rising tension. Acts are never split 33/33/33 — Act 2 is the longest because it holds all the trials.',
    lines: [
      'Act 1 — establish the status quo, introduce the Inciting Incident, and end on the Major Dramatic Question ("Will Luke blow up the Death Star?").',
      'Act 2 — rising tension and Try-Fail loops, split down the middle by the Midpoint Twist (a major shift in information or stakes), ending at "All Is Lost" / Dark Night.',
      'Act 3 — deliver the Climax and Resolution, tie up loose ends. Make the climax feel inevitable and surprising.',
    ],
  },
  {
    id: 'math',
    icon: 'Sigma',
    title: 'The Story Math',
    lines: [
      '1 Arc = 1–6 volumes, one medium 3-act story.',
      '1 Act = 7–10 chapters. 1 Volume = 5–30 chapters.',
      '1 Chapter = max 5 Big P = 5 scenes, ending on a hook.',
      '1 Big P = 1 scene of 1,500–2,500 words.',
      '1 Big P = 3–6 Small P = 3–6 beats.',
      'New place or time jump? That is a new scene (1 location, 1 continuous time).',
    ],
  },
  {
    id: 'tryfail',
    icon: 'Repeat',
    title: 'The Try-Fail Cycle',
    summary: 'Act 2 is built from attempts. Success on the first try is boring — earn the victory.',
    lines: [
      'Attempt #1 — the character tries the obvious solution. It fails.',
      'Attempt #2 — they try something more complex or creative; it fails too, often because of an internal flaw or an external complication.',
      'Attempt #3 — success, but only after overcoming significant obstacles.',
    ],
  },
  {
    id: 'escalate',
    icon: 'TrendingUp',
    title: 'Escalation — "Yes, But / No, And"',
    summary: 'When a Small P needs to escalate, borrow the improv trick:',
    lines: [
      'Yes, But — the character attempts to solve the problem and succeeds... but it comes with complications.',
      'No, And — they fail, and things get even worse.',
    ],
  },
  {
    id: 'tree',
    icon: 'Network',
    title: 'Why this tree works',
    summary:
      'Because every single level uses the same engine (Goal → Conflict → Change/Result), you always know what to write next. The structure is the exact blueprint professional novelists use: Series → Arc → Volume → Act → Chapter → Scene → Beat.',
    lines: [],
  },
];

export const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Tab', action: 'Add the next level under the selected node' },
  { keys: 'Enter', action: 'Edit the selected node' },
  { keys: 'Space', action: 'Fold / unfold the selected branch' },
  { keys: 'Delete', action: 'Delete the selected branch' },
  { keys: 'F', action: 'Fit the whole map on screen' },
  { keys: 'Esc', action: 'Close the editor / deselect' },
  { keys: 'Double-click', action: 'Write on any card' },
  { keys: 'Scroll / pinch', action: 'Zoom — drag the canvas to pan' },
];

export function ruleTextFor(type: NodeType, labelKind?: LabelKind): string {
  if (type === 'label' && labelKind) {
    return {
      situation: 'Open the beat: where we are and what is happening right now.',
      desire: 'What the point-of-view character wants in this beat — the goal of the moment.',
      conflict: 'The obstacle. The obvious solution should fail first (Try-Fail).',
      change: 'The turn of the beat — information or stakes shift (midpoint energy).',
      result: '"Yes, But / No, And" — success with complications, or failure that makes things worse.',
    }[labelKind];
  }
  return null as unknown as string;
}

export { TYPE_COLOR, TYPE_NAME };

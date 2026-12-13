// ---------------------------------------------------------------------------
// Seed maps. The "Story Tree" template recreates the writer's own canvas:
// Series > Arc 1-3 > Volume 1-12 > Acts > Chapters > Big P > beats.
// ---------------------------------------------------------------------------

import { genId, type LabelKind, type NodeType, type StoryNode } from './types';
import { LABEL_DEFAULTS } from './types';

interface SeedSpec {
  id: string;
  parent: string | null;
  type: NodeType;
  text: string;
}

const SEED: SeedSpec[] = [
  { id: 'series', parent: null, type: 'series', text: 'My Series' },

  { id: 'arc1', parent: 'series', type: 'arc', text: 'Arc 1' },
  { id: 'arc2', parent: 'series', type: 'arc', text: 'Arc 2' },
  { id: 'arc3', parent: 'series', type: 'arc', text: 'Arc 3' },

  { id: 'v1', parent: 'arc1', type: 'volume', text: 'Volume 1' },
  { id: 'v2', parent: 'arc1', type: 'volume', text: 'Volume 2' },
  { id: 'v3', parent: 'arc1', type: 'volume', text: 'Volume 3' },
  { id: 'v4', parent: 'arc1', type: 'volume', text: 'Volume 4' },
  { id: 'v5', parent: 'arc2', type: 'volume', text: 'Volume 5' },
  { id: 'v6', parent: 'arc2', type: 'volume', text: 'Volume 6' },
  { id: 'v7', parent: 'arc2', type: 'volume', text: 'Volume 7' },
  { id: 'v8', parent: 'arc2', type: 'volume', text: 'Volume 8' },
  { id: 'v9', parent: 'arc3', type: 'volume', text: 'Volume 9' },
  { id: 'v10', parent: 'arc3', type: 'volume', text: 'Volume 10' },
  { id: 'v11', parent: 'arc3', type: 'volume', text: 'Volume 11' },
  { id: 'v12', parent: 'arc3', type: 'volume', text: 'Volume 12' },

  { id: 'act1', parent: 'v1', type: 'act', text: 'Act 1' },
  { id: 'act2', parent: 'v1', type: 'act', text: 'Act 2' },
  { id: 'act3', parent: 'v1', type: 'act', text: 'Act 3' },

  { id: 'ch1', parent: 'act1', type: 'chapter', text: 'Chapter 1' },
  { id: 'ch2', parent: 'act1', type: 'chapter', text: 'Chapters 2–10' },
  { id: 'ch3', parent: 'act2', type: 'chapter', text: 'Chapters 11–25' },
  { id: 'ch4', parent: 'act3', type: 'chapter', text: 'Chapters 26–30' },

  { id: 'bp1', parent: 'ch1', type: 'bigp', text: 'Big P 1' },
  { id: 'bp2', parent: 'ch1', type: 'bigp', text: 'Big P 2' },
];

/** Build the seeded "story tree" node list with fresh unique ids. */
export function buildStoryTreeSeed(): StoryNode[] {
  const nodes: StoryNode[] = [];
  const ids = new Map<string, string>();

  SEED.forEach((s, i) => {
    const id = genId();
    ids.set(s.id, id);
    nodes.push({
      id,
      parentId: s.parent ? ids.get(s.parent)! : null,
      type: s.type,
      text: s.text,
      order: i,
      collapsed: false,
      status: 'idea',
    });
  });

  // Big P 1 — the beat engine. More story lives inside one of the five
  // beats: the demo Small P grows out of the Conflict beat (1 → 1.3).
  const bp1 = ids.get('bp1')!;
  let conflictLabelId: string | null = null;
  LABEL_DEFAULTS.forEach((l, i) => {
    const lid = genId();
    if (l.kind === 'conflict') conflictLabelId = lid;
    nodes.push({
      id: lid,
      parentId: bp1,
      type: 'label',
      labelKind: l.kind,
      text: l.text,
      order: i,
      status: 'idea',
    });
  });

  const sp1 = genId();
  nodes.push({
    id: sp1,
    parentId: conflictLabelId ?? bp1,
    type: 'smallp',
    text: 'Small P 1.3',
    order: 0,
    collapsed: false,
    status: 'idea',
  });

  LABEL_DEFAULTS.forEach((l, i) => {
    nodes.push({
      id: genId(),
      parentId: sp1,
      type: 'label',
      labelKind: l.kind,
      text: l.text,
      order: i,
      status: 'idea',
    });
  });

  return nodes;
}

export function buildBlankSeed(): StoryNode[] {
  return [
    {
      id: genId(),
      parentId: null,
      type: 'series',
      text: 'My Series',
      order: 0,
      collapsed: false,
      status: 'idea',
    },
  ];
}

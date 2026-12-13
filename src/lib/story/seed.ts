// ---------------------------------------------------------------------------
// Seed maps. Each Arc contains three Acts.
// ---------------------------------------------------------------------------

import { genId, prototypeGuidance, type LabelKind, type NodeType, type StoryNode } from './types';
import { LABEL_DEFAULTS } from './types';

interface SeedSpec {
  id: string;
  parent: string | null;
  type: NodeType;
  text: string;
  goal?: string;
  condition?: string;
}

const SEED: SeedSpec[] = [
  { id: 'series', parent: null, type: 'series', text: 'My Series' },

  { id: 'arc1', parent: 'series', type: 'arc', text: 'Arc 1' },
  { id: 'arc2', parent: 'series', type: 'arc', text: 'Arc 2' },
  { id: 'arc3', parent: 'series', type: 'arc', text: 'Arc 3' },

  { id: 'arc1act1', parent: 'arc1', type: 'act', text: 'Act 1' },
  { id: 'arc1act2', parent: 'arc1', type: 'act', text: 'Act 2' },
  { id: 'arc1act3', parent: 'arc1', type: 'act', text: 'Act 3' },
  { id: 'arc2act1', parent: 'arc2', type: 'act', text: 'Act 1' },
  { id: 'arc2act2', parent: 'arc2', type: 'act', text: 'Act 2' },
  { id: 'arc2act3', parent: 'arc2', type: 'act', text: 'Act 3' },
  { id: 'arc3act1', parent: 'arc3', type: 'act', text: 'Act 1' },
  { id: 'arc3act2', parent: 'arc3', type: 'act', text: 'Act 2' },
  { id: 'arc3act3', parent: 'arc3', type: 'act', text: 'Act 3' },

  { id: 'ch1', parent: 'arc1act1', type: 'chapter', text: 'Chapter 1' },
  { id: 'ch2', parent: 'arc1act1', type: 'chapter', text: 'Chapters 2–10' },
  { id: 'ch3', parent: 'arc1act2', type: 'chapter', text: 'Chapters 11–25' },
  { id: 'ch4', parent: 'arc1act3', type: 'chapter', text: 'Chapters 26–30' },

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

/**
 * A separate Sanderson-inspired prototype. The legacy Story Tree seed and its
 * rules stay intact; this template keeps the lecture prompts as node lessons.
 */
export function buildSandersonPrototypeSeed(): StoryNode[] {
  const specs: SeedSpec[] = [
    {
      id: 'series', parent: null, type: 'series',
      text: 'My Series',
      goal: 'Review the full story for progress and payoff.',
      condition: 'Optional review checklist: look for weak progress or payoff; treat beats as checkpoints, not a chapter quota; adapt or break beats that weaken the story; study how an admired story builds progress and payoff.',
    },
    { id: 'arc1', parent: 'series', type: 'arc', text: 'Arc 1 — Resolve one central story question.', goal: 'Resolve one major dramatic question.', condition: 'Build the Arc from three Acts.' },
    { id: 'arc2', parent: 'series', type: 'arc', text: 'Arc 2 — Continue the story.', goal: 'Carry the story into its next Arc.', condition: 'Reuse the three-Act method where it fits.' },
    { id: 'arc3', parent: 'series', type: 'arc', text: 'Arc 3 — Bring the larger story to its ending.', goal: 'Resolve the larger story.', condition: 'Reuse the three-Act method where it fits.' },

    { id: 'a1', parent: 'arc1', type: 'act', text: 'Act 1 — Lead the protagonist out of ordinary life.', goal: 'Set up the story question.', condition: 'Make the Major Dramatic Question clear before Act 1 ends.' },
    { id: 'a2', parent: 'arc1', type: 'act', text: 'Act 2 — Escalate conflict through attempts and failures.', goal: 'Make each attempt change the situation.', condition: 'Include rising pressure, a midpoint shift, and the hardest challenge so far.' },
    { id: 'a3', parent: 'arc1', type: 'act', text: 'Act 3 — Resolve the story question in the climax.', goal: 'Bring the protagonist’s journey to a resolution.', condition: 'Use what the protagonist learned; show change and close important loose ends.' },
    { id: 'b1', parent: 'arc2', type: 'act', text: 'Act 1 — Lead the protagonist into this Arc’s conflict.', goal: 'Set up this Arc’s story question.', condition: 'Use Arc 1’s Act 1 flow where it fits; make this Arc’s question clear.' },
    { id: 'b2', parent: 'arc2', type: 'act', text: 'Act 2 — Escalate this Arc’s conflict.', goal: 'Make each attempt change the situation.', condition: 'Use Arc 1’s Act 2 flow where it fits; include rising pressure and a harder challenge.' },
    { id: 'b3', parent: 'arc2', type: 'act', text: 'Act 3 — Resolve this Arc’s story question.', goal: 'Bring this Arc’s journey to a resolution.', condition: 'Use Arc 1’s Act 3 flow where it fits; show change and close important loose ends.' },
    { id: 'c1', parent: 'arc3', type: 'act', text: 'Act 1 — Lead the protagonist into the final Arc.', goal: 'Set up the final story question.', condition: 'Use Arc 1’s Act 1 flow where it fits; make the final question clear.' },
    { id: 'c2', parent: 'arc3', type: 'act', text: 'Act 2 — Escalate the final conflict.', goal: 'Make each attempt change the situation.', condition: 'Use Arc 1’s Act 2 flow where it fits; build toward the hardest challenge.' },
    { id: 'c3', parent: 'arc3', type: 'act', text: 'Act 3 — Resolve the final story question.', goal: 'Finish the larger story through the climax.', condition: 'Use what the protagonist learned; show change and close important loose ends.' },

    { id: 'a1c1', parent: 'a1', type: 'chapter', text: 'Show the protagonist’s normal life.' },
    { id: 'a1c2', parent: 'a1', type: 'chapter', text: 'Disrupt that life with the inciting incident.' },
    { id: 'a1c3', parent: 'a1', type: 'chapter', text: 'Make the Major Dramatic Question clear before Act 1 ends.' },
    { id: 'a2c1', parent: 'a2', type: 'chapter', text: 'Try the obvious plan; make it fail.' },
    { id: 'a2c2', parent: 'a2', type: 'chapter', text: 'Try a smarter plan; make it fail at greater cost.' },
    { id: 'a2c3', parent: 'a2', type: 'chapter', text: 'Use each failure to show what the protagonist still lacks.' },
    { id: 'a2c4', parent: 'a2', type: 'chapter', text: 'At the midpoint, reveal a shift that changes the stakes or plan.' },
    { id: 'a2c5', parent: 'a2', type: 'chapter', text: 'Raise the pressure gradually with each new obstacle.' },
    { id: 'a2c6', parent: 'a2', type: 'chapter', text: 'End Act 2 with the hardest challenge so far.' },
    { id: 'a3c1', parent: 'a3', type: 'chapter', text: 'Use what the failures taught the protagonist for the final attempt.' },
    { id: 'a3c2', parent: 'a3', type: 'chapter', text: 'Earn success in the climax and answer the Major Dramatic Question.' },
    { id: 'a3c3', parent: 'a3', type: 'chapter', text: 'Show how the protagonist changed and close important loose ends.' },
    { id: 'scene1', parent: 'a1c1', type: 'bigp', text: 'Scene 1 — Show the ordinary world.', goal: 'Give the scene one immediate goal.', condition: 'Use the five scene beats. Lantern check: remove a distracting detail, or acknowledge it once and return to the main conflict. The writer may override this advice.' },
    { id: 'scene2', parent: 'a1c2', type: 'bigp', text: 'Scene 2 — The inciting incident' },
    { id: 'scene3', parent: 'a1c3', type: 'bigp', text: 'Scene 3 — The story question' },
    { id: 'scene4', parent: 'a2c1', type: 'bigp', text: 'Scene 4 — The first attempt' },
    { id: 'scene5', parent: 'a3c2', type: 'bigp', text: 'Scene 5 — The climax' },
  ];

  const nodes: StoryNode[] = [];
  const ids = new Map<string, string>();
  specs.forEach((spec, order) => {
    const id = genId();
    ids.set(spec.id, id);
    nodes.push({
      id,
      parentId: spec.parent ? ids.get(spec.parent)! : null,
      type: spec.type,
      text: spec.text,
      prototype: true,
      goalChecked: false,
      ...prototypeGuidance(spec.type),
      goal: spec.goal ?? spec.text.split(/\r?\n/, 1)[0],
      condition: spec.condition ?? prototypeGuidance(spec.type).condition,
      order,
      collapsed: false,
      status: 'idea',
    });
  });

  for (const spec of specs.filter((item) => item.type === 'bigp')) {
    const parentId = ids.get(spec.id)!;
    LABEL_DEFAULTS.forEach((label, order) => {
      nodes.push({
        id: genId(),
        parentId,
        type: 'label',
        labelKind: label.kind,
        text: label.text,
        prototype: true,
        goalChecked: false,
        ...prototypeGuidance('label', label.kind),
        order,
        status: 'idea',
      });
    });
  }

  return nodes;
}

// ---------------------------------------------------------------------------
// Tree operations: naming, adding rule-defined children, beat label bundles.
// ---------------------------------------------------------------------------

import {
  BIG_P_MAX,
  CHILD_LIMIT,
  CHILD_TYPE,
  LABEL_DEFAULTS,
  LABEL_DIGIT,
  TYPE_NAME,
  genId,
  isPType,
  prototypeGuidance,
  type LabelKind,
  type NodeType,
  type StoryNode,
} from './types';

function prototypeFields(parent: StoryNode, type: NodeType, labelKind?: LabelKind) {
  return parent.prototype
    ? { prototype: true, ...prototypeGuidance(type, labelKind), goalChecked: false }
    : {};
}

export function siblingsOf(data: Record<string, StoryNode>, parentId: string): StoryNode[] {
  return Object.values(data)
    .filter((n) => n.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

export function nextName(type: NodeType, siblings: StoryNode[]): string {
  if (type === 'act') {
    const used = new Set(
      siblings
        .filter((s) => s.type === 'act')
        .map((s) => /^Act\s+(\d+)$/i.exec(s.text)?.[1])
        .filter((n): n is string => !!n)
        .map(Number),
    );
    let number = 1;
    while (used.has(number)) number++;
    return `Act ${number}`;
  }
  const sameType = siblings.filter((s) => s.type === type).length;
  return `${TYPE_NAME[type]} ${sameType + 1}`;
}

export function childTypeOf(parentType: NodeType): NodeType | null {
  return CHILD_TYPE[parentType] ?? null;
}

export function canAddChild(data: Record<string, StoryNode>, parentId: string): boolean {
  const parent = data[parentId];
  if (!parent) return false;
  if (parent.type === 'label') return !grownPOf(data, parentId);
  if (parent.type === 'bigp' || parent.type === 'smallp') return false;

  const childType = childTypeOf(parent.type);
  if (!childType) return false;
  if (parent.type === 'chapter') {
    return siblingsOf(data, parentId).filter((s) => s.type === 'bigp').length < BIG_P_MAX;
  }
  const limit = CHILD_LIMIT[parent.type];
  if (limit !== undefined) {
    return siblingsOf(data, parentId).filter((s) => s.type === childType).length < limit;
  }
  return true;
}

/**
 * The P number — the path of beats that grew this P, e.g. "1", "1.3",
 * "1.3.2". Big P digits run 1–10 ("10 is the end"); every deeper digit is
 * the beat it grew from (1–5, because a P has only five beats). Depth is
 * endless: 5.5.5.5.5 is perfectly legal.
 */
export function pNumberOf(data: Record<string, StoryNode>, id: string): string | null {
  const n = data[id];
  if (!n || !isPType(n.type)) return null;

  if (n.type === 'bigp') {
    const sibs = siblingsOf(data, n.parentId ?? '').filter((s) => s.type === 'bigp');
    const idx = sibs.findIndex((s) => s.id === id) + 1;
    return idx > 0 ? String(Math.min(idx, BIG_P_MAX)) : null;
  }

  // Small P: normally it grows out of one beat (label) of its parent P.
  const parent = n.parentId ? data[n.parentId] : null;
  if (parent && parent.type === 'label' && parent.labelKind) {
    const hostNum = parent.parentId ? pNumberOf(data, parent.parentId) : null;
    const digit = LABEL_DIGIT[parent.labelKind];
    return hostNum ? `${hostNum}.${digit}` : `1.${digit}`;
  }

  // Legacy fallback: a Small P hanging directly under a P (old maps) —
  // number it by its order among the Small P siblings.
  const sibs = siblingsOf(data, n.parentId ?? '').filter((s) => s.type === 'smallp');
  const idx = sibs.findIndex((s) => s.id === id) + 1;
  if (parent && isPType(parent.type)) {
    const pn = pNumberOf(data, parent.id);
    return pn ? `${pn}.${idx}` : String(idx);
  }
  return idx > 0 ? String(idx) : null;
}

/** The child P (if any) that already grew out of this beat. */
export function grownPOf(data: Record<string, StoryNode>, labelId: string): StoryNode | null {
  return (
    Object.values(data)
      .filter((n) => n.parentId === labelId && isPType(n.type))
      .sort((a, b) => a.order - b.order)[0] ?? null
  );
}

export interface NewNodePlan {
  parent: string;
  node: StoryNode;
  /** Extra beat labels auto-attached to the new node. */
  extra: StoryNode[];
}

/**
 * Plan the node(s) created by "add child" under `parentId`, following the
 * writing rules:
 *  - every new P automatically carries its 5 beat labels
 *    (Situation, Desire Goal, Conflict, Change, Result);
 *  - the five beats COMBINE into one P — more story lives inside one of
 *    them, so clicking + on a beat grows the next smaller P out of that
 *    beat (one smaller P per beat, endless depth);
 *  - Big Ps are numbered 1–10 under their chapter — "10 is the end".
 */
export function planAddChild(
  data: Record<string, StoryNode>,
  parentId: string,
): NewNodePlan | null {
  const parent = data[parentId];
  if (!parent || !canAddChild(data, parentId)) return null;

  // --- the P rule: a smaller P grows out of one of the five beats --------
  if (parent.type === 'label') {
    if (grownPOf(data, parentId)) return null; // this beat already grew a P
    const host = parent.parentId ? data[parent.parentId] : null;
    if (!host || !isPType(host.type)) return null;
    const digit = parent.labelKind ? LABEL_DIGIT[parent.labelKind] : null;
    if (!digit) return null;
    const hostNum = pNumberOf(data, host.id) ?? '1';
    const num = `${hostNum}.${digit}`;

    const id = genId();
    const node: StoryNode = {
      id,
      parentId,
      type: 'smallp',
      text: `Small P ${num}`,
      ...prototypeFields(parent, 'smallp'),
      order: 0,
      collapsed: false,
      status: 'idea',
    };
    const extra: StoryNode[] = LABEL_DEFAULTS.map((l, i) => ({
      id: genId(),
      parentId: id,
      type: 'label',
      labelKind: l.kind as LabelKind,
      text: l.text,
      ...prototypeFields(node, 'label', l.kind),
      order: i,
      status: 'idea',
    }));
    return { parent: parentId, node, extra };
  }

  // --- Big P under a chapter — hard stop at 10 ---------------------------
  if (parent.type === 'chapter') {
    const bigPs = siblingsOf(data, parentId).filter((s) => s.type === 'bigp');
    if (bigPs.length >= BIG_P_MAX) return null; // "10 is the end"
  }

  // --- P cards no longer grow Ps directly — grow from a beat instead -----
  if (parent.type === 'bigp' || parent.type === 'smallp') return null;

  const ct = childTypeOf(parent.type);
  if (!ct) return null;

  const siblings = siblingsOf(data, parentId);
  let order = siblings.reduce((m, s) => Math.max(m, s.order), -1) + 1;

  const id = genId();
  const node: StoryNode = {
    id,
    parentId,
    type: ct,
    text: nextName(ct, siblings),
    ...prototypeFields(parent, ct),
    order,
    collapsed: false,
    status: 'idea',
  };
  order++;

  const extra: StoryNode[] = [];
  if (parent.type === 'chapter' && ct === 'bigp') {
    LABEL_DEFAULTS.forEach((l, i) => {
      extra.push({
        id: genId(),
        parentId: id,
        type: 'label',
        labelKind: l.kind as LabelKind,
        text: l.text,
        ...prototypeFields(node, 'label', l.kind),
        order: i,
        status: 'idea',
      });
    });
  }

  return { parent: parentId, node, extra };
}

export function cycleStatus(s?: StoryNode['status']): 'idea' | 'draft' | 'done' {
  if (s === 'draft') return 'done';
  if (s === 'done') return 'idea';
  return 'draft';
}

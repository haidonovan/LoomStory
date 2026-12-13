import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { buildBlankSeed, buildSandersonPrototypeSeed, buildStoryTreeSeed } from '@/lib/story/seed';
import { mergeLegacyVolumeNodes } from '@/lib/story/migrations';
import type { StoryNode } from '@/lib/story/types';

export const dynamic = 'force-dynamic';

function countNodes(raw: unknown): number {
  const nodes = Array.isArray(raw) ? raw : (raw as { nodes?: unknown } | null)?.nodes;
  const migrated = mergeLegacyVolumeNodes(nodes);
  if (Array.isArray(migrated)) return migrated.length;
  return 0;
}

async function ensureSeed(): Promise<void> {
  const count = await db.mindmap.count();
  if (count === 0) {
    await db.mindmap.create({
      data: {
        name: 'My Story Tree',
        data: JSON.parse(JSON.stringify({ nodes: buildStoryTreeSeed() })) as Prisma.InputJsonValue,
      },
    });
  }
}

export async function GET() {
  await ensureSeed();
  const maps = await db.mindmap.findMany({
    orderBy: { updatedAt: 'desc' },
    select: { id: true, name: true, data: true, createdAt: true, updatedAt: true },
  });
  return NextResponse.json({
    maps: maps.map((m) => ({
      id: m.id,
      name: m.name,
      nodeCount: countNodes(m.data),
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    })),
  });
}

function sanitizeNodes(raw: unknown): StoryNode[] | null {
  const migrated = mergeLegacyVolumeNodes(raw);
  if (!Array.isArray(migrated)) return null;
  const out: StoryNode[] = [];
  for (const r of migrated) {
    if (!r || typeof r !== 'object') return null;
    const n = r as Record<string, unknown>;
    if (typeof n.id !== 'string' || typeof n.text !== 'string') return null;
    const type = n.type as StoryNode['type'];
    if (!['series', 'arc', 'act', 'chapter', 'bigp', 'smallp', 'label', 'guidance'].includes(type)) {
      return null;
    }
    out.push({
      id: n.id,
      parentId: typeof n.parentId === 'string' ? n.parentId : null,
      type,
      labelKind: typeof n.labelKind === 'string' ? (n.labelKind as StoryNode['labelKind']) : undefined,
      text: n.text,
      prototype: n.prototype === true,
      goal: typeof n.goal === 'string' ? n.goal : undefined,
      goalChecked: n.goalChecked === true,
      condition: typeof n.condition === 'string' ? n.condition : undefined,
      conditionChecks: Array.isArray(n.conditionChecks) ? n.conditionChecks.slice(0, 40).map((value) => value === true) : undefined,
      guidanceNotes: typeof n.guidanceNotes === 'string' ? n.guidanceNotes : undefined,
      checklist: Array.isArray(n.checklist)
        ? n.checklist
            .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
            .slice(0, 40)
            .filter((item) => typeof item.id === 'string' && typeof item.text === 'string')
            .map((item) => ({
              id: (item.id as string).slice(0, 100),
              text: (item.text as string).slice(0, 240),
              checked: item.checked === true,
              source: item.source === 'ai' ? 'ai' as const : 'manual' as const,
            }))
        : undefined,
      collapsed: !!n.collapsed,
      color: typeof n.color === 'string' ? n.color : null,
      status: n.status === 'draft' || n.status === 'done' ? n.status : 'idea',
      words: typeof n.words === 'number' ? n.words : null,
      order: typeof n.order === 'number' ? n.order : 0,
    });
  }
  return out;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { name?: string; template?: string; data?: { nodes?: unknown[]; viewport?: unknown } }
    | null;
  if (!body) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });

  const name = (body.name ?? 'Untitled Story').slice(0, 120) || 'Untitled Story';

  let doc: unknown;
  const imported = sanitizeNodes(body.data?.nodes);
  if (imported) {
    doc = {
      nodes: imported,
      ...(body.data?.viewport ? { viewport: body.data.viewport } : {}),
    };
  } else if (body.template === 'sanderson-prototype') {
    doc = { nodes: buildSandersonPrototypeSeed() };
  } else if (body.template === 'blank') {
    doc = { nodes: buildBlankSeed() };
  } else {
    doc = { nodes: buildStoryTreeSeed() };
  }

  const map = await db.mindmap.create({
    data: {
      name,
      data: JSON.parse(JSON.stringify(doc)) as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json({ id: map.id, name: map.name });
}

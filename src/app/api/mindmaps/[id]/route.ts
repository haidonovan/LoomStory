import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { mergeLegacyVolumeNodes } from '@/lib/story/migrations';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  const map = await db.mindmap.findUnique({ where: { id } });
  if (!map) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const data = map.data as { nodes?: unknown; viewport?: unknown };
  return NextResponse.json({
    id: map.id,
    name: map.name,
    data: {
      ...data,
      nodes: mergeLegacyVolumeNodes(data.nodes),
    },
    createdAt: map.createdAt,
    updatedAt: map.updatedAt,
  });
}

export async function PUT(request: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as
    | { name?: string; data?: { nodes?: unknown; viewport?: unknown } }
    | null;
  if (!body) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });

  const patch: { name?: string; data?: Prisma.InputJsonValue } = {};
  if (typeof body.name === 'string') patch.name = body.name.slice(0, 120) || 'Untitled Story';
  if (body.data && Array.isArray(body.data.nodes)) {
    const nodes = mergeLegacyVolumeNodes(body.data.nodes);
    patch.data = JSON.parse(JSON.stringify({ ...body.data, nodes })) as Prisma.InputJsonValue;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  try {
    await db.mindmap.update({ where: { id }, data: patch });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    await db.mindmap.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
}

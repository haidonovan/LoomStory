import { NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { node?: string; goal?: string; condition?: string; context?: string }
    | null;
  if (!body || typeof body.node !== 'string') {
    return NextResponse.json({ error: 'A story node is required.' }, { status: 400 });
  }

  const context = typeof body.context === 'string' ? body.context.slice(0, 6000) : '';
  try {
    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [
        {
          role: 'system',
          content:
            'You are a concise story-structure reviewer. Return only a JSON array of 2 to 5 short, actionable checklist strings. Base every item on the supplied node, goal, condition, and writer context. Do not invent story facts. If no writer context was supplied, make checklist questions that help the writer check the goal and condition.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            node: body.node.slice(0, 300),
            goal: typeof body.goal === 'string' ? body.goal.slice(0, 500) : '',
            condition: typeof body.condition === 'string' ? body.condition.slice(0, 1000) : '',
            writerContext: context,
          }),
        },
      ],
      thinking: { type: 'disabled' },
      temperature: 0.2,
    });

    const content = completion.choices?.[0]?.message?.content;
    const responseText = Array.isArray(content)
      ? content.map((part: { text?: string }) => part.text ?? '').join('\n')
      : String(content ?? '');
    const json = responseText.match(/\[[\s\S]*\]/)?.[0];
    if (!json) throw new Error('AI returned no checklist.');

    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) throw new Error('AI returned an invalid checklist.');
    const items = parsed
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().slice(0, 240))
      .filter(Boolean)
      .filter((item, index, list) => list.indexOf(item) === index)
      .slice(0, 5);

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: 'AI checklist failed. Check the Z AI configuration and try again.' },
      { status: 503 },
    );
  }
}

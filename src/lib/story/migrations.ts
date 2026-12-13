/**
 * Convert maps saved before Arc and Volume became the same level. Legacy
 * Volume nodes are folded into their parent Arc, and their children are
 * promoted. Custom Volume text is retained on the Arc.
 */
export function mergeLegacyVolumeNodes(raw: unknown): unknown {
  if (!Array.isArray(raw)) return raw;

  const source = raw.filter((item): item is Record<string, unknown> =>
    !!item && typeof item === 'object' && !Array.isArray(item),
  );
  const volumes = source.filter((node) => node.type === 'volume');
  if (volumes.length === 0) return raw;

  const volumeIds = new Set(volumes.map((node) => node.id).filter((id): id is string => typeof id === 'string'));
  const migrated = source
    .filter((node) => node.type !== 'volume')
    .map((node) => ({ ...node }));
  const byId = new Map<string, Record<string, unknown>>(
    migrated
      .filter((node) => typeof node.id === 'string')
      .map((node) => [node.id as string, node] as const),
  );
  const childrenByVolume = new Map<string, Record<string, unknown>[]>();
  for (const volume of volumes) {
    if (typeof volume.id !== 'string' || typeof volume.parentId !== 'string') continue;
    const moved = source
      .filter((node) => node.parentId === volume.id)
      .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    childrenByVolume.set(volume.id, moved);

    const parent = byId.get(volume.parentId);
    const title = typeof volume.text === 'string' ? volume.text.trim() : '';
    if (parent && title && !/^Volume\s+\d+$/i.test(title)) {
      const currentText = typeof parent.text === 'string' ? parent.text.trim() : '';
      parent.text = currentText ? `${currentText}\n\n${title}` : title;
    }
  }

  const nextOrder = new Map<string, number>();
  for (const node of migrated) {
    if (typeof node.parentId !== 'string') continue;
    const order = Number(node.order ?? 0);
    nextOrder.set(node.parentId, Math.max(nextOrder.get(node.parentId) ?? -1, order));
  }

  for (const volume of volumes) {
    if (typeof volume.id !== 'string' || typeof volume.parentId !== 'string') continue;
    let order = (nextOrder.get(volume.parentId) ?? -1) + 1;
    for (const child of childrenByVolume.get(volume.id) ?? []) {
      if (typeof child.id !== 'string' || volumeIds.has(child.id)) continue;
      const promoted = byId.get(child.id);
      if (!promoted) continue;
      promoted.parentId = volume.parentId;
      promoted.order = order++;
    }
    nextOrder.set(volume.parentId, order - 1);
  }

  return migrated;
}

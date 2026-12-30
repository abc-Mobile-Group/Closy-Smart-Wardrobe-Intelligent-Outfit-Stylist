import { toDateKey } from './date';

type Entry = { worn_date: string; item_ids: string };

/** Khóa ngày của `days` ngày liên tiếp, kết thúc cách hôm nay `offset` ngày (cũ trước, mới sau). */
export function dayKeys(days: number, offset = 0, today: Date = new Date()): string[] {
  return Array.from({ length: days }, (_, i) =>
    toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset - (days - 1 - i))),
  );
}

export function wearStats(entries: Entry[], keys: string[], existingIds: number[]) {
  const exists = new Set(existingIds);
  const byDay = new Map<string, number[]>();
  const counts = new Map<number, number>();
  for (const e of entries) {
    if (!keys.includes(e.worn_date)) continue;
    // Món đã xóa khỏi tủ thì không tính.
    const ids = e.item_ids.split(',').map(Number).filter((id) => exists.has(id));
    byDay.set(e.worn_date, ids);
    ids.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
  }
  const wears = [...counts.values()].reduce((a, b) => a + b, 0);
  return {
    byDay,
    recordedDays: byDay.size,
    wornItems: counts.size,
    repeats: wears - counts.size,
    top: [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3),
  };
}

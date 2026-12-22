export interface WornEntry {
  worn_date: string; // 'YYYY-MM-DD' hoặc ISO
}
export interface ItemUsage {
  last_worn?: string | null;
  wear_count?: number | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Khóa ngày theo giờ máy: YYYY-MM-DD. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toKey(s: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : dayKey(d);
}

function parseDate(s?: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s.includes('T') ? s : s.replace(' ', 'T'));
  return isNaN(d.getTime()) ? null : d;
}

function shiftDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

export interface StreakInfo {
  current: number;
  best: number;
  wornToday: boolean;
}

/** Chuỗi ngày liên tiếp có xác nhận mặc. Hôm nay chưa mặc thì chuỗi vẫn giữ tới hết ngày. */
export function computeStreak(history: WornEntry[], now: Date = new Date()): StreakInfo {
  const days = new Set<string>();
  history.forEach((h) => {
    const k = toKey(h.worn_date);
    if (k) days.add(k);
  });

  const wornToday = days.has(dayKey(now));
  let cursor = wornToday ? now : shiftDays(now, -1);
  let current = 0;
  while (days.has(dayKey(cursor))) {
    current++;
    cursor = shiftDays(cursor, -1);
  }

  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of sorted) {
    const p = parseDate(k + 'T00:00:00');
    if (prev && p && dayKey(shiftDays(p, -1)) === prev) run++;
    else run = 1;
    best = Math.max(best, run);
    prev = k;
  }
  return { current, best, wornToday };
}

export interface UsageInfo {
  used: number;
  total: number;
  percent: number;
}

/** % món đã mặc trong N ngày gần đây (mặc định 30). */
export function computeWardrobeUsage(items: ItemUsage[], now: Date = new Date(), days = 30): UsageInfo {
  const since = shiftDays(now, -days).getTime();
  const used = items.filter((i) => {
    const d = parseDate(i.last_worn);
    return d !== null && d.getTime() >= since;
  }).length;
  const total = items.length;
  return { used, total, percent: total === 0 ? 0 : Math.round((used / total) * 100) };
}

export interface WeeklySummary {
  outfits: number;
  activeDays: number;
  neverWorn: number;
}

/** 7 ngày gần nhất (gồm hôm nay): số lần mặc, số ngày có mặc, số món chưa từng mặc. */
export function computeWeeklySummary(
  history: WornEntry[],
  items: ItemUsage[],
  now: Date = new Date(),
): WeeklySummary {
  const window = new Set<string>();
  for (let i = 0; i < 7; i++) window.add(dayKey(shiftDays(now, -i)));

  let outfits = 0;
  const active = new Set<string>();
  history.forEach((h) => {
    const k = toKey(h.worn_date);
    if (k && window.has(k)) {
      outfits++;
      active.add(k);
    }
  });
  const neverWorn = items.filter((i) => !i.last_worn && !(i.wear_count && i.wear_count > 0)).length;
  return { outfits, activeDays: active.size, neverWorn };
}
export type Reminder = { at: Date; when: 'eve' | 'day' };

/** Nhắc 08:00 hôm trước; đã lỡ giờ đó thì 07:00 đúng ngày; lỡ cả hai thì thôi. */
export function reminderFor(dateKey: string, now: Date = new Date()): Reminder | null {
  const [y, m, d] = dateKey.split('-').map(Number);
  const eve = new Date(y, m - 1, d - 1, 8, 0);
  if (eve > now) return { at: eve, when: 'eve' };
  const day = new Date(y, m - 1, d, 7, 0);
  return day > now ? { at: day, when: 'day' } : null;
}

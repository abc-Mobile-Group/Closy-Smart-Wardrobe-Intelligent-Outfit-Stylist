import { getDb } from '../db/database';
import { EVENT_CONTEXT } from '../engine/suggest';
import { addDays, toKey } from '../utils/eventDate';
import { NotificationService } from './NotificationService';

export { EVENT_CONTEXT };
export const EVENT_TYPES = ['Đám cưới', 'Phỏng vấn', 'Tiệc / Sự kiện', 'Gặp đối tác'] as const;

export interface PlannedEvent {
  id: number;
  date: string; // YYYY-MM-DD
  type: string;
  note: string;
  context: string;
  remind_at: string | null;
  created_at: string;
  outfit_items: string; // id các món đã chọn, phân tách dấu phẩy
  notification_id: string | null;
}

/** Các món của bộ đã lưu cho sự kiện; món đã xóa khỏi tủ thì bỏ qua. */
export function eventOutfit<T extends { id: number }>(ev: Pick<PlannedEvent, 'outfit_items'>, wardrobe: T[]): T[] {
  return (ev.outfit_items || '')
    .split(',')
    .map((id) => wardrobe.find((i) => String(i.id) === id))
    .filter((i): i is T => Boolean(i));
}

export class EventService {
  static async add(input: { date: string; type: string; note?: string }): Promise<number> {
    const db = await getDb();
    const result = await db.runAsync(
      'INSERT INTO planned_events (date, type, note, context, remind_at) VALUES (?, ?, ?, ?, ?)',
      [input.date, input.type, (input.note || '').trim(), EVENT_CONTEXT, addDays(input.date, -1)],
    );
    return result.lastInsertRowId;
  }

  /** Lưu bộ đồ cho sự kiện và đặt lại thông báo. Trả về giờ nhắc, null nếu không nhắc được. */
  static async saveOutfit(id: number, items: { id: number | string; name: string }[]): Promise<Date | null> {
    const db = await getDb();
    const ev = await db.getFirstAsync<PlannedEvent>('SELECT * FROM planned_events WHERE id = ?', [id]);
    if (!ev) return null;
    await db.runAsync('UPDATE planned_events SET outfit_items = ? WHERE id = ?', [items.map((i) => i.id).join(','), id]);
    await NotificationService.cancel(ev.notification_id);
    // Thông báo lỗi không được làm mất bộ đồ vừa lưu.
    const reminder = await NotificationService.scheduleEvent(ev, items.map((i) => i.name)).catch(() => null);
    await db.runAsync('UPDATE planned_events SET notification_id = ? WHERE id = ?', [reminder?.id ?? null, id]);
    return reminder?.at ?? null;
  }

  /** Sự kiện từ hôm nay trở đi, gần nhất trước. */
  static async listUpcoming(): Promise<PlannedEvent[]> {
    const db = await getDb();
    return db.getAllAsync<PlannedEvent>(
      'SELECT * FROM planned_events WHERE date >= ? ORDER BY date ASC, id ASC',
      [toKey()],
    );
  }

  static async remove(id: number): Promise<void> {
    const db = await getDb();
    const ev = await db.getFirstAsync<PlannedEvent>('SELECT * FROM planned_events WHERE id = ?', [id]);
    await NotificationService.cancel(ev?.notification_id);
    await db.runAsync('DELETE FROM planned_events WHERE id = ?', [id]);
  }
}

import { getDb } from '../db/database';
import { toDateKey } from '../utils/date';

export interface HistoryEntry {
  id: number;
  worn_date: string;
  context: string;
  item_ids: string;
}

export interface DailyWearDiff {
  added: number[];
  removed: number[];
  kept: number[];
}

/** Chuẩn hóa danh sách ID món: chỉ giữ số hữu hạn và loại trùng, giữ thứ tự xuất hiện. */
function normalizeIds(ids: number[]): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const id of ids) {
    if (Number.isFinite(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** So sánh bộ đồ cũ và mới trong cùng một ngày để tránh cộng lặp wear_count. */
export function diffDailyWear(prevItemIds: number[], nextItemIds: number[]): DailyWearDiff {
  const prev = normalizeIds(prevItemIds);
  const next = normalizeIds(nextItemIds);
  const prevSet = new Set(prev);
  const nextSet = new Set(next);

  const added = next.filter((id) => !prevSet.has(id));
  const kept = next.filter((id) => prevSet.has(id));
  const removed = prev.filter((id) => !nextSet.has(id));

  return { added, removed, kept };
}

function parseItemIds(raw?: string | null): number[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

export class HistoryService {
  /**
   * Lưu bộ đồ đã mặc (mỗi ngày một bản ghi duy nhất) và đồng bộ last_worn / wear_count trong một transaction.
   * Xác nhận lại cùng ngày sẽ thay thế bản ghi cũ thay vì đếm lặp.
   */
  static async confirmWear(itemIds: number[], context: string, date: string = toDateKey()) {
    const uniqueIds = normalizeIds(itemIds);
    if (uniqueIds.length === 0) return;

    const db = await getDb();
    await db.withTransactionAsync(async () => {
      const existing = await db.getAllAsync<{ id: number; item_ids: string }>(
        'SELECT id, item_ids FROM history WHERE worn_date = ? ORDER BY id DESC',
        [date],
      );
      const prevIds = existing.length > 0 ? parseItemIds(existing[0].item_ids) : [];
      const { added, removed, kept } = diffDailyWear(prevIds, uniqueIds);

      await db.runAsync('DELETE FROM history WHERE worn_date = ?', [date]);
      await db.runAsync(
        'INSERT INTO history (worn_date, context, item_ids) VALUES (?, ?, ?)',
        [date, context, uniqueIds.join(',')],
      );

      for (const id of added) {
        await db.runAsync(
          'UPDATE items SET last_worn = CASE WHEN last_worn IS NULL OR last_worn < ? THEN ? ELSE last_worn END, wear_count = wear_count + 1 WHERE id = ?',
          [date, date, id],
        );
      }

      for (const id of kept) {
        await db.runAsync(
          'UPDATE items SET last_worn = CASE WHEN last_worn IS NULL OR last_worn < ? THEN ? ELSE last_worn END WHERE id = ?',
          [date, date, id],
        );
      }

      for (const id of removed) {
        const latest = await db.getFirstAsync<{ worn_date: string }>(
          "SELECT worn_date FROM history WHERE ',' || item_ids || ',' LIKE ? ORDER BY worn_date DESC LIMIT 1",
          [`%,${id},%`],
        );
        await db.runAsync(
          'UPDATE items SET wear_count = MAX(0, wear_count - 1), last_worn = ? WHERE id = ?',
          [latest?.worn_date ?? null, id],
        );
      }
    });
  }

  /** Ngày đã mặc của toàn bộ lịch sử (cho thẻ Chuỗi ngày, Tuần này). */
  static async getAllDates(): Promise<{ worn_date: string }[]> {
    const db = await getDb();
    return db.getAllAsync<{ worn_date: string }>(
      'SELECT worn_date FROM history ORDER BY worn_date DESC',
    );
  }
  
  /** Các bản ghi trong tháng (month: 0-11), mới nhất trước. */
  static async getMonth(year: number, month: number): Promise<HistoryEntry[]> {
    const db = await getDb();
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-%`;
    return db.getAllAsync<HistoryEntry>(
      'SELECT * FROM history WHERE worn_date LIKE ? ORDER BY id DESC',
      [prefix],
    );
  }
}

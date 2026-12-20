import { describe, test, expect, beforeEach, jest } from '@jest/globals';

type HistoryRow = { id: number; worn_date: string; context: string; item_ids: string };
type ItemRow = { id: number; last_worn: string | null; wear_count: number };

const state: {
  nextId: number;
  history: HistoryRow[];
  items: Map<number, ItemRow>;
} = {
  nextId: 1,
  history: [],
  items: new Map(),
};

const mockDb = {
  async withTransactionAsync(fn: () => Promise<void>) {
    await fn();
  },
  async getAllAsync(sql: string, params: any[]) {
    if (sql.includes('FROM history WHERE worn_date = ?')) {
      const date = params[0];
      return state.history
        .filter((h) => h.worn_date === date)
        .sort((a, b) => b.id - a.id);
    }
    if (sql.includes('FROM history WHERE worn_date LIKE ?')) {
      const prefix = String(params[0]).replace('%', '');
      return state.history
        .filter((h) => h.worn_date.startsWith(prefix))
        .sort((a, b) => b.id - a.id);
    }
    return [];
  },
  async getFirstAsync(sql: string, params: any[]) {
    if (sql.includes("',' || item_ids || ',' LIKE ?")) {
      const token = String(params[0]).replace(/%/g, '');
      const match = state.history
        .filter((h) => `,${h.item_ids},`.includes(token))
        .sort((a, b) => b.worn_date.localeCompare(a.worn_date))[0];
      return match ? { worn_date: match.worn_date } : null;
    }
    return null;
  },
  async runAsync(sql: string, params: any[]) {
    if (sql.startsWith('DELETE FROM history WHERE worn_date = ?')) {
      state.history = state.history.filter((h) => h.worn_date !== params[0]);
      return;
    }
    if (sql.startsWith('INSERT INTO history')) {
      state.history.push({
        id: state.nextId++,
        worn_date: params[0],
        context: params[1],
        item_ids: params[2],
      });
      return;
    }
    if (sql.includes('wear_count = wear_count + 1')) {
      const [date, , id] = params;
      const item = state.items.get(id);
      if (item) {
        item.wear_count += 1;
        if (!item.last_worn || item.last_worn < date) item.last_worn = date;
      }
      return;
    }
    if (sql.includes('UPDATE items SET last_worn = CASE')) {
      const [date, , id] = params;
      const item = state.items.get(id);
      if (item && (!item.last_worn || item.last_worn < date)) {
        item.last_worn = date;
      }
      return;
    }
    if (sql.includes('wear_count = MAX(0, wear_count - 1)')) {
      const [lastWorn, id] = params;
      const item = state.items.get(id);
      if (item) {
        item.wear_count = Math.max(0, item.wear_count - 1);
        item.last_worn = lastWorn;
      }
    }
  },
};

jest.mock('../src/db/database', () => ({
  getDb: async () => mockDb,
}));

import { HistoryService, diffDailyWear } from '../src/services/HistoryService';
import { daysSince } from '../src/utils/date';

describe('diffDailyWear', () => {
  test('ngày mới hoàn toàn -> tất cả là added', () => {
    expect(diffDailyWear([], [1, 2, 3])).toEqual({
      added: [1, 2, 3],
      removed: [],
      kept: [],
    });
  });

  test('xác nhận lại cùng bộ đồ -> không added/removed', () => {
    expect(diffDailyWear([1, 2, 3], [3, 1, 2])).toEqual({
      added: [],
      removed: [],
      kept: [3, 1, 2],
    });
  });

  test('đổi 1 món trong ngày -> tách đúng added/removed/kept và lọc trùng/NaN', () => {
    expect(diffDailyWear([1, 2, 2, NaN], [2, 4, 4, Infinity])).toEqual({
      added: [4],
      removed: [1],
      kept: [2],
    });
  });
});

describe('HistoryService.confirmWear', () => {
  beforeEach(() => {
    state.nextId = 1;
    state.history = [];
    state.items = new Map([
      [1, { id: 1, last_worn: null, wear_count: 0 }],
      [2, { id: 2, last_worn: null, wear_count: 0 }],
      [3, { id: 3, last_worn: null, wear_count: 0 }],
    ]);
  });

  test('gọi confirmWear 2 lần cùng 1 bộ trong ngày không cộng lặp wear_count', async () => {
    await HistoryService.confirmWear([1, 2], 'Đi học', '2026-12-20');
    await HistoryService.confirmWear([1, 2], 'Đi làm', '2026-12-20');

    expect(state.history).toHaveLength(1);
    expect(state.history[0].context).toBe('Đi làm');
    expect(state.items.get(1)).toEqual({ id: 1, last_worn: '2026-12-20', wear_count: 1 });
    expect(state.items.get(2)).toEqual({ id: 2, last_worn: '2026-12-20', wear_count: 1 });
  });

  test('đổi sang bộ khác cùng ngày: hoàn lại món cũ, giữ nguyên món chung, cộng món mới', async () => {
    await HistoryService.confirmWear([1, 2], 'Đi học', '2026-12-20');
    await HistoryService.confirmWear([2, 3], 'Đi chơi', '2026-12-20');

    expect(state.history).toHaveLength(1);
    expect(state.history[0].item_ids).toBe('2,3');
    expect(state.items.get(1)).toEqual({ id: 1, last_worn: null, wear_count: 0 });
    expect(state.items.get(2)).toEqual({ id: 2, last_worn: '2026-12-20', wear_count: 1 });
    expect(state.items.get(3)).toEqual({ id: 3, last_worn: '2026-12-20', wear_count: 1 });
  });

  test('đổi món cũ nhưng món cũ vẫn mặc ở ngày trước -> khôi phục last_worn đúng ngày trước', async () => {
    await HistoryService.confirmWear([1, 2], 'Đi học', '2026-12-10');
    await HistoryService.confirmWear([1, 2], 'Đi làm', '2026-12-20');
    await HistoryService.confirmWear([2, 3], 'Đi chơi', '2026-12-20');

    expect(state.items.get(1)).toEqual({ id: 1, last_worn: '2026-12-10', wear_count: 1 });
    expect(state.items.get(2)).toEqual({ id: 2, last_worn: '2026-12-20', wear_count: 2 });
    expect(state.items.get(3)).toEqual({ id: 3, last_worn: '2026-12-20', wear_count: 1 });
  });
});

describe('daysSince', () => {
  test('xử lý cả YYYY-MM-DD lẫn timestamp ISO và trả null khi không hợp lệ', () => {
    expect(daysSince(null)).toBeNull();
    expect(daysSince('invalid')).toBeNull();
    const tenDaysAgo = new Date(Date.now() - 10 * 86_400_000);
    const iso = tenDaysAgo.toISOString();
    expect(daysSince(iso)).toBeGreaterThanOrEqual(9);
    expect(daysSince(iso)).toBeLessThanOrEqual(11);
  });
});

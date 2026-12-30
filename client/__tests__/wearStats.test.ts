import { describe, test, expect } from '@jest/globals';
import { dayKeys, wearStats } from '../src/utils/wearStats';

const today = new Date(2027, 0, 2);

describe('wearStats', () => {
  test('dayKeys đi qua ranh giới năm và kỳ trước nối liền kỳ này', () => {
    expect(dayKeys(3, 0, today)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
    expect(dayKeys(3, 3, today)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30']);
  });

  test('đếm lặp, bỏ ngày ngoài kỳ và món đã xóa', () => {
    const s = wearStats(
      [
        { worn_date: '2026-12-31', item_ids: '1,2' },
        { worn_date: '2027-01-02', item_ids: '1,3,99' },
        { worn_date: '2026-12-01', item_ids: '2' },
      ],
      dayKeys(7, 0, today),
      [1, 2, 3],
    );
    expect([s.recordedDays, s.wornItems, s.repeats]).toEqual([2, 3, 1]);
    expect(s.top).toEqual([[1, 2]]);
  });
});

import { describe, test, expect } from '@jest/globals';
import { pickDiverse } from '../src/services/OutfitService';

describe('pickDiverse', () => {
  test('dùng chung áo khoác không làm mất sự đa dạng', () => {
    const it = (id: number, category: string, name = category) => ({ id, category, name });
    const jacket = it(9, 'Áo', 'Áo khoác');
    const outfit = (score: number, a: number, b: number): any => ({
      score, items: [it(a, 'Áo'), it(b, 'Quần'), jacket],
    });
    const picked = pickDiverse([outfit(30, 1, 4), outfit(29, 1, 5), outfit(28, 2, 5)], 2);
    expect(picked.map((o) => o.score)).toEqual([30, 28]);
  });
});

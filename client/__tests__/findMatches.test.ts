import { describe, test, expect } from '@jest/globals';
import { colorById } from '../src/constants/colors';
import { findMatches } from '../src/engine/findMatches';
import { Category, WardrobeItem } from '../src/types/item';

let id = 0;
function item(category: Category, colorId: string, name: string = category): WardrobeItem {
  const c = colorById(colorId)!;
  return {
    id: ++id, name, category, image_path: 'x', color_h: c.h, color_s: c.s, color_l: c.l,
    formality: 2, contexts: '', wear_count: 0, created_at: '2026-01-01 00:00:00',
  };
}

describe('findMatches', () => {
  test('áo mẫu tìm quần, giày, áo khoác; bỏ áo khác và đầm', () => {
    const wardrobe = [item('Quần', 'black'), item('Giày', 'white'), item('Áo', 'gray', 'Áo khoác'), item('Áo', 'white'), item('Đầm', 'white')];
    expect(findMatches(item('Áo', 'white'), wardrobe).map((i) => i.name)).toEqual(['Quần', 'Giày', 'Áo khoác']);
  });

  test('bỏ món chỏi màu', () => {
    expect(findMatches(item('Áo', 'red'), [item('Quần', 'green')])).toHaveLength(0);
  });
});

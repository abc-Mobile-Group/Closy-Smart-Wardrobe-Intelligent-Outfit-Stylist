import { describe, test, expect } from '@jest/globals';
import { ColorHarmonyEngine as E, HSLColor } from '../src/engine/ColorHarmonyEngine';
import { COLOR_PALETTE, colorById } from '../src/constants/colors';
import { clampFormality } from '../src/constants/formality';
import { isBusy, itemColors, parseExtraColors } from '../src/utils/color';

const hsl = (id: string): HSLColor => {
  const c = colorById(id)!;
  return { h: c.h, s: c.s, l: c.l };
};

describe('palette', () => {
  test('26 màu, id không trùng, đen là trung tính', () => {
    expect(COLOR_PALETTE).toHaveLength(26);
    expect(new Set(COLOR_PALETTE.map((c) => c.id)).size).toBe(26);
    expect(E.isNeutral(hsl('black'))).toBe(true);
  });
  test('tông đất là trung tính, màu rực thì không', () => {
    for (const id of ['beige', 'camel', 'brown', 'cream', 'white', 'gray']) expect(E.isNeutral(hsl(id))).toBe(true);
    for (const id of ['red', 'orange', 'mustard', 'olive', 'navy', 'hot-pink']) expect(E.isNeutral(hsl(id))).toBe(false);
  });
});

describe('evaluateSets', () => {
  test('món một màu giống hệt evaluateHarmony', () => {
    for (const a of COLOR_PALETTE) for (const b of COLOR_PALETTE) {
      const x = { h: a.h, s: a.s, l: a.l }; const y = { h: b.h, s: b.s, l: b.l };
      expect(E.evaluateSets([x], [y]).score).toBe(E.evaluateHarmony(x, y).score);
    }
  });
  test('sọc navy + trắng: nền trắng không tính, hợp quần đen/trắng nhưng không hợp quần đỏ', () => {
    const stripe = [hsl('navy'), hsl('white')];
    expect(E.evaluateSets(stripe, [hsl('black')]).score).toBe(3);
    expect(E.evaluateSets(stripe, [hsl('red')]).score).toBe(-2);
  });
  test('họa tiết hoa hồng + xanh lá hợp quần xanh lá (khớp một màu trong họa tiết)', () => {
    const floral = [hsl('white'), hsl('dusty-pink'), hsl('green')];
    expect(E.evaluateSets(floral, [hsl('green')]).score).toBeGreaterThan(0);
  });
  test('hai món đều nhiều màu: tối đa 0 điểm; có clash thì vẫn -2', () => {
    const a = [hsl('navy'), hsl('white')];
    const r = E.evaluateSets(a, [hsl('black'), hsl('white')], true);
    expect(r.score).toBe(0); expect(r.harmonyType).toBe('busy');
    expect(E.evaluateSets(a, [hsl('red'), hsl('white')], true).score).toBe(-2); // navy vs đỏ vẫn xung đột
    expect(E.evaluateSets([hsl('olive'), hsl('green')], [hsl('orange'), hsl('red')], true).score).toBe(-2);
  });
  test('mảng rỗng báo lỗi', () => { expect(() => E.evaluateSets([], [hsl('red')])).toThrow(); });
});

describe('utils/color & formality', () => {
  test('parseExtraColors bỏ phần sai định dạng', () => {
    expect(parseExtraColors('#FFFFFF, #e53935,xyz,#12')).toEqual(['#FFFFFF', '#e53935']);
    expect(parseExtraColors(null)).toEqual([]);
  });
  test('itemColors / isBusy', () => {
    const solid = { color_h: 0, color_s: 0, color_l: 100 };
    expect(itemColors(solid)).toHaveLength(1);
    expect(isBusy({ ...solid, pattern: 'solid' })).toBe(false);
    expect(isBusy({ pattern: 'stripe' })).toBe(true);
    expect(isBusy({ extra_colors: '#FFFFFF' })).toBe(true);
    expect(itemColors({ ...solid, extra_colors: '#E53935' })).toHaveLength(2);
  });
  test('clampFormality giữ dữ liệu cũ 1/3/5 và ép giá trị lạ', () => {
    expect([1, 3, 5].map(clampFormality)).toEqual([1, 3, 5]);
    expect([0, 9, 2.6, 'x', null].map(clampFormality)).toEqual([1, 5, 3, 3, 1]);
  });
});
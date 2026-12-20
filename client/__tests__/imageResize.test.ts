import { describe, test, expect } from '@jest/globals';
import { computeResizeAction } from '../src/services/ImageService';

describe('computeResizeAction', () => {
  test('ảnh ngang lớn -> thu nhỏ theo width', () => {
    expect(computeResizeAction(1600, 1200, 800)).toEqual([{ resize: { width: 800 } }]);
  });

  test('ảnh dọc lớn -> thu nhỏ theo height', () => {
    expect(computeResizeAction(1000, 2400, 800)).toEqual([{ resize: { height: 800 } }]);
  });

  test('ảnh vuông lớn -> thu nhỏ theo width', () => {
    expect(computeResizeAction(1200, 1200, 800)).toEqual([{ resize: { width: 800 } }]);
  });

  test('ảnh nhỏ hơn maxDimension -> không phóng to', () => {
    expect(computeResizeAction(400, 600, 800)).toEqual([]);
  });

  test('kích thước không hợp lệ -> fallback resize theo width', () => {
    expect(computeResizeAction(0, 0, 800)).toEqual([{ resize: { width: 800 } }]);
  });
});

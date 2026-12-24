import { describe, it, expect } from '@jest/globals';
import { computeResizeAction } from '../src/services/ImageService';

describe('computeResizeAction', () => {
  it('scales landscape images by width to maxDimension', () => {
    expect(computeResizeAction(4000, 3000, 900)).toEqual([{ resize: { width: 900 } }]);
  });

  it('scales portrait images by height to maxDimension', () => {
    expect(computeResizeAction(3000, 4000, 900)).toEqual([{ resize: { height: 900 } }]);
  });

  it('does not upscale images already within maxDimension', () => {
    expect(computeResizeAction(76, 76, 900)).toEqual([]);
    expect(computeResizeAction(900, 600, 900)).toEqual([]);
  });

  it('falls back to default width resize for invalid dimensions', () => {
    expect(computeResizeAction(0, 0, 900)).toEqual([{ resize: { width: 900 } }]);
    expect(computeResizeAction(Number.NaN, 500, 900)).toEqual([{ resize: { width: 900 } }]);
  });
});

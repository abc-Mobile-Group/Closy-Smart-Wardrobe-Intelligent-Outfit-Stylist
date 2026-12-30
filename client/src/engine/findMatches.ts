import { WardrobeItem } from '../types/item';
import { isBusy, itemColors } from '../utils/color';
import { ColorHarmonyEngine } from './ColorHarmonyEngine';
import { isBottom, isDress, isTop } from './suggest';

export type Sample = Pick<WardrobeItem, 'name' | 'category' | 'color_h' | 'color_s' | 'color_l' | 'pattern' | 'extra_colors'>;

type Slot = 'top' | 'bottom' | 'dress' | 'shoe' | 'jacket';

function slotOf(p: Sample | WardrobeItem): Slot {
  const it = p as WardrobeItem;
  if (it.category === 'Áo' && /khoác/i.test(it.name || '')) return 'jacket';
  if (isDress(it)) return 'dress';
  if (isTop(it)) return 'top';
  if (isBottom(it)) return 'bottom';
  return 'shoe';
}

/** Những vị trí mặc chung được với nhau. */
const GOES_WITH: Record<Slot, Slot[]> = {
  top: ['bottom', 'shoe', 'jacket'],
  bottom: ['top', 'shoe', 'jacket'],
  dress: ['shoe', 'jacket'],
  shoe: ['top', 'bottom', 'dress'],
  jacket: ['top', 'bottom', 'dress', 'shoe'],
};

/** Các món trong tủ mặc chung được và hợp màu với món mẫu, hợp nhất đứng trước. */
export function findMatches(sample: Sample, wardrobe: WardrobeItem[]): WardrobeItem[] {
  return wardrobe
    .filter((item) => GOES_WITH[slotOf(sample)].includes(slotOf(item)))
    .map((item) => ({
      item,
      score: ColorHarmonyEngine.evaluateSets(itemColors(sample), itemColors(item), isBusy(sample) && isBusy(item)).score,
    }))
    .filter((m) => m.score >= 2)
    .sort((a, b) => b.score - a.score)
    .map((m) => m.item);
}

import { WardrobeItem } from '../types/item';
import { calculateItemContextScore, DisplayItem, mapWardrobeItemToDisplay } from './suggest';

export const outfitSignature = (items: DisplayItem[]) =>
  JSON.stringify(items.map((item) => String(item.id)).sort());

export type Slot = 'dress' | 'top' | 'bottom' | 'shoe' | 'other';

interface Sluggable {
  category: string;
  name?: string;
}

/** Phân loại món vào vị trí trong bộ: đầm liền, áo, quần/váy, giày. */
export function slotOf(item: Sluggable): Slot {
  if (item.category === 'Đầm' || (item.category === 'Váy' && /đầm|dress/i.test(item.name ?? ''))) return 'dress';
  if (item.category === 'Quần' || item.category === 'Váy') return 'bottom';
  if (item.category === 'Áo') return 'top';
  if (item.category === 'Giày') return 'shoe';
  return 'other';
}

/** Bộ có đầm liền thì là bộ một mảnh. Luôn suy ra từ các món hiện có, không dựa vào param cũ. */
export const isOnePieceOutfit = (items: Sluggable[]) => items.some((i) => slotOf(i) === 'dress');

const RANK: Record<Slot, number> = { dress: 0, top: 1, bottom: 2, shoe: 3, other: 4 };

/** Thứ tự cố định để màn hình ghép ảnh đúng chỗ: [đầm, giày] hoặc [áo, quần, giày]. */
export function orderOutfit<T extends Sluggable>(items: T[]): T[] {
  return [...items].sort((a, b) => RANK[slotOf(a)] - RANK[slotOf(b)]);
}

/**
 * Đổi bộ đồ. Đầm liền và áo + quần nằm chung một kho: bộ đang là đầm có thể đổi sang áo + quần
 * và ngược lại, trừ khi món bị khóa chặn việc đó.
 * - Khóa đầm: bộ vẫn là đầm đó.
 * - Khóa áo hoặc quần: bộ phải là áo + quần.
 * - Món chưa khóa ưu tiên đổi sang món chưa có trong bộ hiện tại.
 * Không dùng màu: chọn theo dịp + độ lịch sự, cộng nhiễu ngẫu nhiên để mỗi lần Đổi ra bộ khác.
 */
export function swapOutfit(
  current: DisplayItem[], wardrobe: WardrobeItem[], lockedIds: string[],
  context: string, seen: ReadonlySet<string>, random: () => number = Math.random,
): DisplayItem[] | null {
  const locked = new Set(lockedIds.map(String));
  const currentIds = new Set(current.map((item) => String(item.id)));
  const lockedOf = (s: Slot) => current.find((i) => slotOf(i) === s && locked.has(String(i.id)));
  const lockedDress = lockedOf('dress');
  const lockedTop = lockedOf('top');
  const lockedBottom = lockedOf('bottom');
  const lockedShoe = lockedOf('shoe');
  const currentShoe = current.find((i) => slotOf(i) === 'shoe');

  /** Kho của một vị trí: món khóa thì cố định, còn lại ưu tiên món chưa có trong bộ hiện tại. */
  const pool = (s: Slot, fixed?: DisplayItem): DisplayItem[] => {
    if (fixed) return [fixed];
    const all = wardrobe.filter((c) => slotOf(c) === s);
    const fresh = all.filter((c) => !currentIds.has(String(c.id)));
    return (fresh.length ? fresh : all).map(mapWardrobeItemToDisplay);
  };

  const bodies: DisplayItem[][] = [];
  if (!lockedTop && !lockedBottom) {
    for (const dress of pool('dress', lockedDress)) bodies.push([dress]);
  }
  if (!lockedDress) {
    const bottoms = pool('bottom', lockedBottom);
    for (const top of pool('top', lockedTop)) {
      for (const bottom of bottoms) bodies.push([top, bottom]);
    }
  }

  // Chỉ có ô giày khi bộ hiện tại có giày
  let shoes: (DisplayItem | null)[] = [null];
  if (currentShoe) {
    const p = pool('shoe', lockedShoe);
    shoes = p.length ? p : [currentShoe];
  }

  const scoreCache = new Map<string, number>();
  const itemScore = (item: DisplayItem) => {
    const key = String(item.id);
    let v = scoreCache.get(key);
    if (v === undefined) {
      const raw = wardrobe.find((entry) => String(entry.id) === key);
      v = raw ? calculateItemContextScore(raw, context) : 0;
      scoreCache.set(key, v);
    }
    return v;
  };

  const currentSignature = outfitSignature(current);
  let best: DisplayItem[] | null = null;
  let bestScore = -Infinity;
  let bestUnseen: DisplayItem[] | null = null;
  let bestUnseenScore = -Infinity;

  for (const body of bodies) {
    for (const shoe of shoes) {
      const items = shoe ? [...body, shoe] : body;
      const signature = outfitSignature(items);
      if (signature === currentSignature) continue;
      // Lấy trung bình x 3 để bộ đầm (2 món) không bị thiệt so với áo + quần + giày (3 món)
      const mean = items.reduce((total, item) => total + itemScore(item), 0) / items.length;
      const score = mean * 3 + random() * 40;
      if (score > bestScore) { best = items; bestScore = score; }
      if (!seen.has(signature) && score > bestUnseenScore) {
        bestUnseen = items; bestUnseenScore = score;
      }
    }
  }
  const result = bestUnseen ?? best;
  return result ? orderOutfit(result) : null;
}
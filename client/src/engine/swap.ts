import { WardrobeItem } from '../types/item';
import { calculateItemContextScore, DisplayItem, mapWardrobeItemToDisplay } from './suggest';

export const outfitSignature = (items: DisplayItem[]) =>
  JSON.stringify(items.map((item) => String(item.id)).sort());

function slot(item: Pick<DisplayItem, 'category' | 'name'>): string {
  if (item.category === 'Đầm' || (item.category === 'Váy' && /đầm|dress/i.test(item.name))) return 'dress';
  if (item.category === 'Quần' || item.category === 'Váy') return 'bottom';
  return item.category;
}

/** Keep locked slots intact; cycle through unseen alternatives before repeating.
 *  Không dùng màu: chọn theo dịp + độ lịch sự, cộng nhiễu ngẫu nhiên lớn để mỗi lần Đổi ra bộ khác. */
export function swapOutfit(
  current: DisplayItem[], wardrobe: WardrobeItem[], lockedIds: string[],
  context: string, seen: ReadonlySet<string>, random: () => number = Math.random,
): DisplayItem[] | null {
  const currentIds = new Set(current.map((item) => String(item.id)));
  const choices = current.map((item) => {
    if (lockedIds.includes(String(item.id))) return [item];
    const alternatives = wardrobe.filter((candidate) =>
      slot(candidate) === slot(item) && !currentIds.has(String(candidate.id)),
    ).map(mapWardrobeItemToDisplay);
    return alternatives.length ? alternatives : [item];
  });
  let best: DisplayItem[] | null = null;
  let bestScore = -Infinity;
  let bestUnseen: DisplayItem[] | null = null;
  let bestUnseenScore = -Infinity;
  const currentSignature = outfitSignature(current);
  const visit = (items: DisplayItem[]) => {
    if (items.length < choices.length) {
      for (const item of choices[items.length]) {
        if (!items.some((existing) => String(existing.id) === String(item.id))) visit([...items, item]);
      }
      return;
    }
    const signature = outfitSignature(items);
    if (signature === currentSignature) return;
    const score = items.reduce((total, item) => {
      const raw = wardrobe.find((entry) => String(entry.id) === String(item.id));
      return total + (raw ? calculateItemContextScore(raw, context) : 0);
    }, 0) + random() * 40;
    if (score > bestScore) { best = items; bestScore = score; }
    if (!seen.has(signature) && score > bestUnseenScore) {
      bestUnseen = items; bestUnseenScore = score;
    }
  };
  visit([]);
  return bestUnseen ?? best;
}
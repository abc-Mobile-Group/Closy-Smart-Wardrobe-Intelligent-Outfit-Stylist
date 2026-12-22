import type { WeatherData } from './WeatherService';
import type { Category, Formality, WardrobeItem } from '../types/item';
import {
  EVENT_CONTEXT,
  generateOutfitSuggestions,
  isBottom,
  isDress,
  isTop,
  LocalSuggestedOutfit,
  mapWardrobeItemToDisplay,
  matchesContext,
  targetFormality,
} from '../engine/suggest';
import { analyzeGaps, CONTEXT_LIST } from './InsightService';

/** id âm để không bao giờ trùng món thật trong tủ. */
export const TRIAL_ID = -1;
/** Tủ ít hơn ngần này món thì chưa đủ dữ liệu để kết luận. */
export const MIN_ITEMS_FOR_TRIAL = 4;
/** Đã có từng này món cùng loại, cùng mức lịch sự, cùng dịp thì coi là mua trùng. */
export const DUPLICATE_THRESHOLD = 3;

export interface TrialDraft {
  name: string;
  category: Category;
  image_path: string;
  formality: Formality;
  contexts: string[];
}

export type TrialVerdict = 'buy' | 'consider' | 'skip' | 'unknown';

export interface TrialResult {
  enough: boolean;
  verdict: TrialVerdict;
  headline: string;
  notes: string[];
  byContext: { context: string; count: number }[];
  totalOutfits: number;
  samples: LocalSuggestedOutfit[];
  filledGaps: string[];
  similarCount: number;
}

/** Tạo món "ảo" để ghép thử. Không ghi vào DB. */
export function makeTrialItem(d: TrialDraft, now: Date = new Date()): WardrobeItem {
  return {
    id: TRIAL_ID,
    name: d.name.trim() || d.category,
    category: d.category,
    image_path: d.image_path,
    color_h: 0,
    color_s: 0,
    color_l: 50,
    pattern: 'solid',
    extra_colors: '',
    formality: d.formality,
    contexts: d.contexts.length > 0 ? d.contexts.join(',') : 'Mọi dịp',
    last_worn: null,
    wear_count: 0,
    created_at: now.toISOString(),
  };
}

const ctxList = (it: WardrobeItem) =>
  (it.contexts || '').split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);

function sharesContext(a: WardrobeItem, b: WardrobeItem): boolean {
  const x = ctxList(a);
  const y = ctxList(b);
  if (!x.length || !y.length || x.includes('mọi dịp') || y.includes('mọi dịp')) return true;
  return x.some((c) => y.includes(c));
}

/** Chọn tối đa n bộ minh họa, ưu tiên các bộ không trùng món đi kèm. */
function pickSamples(list: LocalSuggestedOutfit[], n: number): LocalSuggestedOutfit[] {
  const sorted = [...list].sort((a, b) => b.score - a.score);
  const trialId = String(TRIAL_ID);
  const used = new Set<string>();
  const out: LocalSuggestedOutfit[] = [];
  for (const o of sorted) {
    if (out.length >= n) break;
    const core = o.items
      .filter((i) => String(i.id) !== trialId && i.category !== 'Giày')
      .map((i) => String(i.id));
    if (core.some((id) => used.has(id))) continue;
    out.push(o);
    core.forEach((id) => used.add(id));
  }
  for (const o of sorted) {
    if (out.length >= n) break;
    if (!out.includes(o)) out.push(o);
  }
  return out;
}

/**
 * Món định mua phối được bao nhiêu bộ với tủ hiện có, cho từng dịp.
 * Chỉ tính một dịp khi chính món mới đúng dịp và lệch mức lịch sự tối đa 1 bậc.
 * Không dùng màu: kết luận chỉ dựa trên dịp, độ lịch sự và loại đồ.
 */
export function analyzeTrial(
  items: WardrobeItem[],
  trial: WardrobeItem,
  weather: WeatherData,
  now: Date = new Date(),
  random: () => number = Math.random,
): TrialResult {
  const withTrial = [...items, trial];
  const trialId = String(TRIAL_ID);
  const isShoe = trial.category === 'Giày';
  const outfitIds = new Set<string>();
  const byContext: { context: string; count: number }[] = [];
  let bestCount = 0;
  let bestList: LocalSuggestedOutfit[] = [];

  for (const ctx of [...CONTEXT_LIST, EVENT_CONTEXT]) {
    const fits =
      matchesContext(trial, ctx) && Math.abs((trial.formality || 3) - targetFormality(ctx)) <= 1;
    let mine: LocalSuggestedOutfit[] = [];

    if (fits) {
      if (isShoe) {
        // Giày đi kèm các bộ sẵn có: thay giày của bộ bằng giày thử
        const trialDisplay = mapWardrobeItemToDisplay(trial);
        mine = generateOutfitSuggestions(items, ctx, weather, now, random).map((o) => ({
          ...o,
          items: [...o.items.filter((i) => i.category !== 'Giày'), trialDisplay],
        }));
      } else {
        mine = generateOutfitSuggestions(withTrial, ctx, weather, now, random).filter((o) =>
          o.items.some((i) => String(i.id) === trialId),
        );
      }
    }

    mine.forEach((o) => outfitIds.add(o.id));
    byContext.push({ context: ctx, count: mine.length });
    if (mine.length > bestCount) {
      bestCount = mine.length;
      bestList = mine;
    }
  }

  const before = analyzeGaps(items);
  const after = analyzeGaps(withTrial);
  const filledGaps = before.filter((g) => !after.some((a) => a.id === g.id)).map((g) => g.title);

  const similarCount = items.filter(
    (i) =>
      i.category === trial.category &&
      (i.formality || 3) === (trial.formality || 3) &&
      sharesContext(i, trial),
  ).length;
  const duplicate = similarCount >= DUPLICATE_THRESHOLD;

  const totalOutfits = outfitIds.size;
  const enough = items.length >= MIN_ITEMS_FOR_TRIAL;
  const notes: string[] = [];
  const best = byContext.reduce((a, b) => (b.count > a.count ? b : a), byContext[0]);
  if (best && best.count > 0) {
    notes.push(`Phối nhiều nhất cho "${best.context}" (${best.count} bộ)`);
  }
  if (filledGaps.length > 0) notes.push(`Lấp chỗ tủ còn thiếu: ${filledGaps.join('; ')}`);
  if (duplicate) {
    notes.push(`Bạn đã có ${similarCount} món cùng loại, cùng mức lịch sự và cùng dịp`);
  }

  let verdict: TrialVerdict;
  let headline: string;
  if (!enough) {
    verdict = 'unknown';
    headline = `Tủ mới có ${items.length} món, cần ít nhất ${MIN_ITEMS_FOR_TRIAL} món để đánh giá chính xác.`;
  } else if (totalOutfits === 0) {
    verdict = 'skip';
    headline = 'Chưa nên mua: món này không phối được bộ nào với tủ hiện tại.';
    const noBottom = !items.some(isBottom) && !items.some(isDress);
    const noTop = !items.some(isTop) && !items.some(isDress);
    if (isTop(trial) && noBottom) notes.push('Tủ chưa có quần hoặc váy để đi cùng');
    else if (isBottom(trial) && noTop) notes.push('Tủ chưa có áo để đi cùng');
    else notes.push('Độ lịch sự hoặc dịp của món này lệch so với đồ bạn đang có');
  } else if ((totalOutfits >= 4 || filledGaps.length > 0) && !duplicate) {
    verdict = 'buy';
    headline = `Nên mua: phối được ${totalOutfits} bộ với đồ sẵn có.`;
  } else {
    verdict = 'consider';
    headline = `Cân nhắc: chỉ phối thêm được ${totalOutfits} bộ.`;
  }

  return {
    enough,
    verdict,
    headline,
    notes,
    byContext,
    totalOutfits,
    samples: pickSamples(bestList, 3),
    filledGaps,
    similarCount,
  };
}
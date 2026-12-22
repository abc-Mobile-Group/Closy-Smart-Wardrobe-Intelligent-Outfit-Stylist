import type { WeatherData } from '../services/WeatherService';
import type { WardrobeItem } from '../types/item';
import { daysAgo } from '../utils/eventDate';

export const EVENT_CONTEXT = 'Sự kiện quan trọng';
/** Món chưa mặc từ ngần này ngày thì được ưu tiên hơn khi bốc ngẫu nhiên (Reuse). */
export const REUSE_AFTER_DAYS = 14;

export interface DisplayItem {
  id: string | number;
  name: string;
  category: 'Áo' | 'Quần' | 'Váy' | 'Đầm' | 'Giày';
  colorName?: string;
  colorHex?: string;
  image: any;
  isDbItem?: boolean;
}

export interface LocalSuggestedOutfit {
  id: string;
  title: string;
  subtitle: string;
  context: string;
  type?: 'one_piece' | 'two_piece';
  harmonyScore?: number;
  harmonyBadge?: string;
  weatherAdvice?: string;
  reasons: string[];
  items: DisplayItem[];
  score: number;
}

/** Mức trang trọng mong muốn theo bối cảnh (thang 1-5). */
export function targetFormality(context: string): number {
  const c = (context || '').toLowerCase();
  if (c.includes('sự kiện')) return 5;
  if (c.includes('đi làm') || c.includes('công sở') || c.includes('hẹn hò')) return 3;
  return 2; // đi học, đi chơi
}

export function calculateWeatherScore(item: DisplayItem, weather: WeatherData): number {
  let score = 0;
  const nameLower = (item.name || '').toLowerCase();
  const cat = item.category;
  const colorLower = (item.colorName || '').toLowerCase();

  const isColdOrRain = weather.temperature < 22 || weather.isRaining;
  const isHot = weather.temperature > 32;

  if (isColdOrRain) {
    if (['khoác', 'hoodie', 'dài tay', 'len', 'cardigan', 'vest'].some((k) => nameLower.includes(k))) score += 35;
    if (cat === 'Quần' || ['jeans', 'dài', 'kaki'].some((k) => nameLower.includes(k))) score += 25;
    if (nameLower.includes('cộc') || nameLower.includes('ngắn tay') || ((cat === 'Váy' || cat === 'Đầm') && weather.isRaining)) {
      score -= 20;
    }
  } else if (isHot) {
    if (['thun', 'cộc tay', 'ngắn tay', 'lụa', 'croptop', 'phông'].some((k) => nameLower.includes(k))) score += 30;
    if (nameLower.includes('short') || nameLower.includes('ngắn') || cat === 'Váy' || cat === 'Đầm') score += 20;
    if (['trắng', 'kem', 'hồng', 'vàng'].some((k) => colorLower.includes(k)) || /(^|\s)be(\s|$)/.test(colorLower)) {
      score += 15;
    }
    if (['khoác', 'hoodie', 'len'].some((k) => nameLower.includes(k))) score -= 40;
  } else {
    score += 10;
  }
  return score;
}

/** Điểm một món theo bối cảnh: nhãn bối cảnh + trừ điểm lệch trang trọng + từ khóa tên. (swap.ts còn dùng) */
export function calculateItemContextScore(item: WardrobeItem, context: string): number {
  let score = 0;
  const nameLower = (item.name || '').toLowerCase();
  const cat = item.category;
  const formality = item.formality || 3;
  const ctxStr = (context || '').toLowerCase();
  const isEvent = ctxStr.includes('sự kiện');

  if (!isEvent) {
    const cleanCtxs = (item.contexts ? item.contexts.split(',') : []).map((c) => c.trim().toLowerCase()).filter(Boolean);
    const hasExplicit = cleanCtxs.some((c) => ctxStr.includes(c) || c.includes(ctxStr));
    if (hasExplicit) score += 45;
    else if (cleanCtxs.length > 0 && !cleanCtxs.some((c) => c.includes('mọi dịp'))) score -= 25;
  }

  score -= 8 * Math.abs(formality - targetFormality(context));

  if (isEvent) {
    if (cat === 'Đầm') score += 20;
    if (['vest', 'blazer', 'sơ mi', 'tây', 'âu', 'loafer', 'giày tây', 'công sở'].some((k) => nameLower.includes(k))) score += 25;
    if (['thun', 'phông', 'short', 'hoodie', 'ba lỗ', 'rách'].some((k) => nameLower.includes(k))) score -= 40;
  } else if (ctxStr.includes('đi làm') || ctxStr.includes('công sở')) {
    if (['sơ mi', 'polo', 'tây', 'kaki', 'âu', 'vest', 'blazer'].some((k) => nameLower.includes(k))) score += 35;
    if (['croptop', 'ba lỗ', 'short', 'rách', 'ngắn'].some((k) => nameLower.includes(k))) score -= 45;
  } else if (ctxStr.includes('hẹn hò')) {
    if (cat === 'Đầm') score += 45;
    else if (cat === 'Váy') score += 30;
  } else if (ctxStr.includes('đi học')) {
    if (['thun', 'phông', 'sơ mi', 'jeans', 'sneaker'].some((k) => nameLower.includes(k))) score += 30;
  } else if (ctxStr.includes('đi chơi')) {
    if (['thun', 'phông', 'croptop', 'short', 'jeans', 'khoác'].some((k) => nameLower.includes(k))) score += 35;
  }
  return score;
}

export function mapWardrobeItemToDisplay(dbItem: WardrobeItem): DisplayItem {
  return {
    id: dbItem.id,
    name: dbItem.name || dbItem.category,
    category: dbItem.category,
    colorName: dbItem.color_name || '',
    colorHex: dbItem.color_hex,
    image: { uri: dbItem.image_path },
    isDbItem: true,
  };
}

export const isDress = (it: WardrobeItem) =>
  it.category === 'Đầm' || (it.category === 'Váy' && /đầm|dress/i.test(it.name || ''));
export const isTop = (it: WardrobeItem) => it.category === 'Áo' && !/khoác/i.test(it.name || '');
export const isBottom = (it: WardrobeItem) => it.category === 'Quần' || (it.category === 'Váy' && !isDress(it));
const isShoe = (it: WardrobeItem) => it.category === 'Giày';

/** Món có gắn đúng dịp (hoặc chưa gắn / "Mọi dịp"). Sự kiện quan trọng không có nhãn riêng nên luôn đúng. */
export function matchesContext(it: WardrobeItem, context: string): boolean {
  const ctx = (context || '').toLowerCase();
  if (ctx.includes('sự kiện')) return true;
  const list = (it.contexts || '').split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);
  if (list.length === 0) return true;
  return list.includes(ctx) || list.includes('mọi dịp');
}

function titleFor(context: string): string {
  const c = context.toLowerCase();
  if (c.includes('sự kiện')) return 'Chỉn chu cho sự kiện';
  if (c.includes('đi làm')) return 'Chỉn chu công sở';
  if (c.includes('hẹn hò')) return 'Cuốn hút hẹn hò';
  if (c.includes('đi chơi')) return 'Phóng khoáng dạo phố';
  return 'Năng động giảng đường';
}

/**
 * Gợi ý phối đồ KHÔNG dùng màu:
 *  1. Lọc món đúng dịp và lệch trang trọng <= 1 bậc so với mức mong muốn (không có món nào đạt thì nới lỏng).
 *  2. Áo và quần/váy chênh nhau <= 1 bậc.
 *  3. Bốc ngẫu nhiên có trọng số: món lâu chưa mặc và hợp thời tiết dễ được chọn hơn.
 * Trả về danh sách đã xáo theo trọng số (score giảm dần) để pickDiverse chọn tối đa 3 bộ.
 */
export function generateOutfitSuggestions(
  dbItems: WardrobeItem[],
  contextName: string,
  weather: WeatherData,
  now: Date = new Date(),
  random: () => number = Math.random,
): LocalSuggestedOutfit[] {
  if (!dbItems || dbItems.length === 0) return [];

  const target = targetFormality(contextName);
  const isEvent = contextName.toLowerCase().includes('sự kiện');
  const ctxLower = contextName.toLowerCase();
  const formalityOk = (it: WardrobeItem) => Math.abs((it.formality || 3) - target) <= 1;
  const fits = (it: WardrobeItem) => matchesContext(it, contextName) && formalityOk(it);
  const pool = (list: WardrobeItem[]) => {
    const strict = list.filter(fits);
    return strict.length > 0 ? strict : list;
  };

  const dresses = pool(dbItems.filter(isDress));
  const tops = pool(dbItems.filter(isTop));
  const bottoms = pool(dbItems.filter(isBottom));
  const shoes = pool(dbItems.filter(isShoe));

  const pickShoe = (main: WardrobeItem): WardrobeItem | null => {
    if (shoes.length === 0) return null;
    const near = shoes.filter((s) => Math.abs((s.formality || 3) - (main.formality || 3)) <= 1);
    const src = near.length > 0 ? near : shoes;
    return src[Math.floor(random() * src.length)];
  };

  const staleOf = (items: WardrobeItem[]) => {
    let best: { it: WardrobeItem; d: number } | null = null;
    for (const it of items) {
      const d = daysAgo(it.last_worn ?? it.created_at, now);
      if (d !== null && d >= REUSE_AFTER_DAYS && (!best || d > best.d)) best = { it, d };
    }
    return best;
  };
  const staleReason = (s: { it: WardrobeItem; d: number }) =>
    `Tái sử dụng: ${s.it.name || s.it.category} ${s.it.last_worn ? `đã ${s.d} ngày chưa mặc` : 'chưa được mặc lần nào'}`;

  /** Khóa bốc ngẫu nhiên có trọng số (Efraimidis-Spirakis): weight lớn thì khóa thường lớn. */
  const rank = (wScore: number, stale: boolean) => {
    const weight = Math.max(0.1, 1 + wScore / 60 + (stale ? 1 : 0));
    return Math.round(Math.pow(random(), 1 / weight) * 1000) / 10;
  };

  const candidates: LocalSuggestedOutfit[] = [];

  // 1. Đầm (one-piece)
  for (const d of dresses) {
    const dd = mapWardrobeItemToDisplay(d);
    const shoe = pickShoe(d);
    const parts = shoe ? [d, shoe] : [d];
    const wScore = calculateWeatherScore(dd, weather);
    const stale = staleOf(parts);
    const reasons: string[] = ['Đầm liền gọn gàng, không cần phối thêm'];
    if (!isEvent && matchesContext(d, contextName)) reasons.push(`Đúng dịp ${ctxLower}`);
    if (formalityOk(d)) reasons.push(`Độ lịch sự hợp ${ctxLower}`);
    if (wScore > 10) reasons.push(`Hợp thời tiết hiện tại (${weather.temperature}°)`);
    if (stale) reasons.push(staleReason(stale));

    candidates.push({
      id: `dress-${d.id}`,
      title: `Duyên dáng ${dd.name} · ${contextName}`,
      subtitle: 'Đầm liền thanh lịch',
      context: contextName,
      type: 'one_piece',
      harmonyScore: 3,
      harmonyBadge: 'Đầm liền',
      weatherAdvice: weather.recommendationAdvice,
      reasons,
      items: parts.map(mapWardrobeItemToDisplay),
      score: rank(wScore, Boolean(stale)),
    });
  }

  // 2. Áo + Quần/Váy (two-piece), ưu tiên cặp chênh trang trọng <= 1 bậc
  const pairs: [WardrobeItem, WardrobeItem][] = [];
  for (const top of tops) for (const bot of bottoms) pairs.push([top, bot]);
  const synced = pairs.filter(([t, b]) => Math.abs((t.formality || 3) - (b.formality || 3)) <= 1);

  for (const [top, bot] of synced.length > 0 ? synced : pairs) {
    const dTop = mapWardrobeItemToDisplay(top);
    const dBot = mapWardrobeItemToDisplay(bot);
    const shoe = pickShoe(bot);
    const parts = shoe ? [top, bot, shoe] : [top, bot];
    const wScore = calculateWeatherScore(dTop, weather) + calculateWeatherScore(dBot, weather);
    const stale = staleOf(parts);

    const reasons: string[] = [];
    if (!isEvent && matchesContext(top, contextName) && matchesContext(bot, contextName)) {
      reasons.push(`Cả hai món đều hợp dịp ${ctxLower}`);
    }
    if (formalityOk(top) && formalityOk(bot)) reasons.push(`Độ lịch sự hợp ${ctxLower}`);
    if ((top.formality || 3) === (bot.formality || 3)) reasons.push('Áo và quần cùng mức trang trọng');
    if (wScore > 20) reasons.push(`Hợp thời tiết hiện tại (${weather.temperature}°)`);
    if (stale) reasons.push(staleReason(stale));
    if (reasons.length === 0) reasons.push('Phối từ những món có sẵn trong tủ');

    candidates.push({
      id: `two-${top.id}-${bot.id}`,
      title: titleFor(contextName),
      subtitle: `${dTop.name} + ${dBot.name}`,
      context: contextName,
      type: 'two_piece',
      harmonyScore: 3,
      harmonyBadge: 'Hợp dịp',
      weatherAdvice: weather.recommendationAdvice,
      reasons,
      items: parts.map(mapWardrobeItemToDisplay),
      score: rank(wScore, Boolean(stale)),
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}
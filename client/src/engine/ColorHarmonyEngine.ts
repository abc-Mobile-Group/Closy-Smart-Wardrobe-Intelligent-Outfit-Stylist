/**
 * ColorHarmonyEngine: bộ quy tắc đo độ hòa hợp màu sắc trên không gian HSL (Local-First).
 *
 * Quy tắc:
 * 1. Màu trung tính: S < 15, L < 15, L > 88, hoặc TÔNG ĐẤT (be, vàng bò, nâu: H 15-50, S <= 45, L 20-88).
 * 2. Khoảng cách góc màu: d = min(|H1 - H2|, 360 - |H1 - H2|).
 * 3. Điểm: có màu trung tính +3 · tương đồng (d < 35°) +3 · tương phản (150° <= d <= 210°) +2 · còn lại -2.
 * 4. Món nhiều màu / họa tiết (evaluateSets):
 *    - Màu nền trung tính của họa tiết không tính nếu món còn màu sắc khác.
 *    - Lấy cặp màu hợp nhất giữa hai món (chỉ cần một màu của họa tiết ăn với món kia).
 *    - Cả hai món đều nhiều màu: tối đa 0 điểm ("dễ rối mắt").
 */

export interface HSLColor {
  h: number; // 0 - 360
  s: number; // 0 - 100
  l: number; // 0 - 100
  name?: string;
  hex?: string;
}

export type HarmonyType = 'neutral' | 'analogous' | 'complementary' | 'clash' | 'busy';

export interface HarmonyScoreResult {
  score: number;
  harmonyType: HarmonyType;
  hueDistance: number;
  isFirstNeutral: boolean;
  isSecondNeutral: boolean;
  title: string;
  description: string;
  badgeText: string;
}

export class ColorHarmonyEngine {
  /** Tông đất: be, vàng bò, nâu, kaki. Trong thời trang chúng hợp gần như mọi màu như màu trung tính. */
  static isEarthTone(color: HSLColor): boolean {
    return color.h >= 15 && color.h <= 50 && color.s <= 45 && color.l >= 20 && color.l <= 88;
  }

  static isNeutral(color: HSLColor): boolean {
    return color.s < 15 || color.l < 15 || color.l > 88 || this.isEarthTone(color);
  }

  static getHueDistance(h1: number, h2: number): number {
    const diff = Math.abs(h1 - h2) % 360;
    return Math.min(diff, 360 - diff);
  }

  /** Chấm điểm hai màu đơn. */
  static evaluateHarmony(color1: HSLColor, color2: HSLColor): HarmonyScoreResult {
    const isNeutral1 = this.isNeutral(color1);
    const isNeutral2 = this.isNeutral(color2);
    const hueDistance = this.getHueDistance(color1.h, color2.h);

    if (isNeutral1 || isNeutral2) {
      return {
        score: 3,
        harmonyType: 'neutral',
        hueDistance,
        isFirstNeutral: isNeutral1,
        isSecondNeutral: isNeutral2,
        title: 'Trung tính an toàn',
        badgeText: '+3 Trung tính',
        description: 'Màu trung tính giúp tổng thể hài hòa, thanh lịch và tôn vinh trang phục đi kèm.',
      };
    }

    if (hueDistance < 35) {
      return {
        score: 3,
        harmonyType: 'analogous',
        hueDistance,
        isFirstNeutral: false,
        isSecondNeutral: false,
        title: 'Tương đồng sắc thái (Tone sur tone)',
        badgeText: '+3 Tone sur tone',
        description: 'Các tông màu liền kề trên vòng tròn màu tạo cảm giác liền mạch, tinh tế và cao ráo.',
      };
    }

    if (hueDistance >= 150 && hueDistance <= 210) {
      return {
        score: 2,
        harmonyType: 'complementary',
        hueDistance,
        isFirstNeutral: false,
        isSecondNeutral: false,
        title: 'Tương phản bổ sung',
        badgeText: '+2 Tương phản',
        description: 'Sự đối lập màu sắc tạo điểm nhấn thị giác mạnh mẽ, trẻ trung và cá tính.',
      };
    }

    return {
      score: -2,
      harmonyType: 'clash',
      hueDistance,
      isFirstNeutral: false,
      isSecondNeutral: false,
      title: 'Xung đột chói gắt',
      badgeText: '-2 Khó phối',
      description: 'Hai màu sắc có góc lệch chênh vênh, dễ gây cảm giác rối mắt nếu không có phụ kiện tiết chế.',
    };
  }

  /** Màu "có tiếng nói" của một món: bỏ màu nền trung tính khi món còn màu sắc khác. */
  static effectiveColors(colors: HSLColor[]): HSLColor[] {
    if (colors.length <= 1) return colors;
    const chromatic = colors.filter((c) => !this.isNeutral(c));
    return chromatic.length > 0 ? chromatic : colors;
  }

  /**
   * Chấm điểm hai món, mỗi món có một hoặc nhiều màu (màu chính đứng đầu).
   * Với món một màu, kết quả y hệt evaluateHarmony.
   */
  static evaluateSets(a: HSLColor[], b: HSLColor[], bothBusy = false): HarmonyScoreResult {
    if (a.length === 0 || b.length === 0) {
      throw new Error('evaluateSets: mỗi món cần ít nhất một màu');
    }
    let best: HarmonyScoreResult | null = null;
    for (const x of this.effectiveColors(a)) {
      for (const y of this.effectiveColors(b)) {
        const r = this.evaluateHarmony(x, y);
        if (!best || r.score > best.score) best = r;
      }
    }
    const result = best as HarmonyScoreResult;
    if (bothBusy && result.score > 0) {
      return {
        ...result,
        score: 0,
        harmonyType: 'busy',
        title: 'Hai món nhiều màu, dễ rối mắt',
        badgeText: '0 Nhiều họa tiết',
        description: 'Nên phối món nhiều màu hoặc họa tiết với một món trơn để bộ đồ không bị rối.',
      };
    }
    return result;
  }

  static hexToHsl(hex: string): HSLColor {
    let cleanHex = hex.replace('#', '');
    if (cleanHex.length === 3) {
      cleanHex = cleanHex.split('').map((c) => c + c).join('');
    }

    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
      hex: `#${cleanHex.toUpperCase()}`,
    };
  }
}
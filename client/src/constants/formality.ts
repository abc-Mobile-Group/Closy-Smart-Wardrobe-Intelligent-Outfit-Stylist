import type { Formality } from '../types/item';

export const FORMALITY_LEVELS: { value: Formality; label: string; short: string; desc: string }[] = [
  { value: 1, label: 'Rất thoải mái', short: 'Ở nhà', desc: 'Đồ ở nhà, thể thao, đi dạo gần nhà' },
  { value: 2, label: 'Thoải mái', short: 'Casual', desc: 'Áo thun, jeans, mặc hằng ngày' },
  { value: 3, label: 'Gọn gàng', short: 'Smart casual', desc: 'Polo, sơ mi, kaki; đi học, cà phê, hẹn hò' },
  { value: 4, label: 'Lịch sự', short: 'Công sở', desc: 'Sơ mi + quần tây, đầm công sở, phỏng vấn' },
  { value: 5, label: 'Trang trọng', short: 'Formal', desc: 'Vest, đầm dạ tiệc, đám cưới' },
];

/** Ép về 1..5 (dữ liệu cũ 1/3/5 vẫn hợp lệ, giá trị lạ về 3). */
export function clampFormality(n: unknown): Formality {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return 3;
  return Math.min(5, Math.max(1, v)) as Formality;
}

export function formalityLabel(n: number): string {
  const l = FORMALITY_LEVELS.find((x) => x.value === n);
  return l ? `${l.value} · ${l.label}` : String(n);
}
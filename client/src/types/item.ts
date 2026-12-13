export type Category = 'Áo' | 'Quần' | 'Váy' | 'Đầm' | 'Giày';

/** 1 rất thoải mái · 2 thoải mái · 3 gọn gàng · 4 lịch sự · 5 trang trọng */
export type Formality = 1 | 2 | 3 | 4 | 5;

export type Pattern = 'solid' | 'stripe' | 'check' | 'floral' | 'print' | 'colorblock';

export type ContextType = 'Đi học' | 'Đi làm' | 'Đi chơi' | 'Hẹn hò';

export interface WardrobeItem {
  id: number;
  name: string;
  category: Category;
  image_path: string;
  color_h: number;     // 0-360 (màu chính)
  color_s: number;     // 0-100
  color_l: number;     // 0-100
  color_hex?: string;
  color_name?: string;
  pattern?: Pattern;       // 'solid' = một màu
  extra_colors?: string;   // HEX màu phụ, phân tách dấu phẩy: "#FFFFFF,#E53935"
  formality: Formality;
  contexts: string;     // Chuỗi phân tách bằng dấu phẩy: "Đi học,Đi làm"
  last_worn?: string | null;
  wear_count: number;
  created_at: string;
}

export interface CreateItemDTO {
  name: string;
  category: Category;
  image_path: string;
  color_h: number;
  color_s: number;
  color_l: number;
  color_hex?: string;
  color_name?: string;
  pattern?: Pattern;
  extra_colors?: string[];  // HEX
  formality: Formality;
  contexts: string[];
}

/** Dùng chung cho store, service, repository và modal chỉnh sửa. */
export interface UpdateItemData {
  name?: string;
  category?: Category;
  color_name?: string;
  color_hex?: string;
  pattern?: Pattern;
  extra_colors?: string[];  // HEX
  formality?: Formality;
  contexts?: string[];
}
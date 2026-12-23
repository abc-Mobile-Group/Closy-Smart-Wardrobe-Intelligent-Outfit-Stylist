import { getDb } from '../db/database';
import { FileRepository } from './FileRepository';
import { CreateItemDTO, UpdateItemData, WardrobeItem } from '../types/item';

const withUri = (r: WardrobeItem): WardrobeItem => ({
  ...r,
  image_path: FileRepository.resolveUri(r.image_path),
});

export class ItemRepository {
  static async create(dto: CreateItemDTO): Promise<WardrobeItem> {
    const db = await getDb();
    const contextsStr = dto.contexts.join(',');

    const result = await db.runAsync(
      `INSERT INTO items (
        name, category, image_path, color_h, color_s, color_l, color_hex, color_name,
        pattern, extra_colors, formality, contexts, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        dto.name, dto.category, dto.image_path,
        dto.color_h, dto.color_s, dto.color_l,
        dto.color_hex || null, dto.color_name || null,
        dto.pattern ?? 'solid', (dto.extra_colors ?? []).join(','),
        dto.formality, contextsStr,
      ],
    );

    const insertedId = result.lastInsertRowId;
    const item = await this.getById(insertedId);
    if (!item) {
      throw new Error(`Không tìm thấy món đồ vừa tạo với id ${insertedId}`);
    }
    return item;
  }

  static async getById(id: number): Promise<WardrobeItem | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<WardrobeItem>('SELECT * FROM items WHERE id = ?', [id]);
    return row ? withUri(row) : null;
  }

  static async getAll(): Promise<WardrobeItem[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<WardrobeItem>('SELECT * FROM items ORDER BY id DESC');
    return (rows || []).map(withUri);
  }

  static async getByCategory(category: string): Promise<WardrobeItem[]> {
    const db = await getDb();
    if (!category || category === 'Tất cả') {
      return this.getAll();
    }
    const rows = await db.getAllAsync<WardrobeItem>(
      'SELECT * FROM items WHERE category = ? ORDER BY id DESC',
      [category],
    );
    return (rows || []).map(withUri);
  }

  static async delete(id: number): Promise<void> {
    const db = await getDb();
    await db.runAsync('DELETE FROM items WHERE id = ?', [id]);
  }

  /** Không còn đụng tới các cột màu: app không dùng màu nữa. */
  static async update(id: number, data: UpdateItemData): Promise<WardrobeItem | null> {
    const db = await getDb();
    const current = await this.getById(id);
    if (!current) return null;

    const name = (data.name !== undefined ? data.name : current.name) ?? null;
    const category = (data.category !== undefined ? data.category : current.category) ?? null;
    const formality = (data.formality !== undefined ? data.formality : current.formality) ?? 3;
    const contexts = (data.contexts !== undefined ? data.contexts.join(',') : current.contexts) ?? '';

    await db.runAsync(
      `UPDATE items SET name = ?, category = ?, formality = ?, contexts = ? WHERE id = ?`,
      [name, category, formality, contexts, id],
    );
    return this.getById(id);
  }

  static async count(): Promise<number> {
    const db = await getDb();
    const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM items');
    return row?.count || 0;
  }
}
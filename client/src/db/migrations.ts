import type { SQLiteDatabase } from 'expo-sqlite';

// Mỗi phần tử là một phiên bản schema. KHÔNG sửa phần tử cũ, chỉ thêm phần tử mới.
const MIGRATIONS: string[] = [
  // v1
  `CREATE TABLE items (
     id          INTEGER PRIMARY KEY AUTOINCREMENT,
     category    TEXT    NOT NULL,
     image_path  TEXT    NOT NULL,
     color_h     INTEGER NOT NULL,
     color_s     INTEGER NOT NULL,
     color_l     INTEGER NOT NULL,
     formality   INTEGER NOT NULL DEFAULT 3,
     contexts    TEXT    NOT NULL DEFAULT '',
     last_worn   TEXT,
     wear_count  INTEGER NOT NULL DEFAULT 0,
     created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX idx_items_category ON items(category);`,

  // v2: Bổ sung tên món đồ, mã màu HEX và tên hiển thị màu
  `ALTER TABLE items ADD COLUMN name TEXT;
   ALTER TABLE items ADD COLUMN color_name TEXT;
   ALTER TABLE items ADD COLUMN color_hex TEXT;`,

  // v3: lịch sử mặc đồ
  `CREATE TABLE history (
     id         INTEGER PRIMARY KEY AUTOINCREMENT,
     worn_date  TEXT NOT NULL,
     context    TEXT NOT NULL DEFAULT '',
     item_ids   TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX idx_history_date ON history(worn_date);`,

  // v4: sự kiện đã lên lịch (UC7)
  `CREATE TABLE planned_events (
     id         INTEGER PRIMARY KEY AUTOINCREMENT,
     date       TEXT NOT NULL,                       -- YYYY-MM-DD
     type       TEXT NOT NULL,
     note       TEXT NOT NULL DEFAULT '',
     context    TEXT NOT NULL DEFAULT 'Sự kiện quan trọng',
     remind_at  TEXT,                                -- chưa dùng: dành cho thông báo (xem docs/NOTIFICATIONS.md)
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX idx_events_date ON planned_events(date);`,
   // v5: nhiều màu / họa tiết
   `ALTER TABLE items ADD COLUMN pattern TEXT NOT NULL DEFAULT 'solid';
    ALTER TABLE items ADD COLUMN extra_colors TEXT NOT NULL DEFAULT '';`,
];

/**
 * DB đã có bảng nhưng PRAGMA user_version vẫn = 0 (vd cờ bị đặt lại, hoặc chạy dở ở bản build cũ):
 * đoán phiên bản schema thật từ các bảng/cột đang có để không chạy lại "CREATE TABLE items".
 * Mỗi migration chạy trong một transaction nên không thể xảy ra trạng thái nửa chừng trong một phiên bản.
 */
async function detectExistingVersion(db: SQLiteDatabase): Promise<number> {
  const tables = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table'",
  );
  const hasTable = (t: string) => tables.some((x) => x.name === t);
  if (!hasTable('items')) return 0;

  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(items)');
  const hasCol = (c: string) => cols.some((x) => x.name === c);

  let v = 1;
  if (hasCol('name') && hasCol('color_name') && hasCol('color_hex')) v = 2;
  if (v === 2 && hasTable('history')) v = 3;
  if (v === 3 && hasTable('planned_events')) v = 4;
  if (v === 4 && hasCol('pattern') && hasCol('extra_colors')) v = 5;
  return Math.min(v, MIGRATIONS.length);
}

export async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  if (version === 0) {
    const found = await detectExistingVersion(db);
    if (found > 0) {
      await db.execAsync(`PRAGMA user_version = ${found}`);
      version = found;
    }
  }

  while (version < MIGRATIONS.length) {
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
}
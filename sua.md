# Mở rộng màu sắc (26 màu + nhiều màu/họa tiết) và độ lịch sự 1–5

Các file trong thư mục này **chép đè vào repo đúng đường dẫn** (đã chạy thử, xem cuối file).
Phần còn lại là các chỗ sửa tay trong file đang có, làm theo thứ tự dưới đây.

## A. File chép đè / tạo mới

| File | Việc |
| :--- | :--- |
| `client/src/types/item.ts` | `Formality` 1–5, thêm `Pattern`, `UpdateItemData`, 2 trường mới |
| `client/src/constants/colors.ts` (mới) | 26 màu, HSL tính từ HEX, danh sách họa tiết |
| `client/src/constants/formality.ts` (mới) | 5 mức + `clampFormality`, `formalityLabel` |
| `client/src/utils/color.ts` | (file đang rỗng) `itemColors`, `isBusy`, `parseExtraColors` |
| `client/src/components/FormalityPicker.tsx` | (file đang rỗng) chọn mức 1–5 |
| `client/src/components/ColorPicker.tsx` | (file đang rỗng) màu chính + họa tiết + màu phụ |
| `client/src/engine/ColorHarmonyEngine.ts` | tông đất = trung tính, `evaluateSets`, kiểu `'busy'` |
| `client/src/engine/swap.ts` | `outfitHarmony` dùng nhiều màu |
| `client/src/engine/suggest.ts` | dùng `evaluateSets` (3 chỗ), **giữ nguyên** mức mong muốn theo bối cảnh |
| `client/__tests__/colorSets.test.ts` (mới) | 10 test cho phần mới |
| `server/color_extractor.py` | 26 màu, nhận màu đúng, màu phụ, họa tiết |

## B. Sửa tay (client)

### B1. `client/src/db/migrations.ts`: thêm phần tử CUỐI mảng `MIGRATIONS`
```ts
  // v5: nhiều màu / họa tiết
  `ALTER TABLE items ADD COLUMN pattern TEXT NOT NULL DEFAULT 'solid';
   ALTER TABLE items ADD COLUMN extra_colors TEXT NOT NULL DEFAULT '';`,
```
Độ lịch sự **không cần migration** (cột `INTEGER`, không có `CHECK`; dữ liệu cũ 1/3/5 vẫn hợp lệ).

### B2. `client/src/repositories/ItemRepository.ts`
Trong `create`, thay lệnh `db.runAsync(...)`:
```ts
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
```
Thay cả hàm `update`:
```ts
  static async update(id: number, data: UpdateItemData): Promise<WardrobeItem | null> {
    const db = await getDb();
    const current = await this.getById(id);
    if (!current) return null;

    const name = (data.name !== undefined ? data.name : current.name) ?? null;
    const category = (data.category !== undefined ? data.category : current.category) ?? null;
    const color_name = (data.color_name !== undefined ? data.color_name : current.color_name) ?? null;
    const color_hex = (data.color_hex !== undefined ? data.color_hex : current.color_hex) ?? null;
    const formality = (data.formality !== undefined ? data.formality : current.formality) ?? 3;
    const contexts = (data.contexts !== undefined ? data.contexts.join(',') : current.contexts) ?? '';
    const pattern = data.pattern !== undefined ? data.pattern : current.pattern ?? 'solid';
    const extra_colors = data.extra_colors !== undefined ? data.extra_colors.join(',') : current.extra_colors ?? '';

    let { color_h, color_s, color_l } = current;
    if (data.color_hex && data.color_hex.toLowerCase() !== (current.color_hex || '').toLowerCase()) {
      const hsl = ColorHarmonyEngine.hexToHsl(data.color_hex);
      color_h = hsl.h; color_s = hsl.s; color_l = hsl.l;
    }

    await db.runAsync(
      `UPDATE items SET name = ?, category = ?, color_name = ?, color_hex = ?, color_h = ?, color_s = ?, color_l = ?,
        pattern = ?, extra_colors = ?, formality = ?, contexts = ? WHERE id = ?`,
      [name, category, color_name, color_hex, color_h, color_s, color_l, pattern, extra_colors, formality, contexts, id],
    );
    return this.getById(id);
  }
```
Import: `import { CreateItemDTO, UpdateItemData, WardrobeItem } from '../types/item';`

### B3. Dùng chung `UpdateItemData`
Trong `store/wardrobeStore.ts` (interface + `updateItem`) và `services/WardrobeService.ts` (`updateItem`), thay kiểu inline `{ name?: string; category?: string; ... }` bằng `UpdateItemData` (import từ `../types/item`).

### B4. `client/src/api/endpoints.ts` và `services/ImageService.ts`
`endpoints.ts`, trong `ProcessImageResponse`:
```ts
  formality?: 1 | 2 | 3 | 4 | 5;
  pattern?: string;
  extra_colors?: { hex: string; name: string; closest_palette_id: string }[];
```
`ImageService.ts`, trong `ProcessImageResult`: đổi `formality?: Formality` (import từ `../types/item`), thêm
`pattern?: string; extraColors?: { hex: string; name: string; closest_palette_id: string }[];`
và trong nhánh trả về thành công thêm `pattern: res.pattern, extraColors: res.extra_colors,`.

### B5. `client/src/services/InsightService.ts`
```ts
  if (!items.some((i) => i.formality >= 4)) {
    gaps.push({ id: 'no-formal', severity: 'low', title: 'Chưa có món lịch sự/trang trọng', detail: 'Cần ít nhất một món mức 4–5 cho đám cưới, phỏng vấn hoặc sự kiện.' });
  }
```

### B6. `client/app/add-item.tsx`
1. **Xóa** các khai báo cục bộ: `FORMALITY_LEVELS`, `COLOR_PALETTE`, `type PaletteColor`, `COLOR_NAME_KEYWORDS`, `matchColorByName`.
   (Server đã tự ưu tiên tên màu do AI mô tả và trả `closest_palette_id`, nên client không cần đoán lại nữa.)
2. Import:
```ts
import { COLOR_PALETTE, MAX_EXTRA_COLORS, PATTERNS, PaletteColor } from '../src/constants/colors';
import { clampFormality } from '../src/constants/formality';
import FormalityPicker from '../src/components/FormalityPicker';
import ColorPicker from '../src/components/ColorPicker';
import { Category, Formality, Pattern } from '../src/types/item';
```
3. State (cạnh `selectedColorId`):
```ts
  const [pattern, setPattern] = useState<Pattern>('solid');
  const [extraColorIds, setExtraColorIds] = useState<string[]>([]);
```
4. Thay `handleColorChange`, `applyDetectedColor`, `applyAiResult` (dòng `if (result.formality)`):
```ts
  const handleColorChange = (newColor: PaletteColor) => {
    setSelectedColorId(newColor.id);
    setExtraColorIds((prev) => prev.filter((id) => id !== newColor.id));
    const fallback = `${category} ${newColor.name.toLowerCase()}`;
    if (!itemName.trim()) { setItemName(fallback); return; }
    setItemName(swapColorWord(itemName, newColor.name, activeColor.name) ?? fallback);
  };

  const handlePatternChange = (p: Pattern) => {
    setPattern(p);
    if (p === 'solid') setExtraColorIds([]);
  };

  const toggleExtraColor = (c: PaletteColor) =>
    setExtraColorIds((prev) =>
      prev.includes(c.id)
        ? prev.filter((id) => id !== c.id)
        : c.id === selectedColorId || prev.length >= MAX_EXTRA_COLORS ? prev : [...prev, c.id],
    );

  const applyDetectedColor = (result: ProcessImageResult) => {
    const main = COLOR_PALETTE.find((c) => c.id === result.color?.closest_palette_id);
    if (main) setSelectedColorId(main.id);
    const extras = (result.extraColors ?? [])
      .map((e) => e.closest_palette_id)
      .filter((id) => id !== main?.id && COLOR_PALETTE.some((c) => c.id === id))
      .slice(0, MAX_EXTRA_COLORS);
    setExtraColorIds(extras);
    setPattern(PATTERNS.find((p) => p.id === result.pattern)?.id ?? (extras.length ? 'print' : 'solid'));
  };
  // trong applyAiResult:
  if (result.formality) setFormality(clampFormality(result.formality));
```
5. JSX: thay **cả khối "BƯỚC 3: Độ lịch sự"** (từ `<View style={styles.section}>` chứa `labelRow` đến hết `formalityRow`) bằng:
```tsx
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.sectionTitle}>3. Độ lịch sự (Formality)</Text>
            <Text style={styles.highlightVal}>Mức {formality}</Text>
          </View>
          <FormalityPicker value={formality} onChange={setFormality} />
        </View>
```
   và thay **cả khối "Màu sắc"** (từ `labelRow` có `Màu sắc` đến hết `ScrollView` bảng màu) bằng:
```tsx
        <View style={styles.section}>
          <ColorPicker
            selectedId={selectedColorId}
            onSelect={handleColorChange}
            pattern={pattern}
            onPatternChange={handlePatternChange}
            extraIds={extraColorIds}
            onToggleExtra={toggleExtraColor}
          />
        </View>
```
6. `handleSaveToWardrobe`, thêm vào object truyền `addItemToStore`:
```ts
        pattern,
        extra_colors: extraColorIds.map((id) => COLOR_PALETTE.find((c) => c.id === id)?.hex).filter(Boolean) as string[],
```

### B7. `client/src/components/ItemDetailModal.tsx`
1. **Xóa** `FORMALITY_OPTIONS` và `COLOR_PALETTE` cục bộ. Import:
```ts
import { COLOR_PALETTE, MAX_EXTRA_COLORS, PaletteColor, colorByHex, colorById } from '../constants/colors';
import { formalityLabel } from '../constants/formality';
import { parseExtraColors } from '../utils/color';
import FormalityPicker from './FormalityPicker';
import ColorPicker from './ColorPicker';
import { Category, Formality, Pattern, UpdateItemData, WardrobeItem } from '../types/item';
```
   và đổi kiểu `onUpdate` thành `(id: number, data: UpdateItemData) => Promise<void>`.
2. State + nạp dữ liệu:
```ts
  const [pattern, setPattern] = useState<Pattern>('solid');
  const [extraIds, setExtraIds] = useState<string[]>([]);
  // trong useEffect([item]):
  setPattern((item.pattern as Pattern) || 'solid');
  setExtraIds(parseExtraColors(item.extra_colors).map((h) => colorByHex(h)?.id).filter(Boolean) as string[]);
```
   Màu phụ nào không có trong bảng màu mới sẽ bị bỏ khi mở lại (món cũ chưa có màu phụ nên không ảnh hưởng).
3. `handleSave`, thêm vào `onUpdate`: `pattern, extra_colors: extraIds.map((id) => colorById(id)!.hex),`
4. Chế độ sửa: thay khối **Màu sắc** và khối **Độ lịch sự** bằng:
```tsx
                <Text style={styles.label}>Màu sắc ({colorName})</Text>
                <ColorPicker
                  selectedId={colorByHex(colorHex)?.id ?? COLOR_PALETTE.find((c) => c.name === colorName)?.id ?? ''}
                  onSelect={handleSelectColor}
                  pattern={pattern}
                  onPatternChange={(p) => { setPattern(p); if (p === 'solid') setExtraIds([]); }}
                  extraIds={extraIds}
                  onToggleExtra={(c) =>
                    setExtraIds((prev) => prev.includes(c.id) ? prev.filter((x) => x !== c.id)
                      : prev.length >= MAX_EXTRA_COLORS ? prev : [...prev, c.id])}
                />

                <Text style={styles.label}>Độ lịch sự</Text>
                <FormalityPicker value={formality} onChange={setFormality} />
```
   `handleSelectColor` = **thân hàm `onPress` cũ** của vòng `COLOR_PALETTE.map` (đoạn `const oldColor = colorName; setColorHex(c.hex); ...`), kèm một dòng mới:
```ts
  const handleSelectColor = (c: PaletteColor) => {
    setExtraIds((prev) => prev.filter((id) => id !== c.id));
    /* ...dán nguyên thân hàm onPress cũ ở đây... */
  };
```
5. Chế độ xem: đổi chuỗi độ lịch sự thành `{formalityLabel(formality)}`, và dưới "Màu sắc" hiện thêm
   `{parseExtraColors(item.extra_colors).map((h) => <View key={h} style={[styles.colorDot, { backgroundColor: h }]} />)}`.

## C. Sửa tay (server) `server/main.py`

1. Import:
```python
try:
    from color_extractor import (COLOR_NAMES_FOR_PROMPT, PRESET_BY_ID, VALID_PATTERNS,
        build_pattern_and_extras, extract_colors_from_rgba, preset_from_text, preset_to_public)
except ImportError:
    from server.color_extractor import (COLOR_NAMES_FOR_PROMPT, PRESET_BY_ID, VALID_PATTERNS,
        build_pattern_and_extras, extract_colors_from_rgba, preset_from_text, preset_to_public)
```
2. **Xóa** `COLOR_KEYWORD_RULES` và hàm `resolve_clothing_color_preset` cũ, thay bằng (tên hàm giữ nguyên, nơi gọi không đổi):
```python
def resolve_clothing_color_preset(ai_color_name, item_name, fallback_preset: dict) -> dict:
    """Ưu tiên màu AI mô tả, rồi tên món, rồi màu K-Means. Trả preset đầy đủ (có h, s, l)."""
    for source in (ai_color_name, item_name):
        p = preset_from_text(source)
        if p:
            return p
    return PRESET_BY_ID.get(fallback_preset.get("id")) or PRESET_BY_ID["white"]
```
3. Trong prompt của `classify_clothing_with_ollama`, thay hai dòng `"color_name"` và `"formality"` bằng:
```python
            f'    "color_name": "Màu chủ đạo của RIÊNG MÓN ĐỒ (loại trừ tóc, da, nền). Chọn đúng 1 trong: {COLOR_NAMES_FOR_PROMPT}",\n'
            f'    "extra_colors": ["tối đa 2 màu phụ NỔI BẬT của món đồ, chọn từ danh sách trên, khác màu chính; [] nếu món một màu"],\n'
            '    "pattern": "solid" (trơn) hoặc "stripe" (kẻ sọc) hoặc "check" (caro) hoặc "floral" (hoa) hoặc "print" (in hình/họa tiết khác) hoặc "colorblock" (phối khối màu),\n'
            '    "formality": số nguyên 1-5: 1 đồ ở nhà/thể thao, 2 thoải mái hằng ngày (áo thun, jeans), 3 gọn gàng smart casual (polo, sơ mi, kaki), 4 lịch sự công sở (sơ mi + quần tây), 5 trang trọng (vest, đầm dạ tiệc),\n'
```
   và trong dict trả về, thay `"formality": int(parsed.get("formality", 3)),` bằng:
```python
                        "formality": _clamp_formality(parsed.get("formality")),
                        "pattern": parsed.get("pattern") if parsed.get("pattern") in VALID_PATTERNS else None,
                        "extra_colors": [x for x in (parsed.get("extra_colors") or []) if isinstance(x, str)][:3],
```
   cùng hàm (đặt trước `classify_clothing_with_ollama`):
```python
def _clamp_formality(value) -> int:
    try:
        return max(1, min(5, int(round(float(value)))))
    except (TypeError, ValueError):
        return 3
```
4. Trong `process_image`, sau `ai_matched_color = ...` thêm
   `pattern, extras = build_pattern_and_extras(classification, palette, ai_matched_color)`
   và thêm vào dict trả về:
```python
        "pattern": pattern,
        "extra_colors": [preset_to_public(p) for p in extras],
```

## D. Chạy lại
```bash
cd client && npx tsc --noEmit && npm test
cd ../server && pytest -q
docker compose restart api        # main.py và color_extractor.py đang được bind-mount
```
- Nếu test cũ của nhóm kiểm tra tên/ID 11 màu cũ ở server, hoặc có màu **nâu/be** ở test engine, hãy cập nhật cho khớp (nâu, be, vàng bò giờ là trung tính).
- Tùy chọn: nếu muốn "Đi làm" nghiêng về mức 4, sửa `targetFormality` trong `suggest.ts` (`đi làm` → 4) và cập nhật số mong đợi trong `__tests__/suggest.test.ts`.
- Món cũ giữ nguyên: HSL đã lưu, họa tiết mặc định `solid`, độ lịch sự 1/3/5 vẫn hợp lệ.
- Cập nhật `03-Kien-truc.md`: danh sách màu giờ chỉ còn **2 chỗ phải khớp** (`client/src/constants/colors.ts` và `server/color_extractor.py`), không còn 4.

## E. Đã kiểm chứng
- Jest: 10 test mới đạt; 16/16 cặp màu gốc vẫn đúng điểm; `swap.test.cjs` cũ vẫn đạt với engine mới.
- `tsc --strict` sạch cho engine, utils, constants và 2 component (không type-check các màn hình sửa tay).
- Python: 26 màu, đỏ không còn bị nhận thành hồng/nâu, từ khóa khớp nguyên từ ("bermuda" không còn ra Be),
  áo trơn → `solid`, áo sọc 2 màu → có màu phụ, bóng đổ trên áo trắng không bị tính là nhiều màu.
- Chưa chạy: các màn hình `add-item.tsx`, `ItemDetailModal.tsx` sau khi sửa tay, Ollama thật, và `pytest` của nhóm (không có trong file bạn gửi).

Gửi rồi, nhưng danh sách lần trước có lẫn hai file giả lập mà mình đã xóa, nên mình gửi lại bản sạch.

Giờ có 12 file, tất cả nằm trong thư mục `closy-colour-formality/`.

**Chép đè vào repo đúng đường dẫn** (11 file):
- `types/item.ts`
- `constants/colors.ts` (mới)
- `constants/formality.ts` (mới)
- `utils/color.ts`
- `components/FormalityPicker.tsx`
- `components/ColorPicker.tsx`
- `engine/ColorHarmonyEngine.ts`
- `engine/suggest.ts`
- `engine/swap.ts`
- `server/color_extractor.py`
- `__tests__/colorSets.test.ts` (mới)

**Chỉ để đọc:** `HUONG-DAN-SUA.md`. Đây là hướng dẫn các chỗ bạn phải tự sửa trong những file khác:
- `migrations.ts`
- `ItemRepository.ts`
- `add-item.tsx`
- `ItemDetailModal.tsx`
- `main.py`
- một vài file nhỏ như `endpoints.ts`

Mình không gửi file đầy đủ cho các file này vì chúng dài và bạn đã có sẵn bản của mình.

Nếu bạn thấy thêm `WeatherService.ts` hoặc `eventDate.ts` trong danh sách gửi lần trước thì bỏ qua hai file đó. Đó là file giả lập mình dùng để chạy thử, đã xóa khỏi gói. Chép vào repo sẽ đè mất file thật.

Làm theo thứ tự: chép 11 file trước, sửa tay theo `HUONG-DAN-SUA.md`, rồi chạy `npx tsc --noEmit && npm test` và `pytest -q`. Gặp lỗi nào thì gửi mình.
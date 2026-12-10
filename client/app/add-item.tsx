import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../src/constants/theme';
import { ImageService, ProcessImageResult } from '../src/services/ImageService';
import { Category, Formality } from '../src/types/item';
import { useWardrobeStore } from '../src/store/wardrobeStore';
import InlineBanner from '../src/components/InlineBanner';
import PermissionPrompt from '../src/components/PermissionPrompt';

// 5 danh mục chuẩn
const CATEGORIES: { id: Category; label: string; icon: any }[] = [
  { id: 'Áo', label: 'Áo', icon: 'shirt-outline' },
  { id: 'Quần', label: 'Quần', icon: 'file-tray-outline' },
  { id: 'Váy', label: 'Váy', icon: 'woman-outline' },
  { id: 'Đầm', label: 'Đầm', icon: 'sparkles-outline' },
  { id: 'Giày', label: 'Giày', icon: 'footsteps-outline' },
];

// Độ lịch sự: 1, 3, 5
const FORMALITY_LEVELS: { value: Formality; label: string; desc: string }[] = [
  { value: 1, label: '1 · Thoải mái', desc: 'Casual, mặc ở nhà / dạo phố' },
  { value: 3, label: '3 · Lịch sự vừa', desc: 'Smart Casual, đi học / công sở' },
  { value: 5, label: '5 · Trang trọng', desc: 'Formal, tiệc / gặp đối tác' },
];

// Bối cảnh
const CONTEXT_OPTIONS = ['Đi học', 'Đi làm', 'Đi chơi', 'Hẹn hò'] as const;

// Bảng màu chuẩn của Closy
const COLOR_PALETTE = [
  { id: 'white', name: 'Trắng', hex: '#FFFFFF', border: '#E2E8F0', h: 0, s: 0, l: 100 },
  { id: 'cream', name: 'Kem', hex: '#F5F2EB', border: '#E2E8F0', h: 42, s: 35, l: 94 },
  { id: 'dusty-pink', name: 'Hồng phấn', hex: '#D29B9B', h: 0, s: 38, l: 72 },
  { id: 'navy', name: 'Xanh đậm', hex: '#243A63', h: 219, s: 47, l: 26 },
  { id: 'olive', name: 'Ô liu', hex: '#636F4E', h: 82, s: 17, l: 37 },
  { id: 'black', name: 'Đen', hex: '#1E293B', h: 222, s: 47, l: 11 },
  { id: 'gray', name: 'Xám', hex: '#808080', h: 0, s: 0, l: 50 },
  { id: 'brown', name: 'Nâu', hex: '#795548', h: 16, s: 25, l: 38 },
  { id: 'blue', name: 'Xanh dương', hex: '#2196F3', h: 207, s: 90, l: 54 },
  { id: 'red', name: 'Đỏ', hex: '#E53935', h: 1, s: 79, l: 56 },
  { id: 'yellow', name: 'Vàng', hex: '#FDD835', h: 48, s: 98, l: 59 },
];

type PaletteColor = (typeof COLOR_PALETTE)[number];

// Từ khóa trong tên món do AI đặt để đoán màu của riêng món đồ (tránh bị tóc/nền làm sai màu)
const COLOR_NAME_KEYWORDS: Record<string, string[]> = {
  olive: ['ô liu', 'o liu', 'rêu', 'olive'],
  'dusty-pink': ['hồng', 'pink', 'pastel'],
  cream: ['kem', 'be', 'beige'],
  navy: ['xanh đậm', 'navy', 'denim'],
  blue: ['xanh dương', 'xanh biển', 'da trời'],
  black: ['đen'],
  white: ['trắng'],
  brown: ['nâu'],
  gray: ['xám', 'ghi'],
  red: ['đỏ'],
  yellow: ['vàng'],
};

const matchColorByName = (name: string): PaletteColor | undefined => {
  const lower = name.toLowerCase();
  return COLOR_PALETTE.find((c) => COLOR_NAME_KEYWORDS[c.id]?.some((kw) => lower.includes(kw)));
};

/** Đổi từ đầu tên (vd "Áo xanh" → "Quần xanh") nếu tên bắt đầu bằng một danh mục. Trả null nếu không khớp. */
const swapNamePrefix = (name: string, newCat: Category, fromCats: string[]): string | null => {
  const lower = name.toLowerCase();
  const from = fromCats.find((c) => lower.startsWith(c.toLowerCase()));
  return from ? newCat + name.slice(from.length) : null;
};

/** Đổi một từ màu trong tên (không phân biệt hoa thường). Trả null nếu không thấy từ màu nào. */
const swapColorWord = (name: string, newColorName: string, activeName?: string): string | null => {
  const candidates = [activeName, ...COLOR_PALETTE.map((c) => c.name), 'cam', 'rêu'].filter(
    Boolean,
  ) as string[];
  for (const word of candidates) {
    const idx = name.toLowerCase().indexOf(word.toLowerCase());
    if (idx >= 0) {
      return name.slice(0, idx) + newColorName.toLowerCase() + name.slice(idx + word.length);
    }
  }
  return null;
};

export default function AddItemScreen() {
  const router = useRouter();
  // Mở từ thông báo "thiếu danh mục" thì chọn sẵn danh mục còn thiếu
  const { category: categoryParam } = useLocalSearchParams<{ category?: string }>();
  const initialCategory: Category = CATEGORIES.some((c) => c.id === categoryParam)
    ? (categoryParam as Category)
    : 'Áo';
  const addItemToStore = useWardrobeStore((state) => state.addItem);

  // Ảnh & tách nền
  const [currentImageUri, setCurrentImageUri] = useState<string | null>(null);
  const [originalUri, setOriginalUri] = useState<string | null>(null);
  const [processedUri, setProcessedUri] = useState<string | null>(null);
  const [isAiTransparent, setIsAiTransparent] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [aiFailed, setAiFailed] = useState<{ uri: string; message: string } | null>(null);
  const processToken = useRef(0); // đánh số mỗi lần tách nền để bỏ qua kết quả đã bị hủy

  // Thuộc tính trang phục
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<Category>(initialCategory);
  const [formality, setFormality] = useState<Formality>(3);
  const [selectedContexts, setSelectedContexts] = useState<string[]>(['Đi học', 'Đi làm']);
  const [selectedColorId, setSelectedColorId] = useState('white');

  const [isSaving, setIsSaving] = useState(false);
  const [showCameraPrompt, setShowCameraPrompt] = useState(false);

  // Màu đang chọn: một nguồn duy nhất cho giao diện và dữ liệu lưu
  const activeColor = useMemo(
    () => COLOR_PALETTE.find((c) => c.id === selectedColorId) || COLOR_PALETTE[0],
    [selectedColorId],
  );

  const toggleContext = (ctx: string) => {
    setSelectedContexts((prev) =>
      prev.includes(ctx) ? prev.filter((c) => c !== ctx) : [...prev, ctx],
    );
  };

  /** Đổi danh mục và đồng bộ tên gợi ý */
  const handleCategoryChange = (newCat: Category) => {
    setCategory(newCat);
    const fallback = `${newCat} ${activeColor.name.toLowerCase()}`;
    if (!itemName.trim()) {
      setItemName(fallback);
      return;
    }
    const swapped = swapNamePrefix(itemName, newCat, [category, ...CATEGORIES.map((c) => c.id)]);
    setItemName(swapped ?? fallback);
  };

  /** Đổi màu và đồng bộ tên gợi ý (người dùng quyết định 100%) */
  const handleColorChange = (newColor: PaletteColor) => {
    setSelectedColorId(newColor.id);
    const fallback = `${category} ${newColor.name.toLowerCase()}`;
    if (!itemName.trim()) {
      setItemName(fallback);
      return;
    }
    setItemName(swapColorWord(itemName, newColor.name, activeColor.name) ?? fallback);
  };

  /** Điền màu AI nhận diện vào bảng màu; tên món do AI đặt được ưu tiên hơn pixel */
  const applyDetectedColor = (result: ProcessImageResult) => {
    if (!result.color) return;
    const byId = COLOR_PALETTE.find((c) => c.id === result.color?.closest_palette_id);
    const byName = result.name ? matchColorByName(result.name) : undefined;
    const match = byName ?? byId;
    if (match) setSelectedColorId(match.id);
  };

  /** Điền loại, tên, độ lịch sự, dịp mặc do AI gợi ý */
  const applyAiResult = (result: ProcessImageResult) => {
    applyDetectedColor(result);

    const cat = result.category || category;
    if (result.category) setCategory(result.category);

    if (result.name) {
      setItemName(result.name);
    } else {
      const colorName =
        COLOR_PALETTE.find((c) => c.id === result.color?.closest_palette_id)?.name ||
        result.color?.name ||
        'mới';
      setItemName(`${cat} ${colorName.toLowerCase()}`);
    }

    if (result.formality) setFormality(result.formality);
    if (result.contexts && result.contexts.length > 0) setSelectedContexts(result.contexts);
  };

  /** Xử lý ảnh sau khi chụp/chọn: hiện ảnh gốc ngay, tách nền AI ở nền */
  const processImageUri = async (rawUri: string) => {
    const token = ++processToken.current;
    setIsProcessingImage(true);
    setAiFailed(null);
    setOriginalUri(rawUri);
    setProcessedUri(null);
    setCurrentImageUri(rawUri);
    setIsAiTransparent(false);
    try {
      const result = await ImageService.processClothingImage(rawUri);
      if (token !== processToken.current) return; // đã hủy hoặc đã chọn ảnh khác

      // Ảnh không phải trang phục
      if (result.isClothing === false) {
        setOriginalUri(null);
        setCurrentImageUri(null);
        Alert.alert(
          'Không nhận diện được trang phục',
          result.rejectionReason ||
            'Vui lòng chọn hoặc chụp ảnh trang phục để mặc (Áo, Quần, Váy, Giày)!',
        );
        return;
      }

      setAiFailed(result.isFallback ? { uri: rawUri, message: result.errorMessage || '' } : null);

      // Tách nền thành công: lưu riêng ảnh đã tách và mặc định dùng ảnh đó
      if (result.isTransparent) {
        setProcessedUri(result.uri);
        setCurrentImageUri(result.uri);
        setIsAiTransparent(true);
      }

      applyAiResult(result);
    } catch (e: any) {
      if (token !== processToken.current) return;
      console.warn('Lỗi khi xử lý ảnh:', e);
      setAiFailed({ uri: rawUri, message: e?.message || '' });
    } finally {
      if (token === processToken.current) setIsProcessingImage(false);
    }
  };

  /** Hủy tách nền: dùng luôn ảnh gốc, bỏ qua kết quả server trả về sau đó */
  const cancelProcessing = () => {
    processToken.current += 1;
    setIsProcessingImage(false);
  };

  /** Chọn giữa ảnh gốc và ảnh đã tách nền (chỉ khi tách nền đã thành công) */
  const chooseImage = (useOriginal: boolean) => {
    if (useOriginal && originalUri) {
      setCurrentImageUri(originalUri);
      setIsAiTransparent(false);
    } else if (!useOriginal && processedUri) {
      setCurrentImageUri(processedUri);
      setIsAiTransparent(true);
    }
  };

  const askOpenSettings = (what: string) => {
    Alert.alert(
      `Cần quyền ${what}`,
      `Hãy bật quyền ${what} trong Cài đặt, hoặc chọn ảnh từ thư viện.`,
      [
        { text: 'Mở Cài đặt', onPress: () => Linking.openSettings() },
        ...(what === 'máy ảnh'
          ? [{ text: 'Chọn từ thư viện', onPress: () => handleGalleryPick() }]
          : []),
        { text: 'Để sau', style: 'cancel' as const },
      ],
    );
  };

  const friendlyAiError = (msg: string) =>
    /không kết nối|quá chậm/i.test(msg)
      ? 'Không kết nối được máy chủ. Bạn vẫn có thể dùng ảnh gốc, rồi tự chọn màu.'
      : 'Bạn có thể dùng ảnh gốc, rồi tự chọn màu.';

  /** Chạm 1A: Chụp ảnh. Chỉ hiện màn giải thích khi quyền còn "chưa hỏi" */
  const handleCameraCapture = async () => {
    const cur = await ImagePicker.getCameraPermissionsAsync();
    if (cur.status === 'undetermined') {
      setShowCameraPrompt(true);
      return;
    }
    await openCamera();
  };

  const openCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        askOpenSettings('máy ảnh');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.85 });
      if (!res.canceled && res.assets?.length > 0) {
        await processImageUri(res.assets[0].uri);
      }
    } catch (e: any) {
      Alert.alert('Lỗi', 'Không thể mở máy ảnh: ' + (e?.message || ''));
    }
  };

  /** Chạm 1B: Chọn ảnh từ thư viện */
  const handleGalleryPick = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        askOpenSettings('thư viện ảnh');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      });
      if (!res.canceled && res.assets?.length > 0) {
        await processImageUri(res.assets[0].uri);
      }
    } catch (e: any) {
      Alert.alert('Lỗi', 'Không thể mở thư viện: ' + (e?.message || ''));
    }
  };

  /** Chạm cuối: lưu vào SQLite rồi chuyển về tab Tủ đồ */
  const handleSaveToWardrobe = async () => {
    if (isSaving || isProcessingImage) return;

    if (!currentImageUri) {
      Alert.alert('Chưa chọn ảnh', 'Vui lòng chụp ảnh hoặc chọn ảnh trang phục từ thư viện!');
      return;
    }

    setIsSaving(true);
    try {
      await addItemToStore({
        name: itemName.trim() || `${category} ${activeColor.name.toLowerCase()}`,
        category,
        image_path: currentImageUri,
        color_h: activeColor.h,
        color_s: activeColor.s,
        color_l: activeColor.l,
        color_hex: activeColor.hex,
        color_name: activeColor.name,
        formality,
        contexts: selectedContexts.length > 0 ? selectedContexts : ['Mọi dịp'],
      });
      router.replace({ pathname: '/(tabs)/wardrobe', params: { added: '1' } });
    } catch (error: any) {
      Alert.alert('Lỗi lưu trang phục', error?.message || 'Không thể lưu vào tủ đồ. Vui lòng thử lại.');
    } finally {
      setIsSaving(false);
    }
  };

  const busy = isSaving || isProcessingImage;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>Thêm món đồ</Text>
          <Text style={styles.headerSubtitle}>Tối đa 4 chạm · Tự động tách nền & lưu SQLite</Text>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* BƯỚC 1: Chọn hoặc chụp ảnh */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Chọn hình ảnh</Text>
          <View style={styles.methodRow}>
            <Pressable
              style={styles.methodBtn}
              onPress={handleCameraCapture}
              disabled={isProcessingImage}
            >
              <Ionicons name="camera-outline" size={22} color={colors.primary} />
              <Text style={styles.methodBtnText}>Chụp ảnh</Text>
            </Pressable>

            <Pressable
              style={styles.methodBtn}
              onPress={handleGalleryPick}
              disabled={isProcessingImage}
            >
              <Ionicons name="images-outline" size={22} color={colors.primary} />
              <Text style={styles.methodBtnText}>Thư viện</Text>
            </Pressable>
          </View>
        </View>

        {/* Tách nền lỗi: giữ ảnh gốc, có lối thoát */}
        {aiFailed && !isProcessingImage && (
          <InlineBanner
            tone="warning"
            title="Chưa tách được nền."
            message={friendlyAiError(aiFailed.message)}
            actions={[
              { label: 'Dùng ảnh gốc', primary: true, onPress: () => setAiFailed(null) },
              { label: 'Thử lại', onPress: () => processImageUri(aiFailed.uri) },
              { label: 'Chọn ảnh khác', onPress: handleGalleryPick },
            ]}
          />
        )}

        {/* Khung xem trước */}
        <View style={[styles.previewCard, isAiTransparent && styles.previewCardTransparent]}>
          <View style={styles.imageBox}>
            {isProcessingImage ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loadingText}>Đang tách nền AI...</Text>
                <Pressable onPress={cancelProcessing} hitSlop={10}>
                  <Text style={styles.cancelProcText}>Hủy, dùng ảnh gốc</Text>
                </Pressable>
              </View>
            ) : currentImageUri ? (
              <Image
                source={{ uri: currentImageUri }}
                style={styles.previewImg}
                resizeMode="contain"
              />
            ) : (
              <Pressable style={styles.emptyImageBox} onPress={handleGalleryPick}>
                <Ionicons name="cloud-upload-outline" size={32} color={colors.primary} />
                <Text style={styles.emptyImageText}>Chạm để tải ảnh</Text>
              </Pressable>
            )}

            {isAiTransparent && !isProcessingImage && (
              <View style={styles.aiBadge}>
                <Ionicons name="sparkles" size={10} color="#FFFFFF" />
                <Text style={styles.aiBadgeText}>AI Lookbook</Text>
              </View>
            )}
          </View>

          <View style={styles.previewInfo}>
            <TextInput
              style={styles.nameInput}
              value={itemName}
              onChangeText={setItemName}
              placeholder="Nhập tên món đồ..."
              placeholderTextColor={colors.textLight}
            />
            <Text style={styles.previewSub}>
              {currentImageUri ? 'Ảnh chụp/tải lên' : 'Chưa chọn ảnh'} · {category}
            </Text>

            <View style={styles.detectedColorBadge}>
              <View
                style={[
                  styles.detectedColorDot,
                  { backgroundColor: activeColor.hex },
                  activeColor.border ? { borderWidth: 1, borderColor: activeColor.border } : null,
                ]}
              />
              <Text style={styles.detectedColorText}>
                {activeColor.name} ({activeColor.hex})
              </Text>
            </View>

            <Pressable
              style={styles.changeActionBtn}
              onPress={handleGalleryPick}
              disabled={isProcessingImage}
            >
              <Ionicons name="sync-outline" size={13} color={colors.primary} />
              <Text style={styles.changeActionText}>Đổi ảnh khác</Text>
            </Pressable>
          </View>
        </View>

        {/* Chọn giữ ảnh gốc hay ảnh đã tách nền */}
        {processedUri && originalUri && !isProcessingImage && (
          <View style={styles.imageChoiceRow}>
            <Pressable
              style={[styles.choiceChip, isAiTransparent && styles.choiceChipActive]}
              onPress={() => chooseImage(false)}
              accessibilityRole="button"
              accessibilityState={{ selected: isAiTransparent }}
            >
              <Ionicons
                name="sparkles"
                size={14}
                color={isAiTransparent ? colors.onPrimary : colors.textMuted}
              />
              <Text style={[styles.choiceText, isAiTransparent && styles.choiceTextActive]}>
                Ảnh đã tách nền
              </Text>
            </Pressable>
            <Pressable
              style={[styles.choiceChip, !isAiTransparent && styles.choiceChipActive]}
              onPress={() => chooseImage(true)}
              accessibilityRole="button"
              accessibilityState={{ selected: !isAiTransparent }}
            >
              <Ionicons
                name="image-outline"
                size={14}
                color={!isAiTransparent ? colors.onPrimary : colors.textMuted}
              />
              <Text style={[styles.choiceText, !isAiTransparent && styles.choiceTextActive]}>
                Ảnh gốc
              </Text>
            </Pressable>
          </View>
        )}

        {/* BƯỚC 2: Danh mục */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Danh mục trang phục</Text>
          <View style={styles.categoryRow}>
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  style={[styles.categoryBtn, active && styles.categoryBtnActive]}
                  onPress={() => handleCategoryChange(cat.id)}
                >
                  <Ionicons
                    name={cat.icon}
                    size={20}
                    color={active ? colors.onPrimary : colors.textMuted}
                  />
                  <Text style={[styles.categoryBtnText, active && styles.categoryBtnTextActive]}>
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* BƯỚC 3: Độ lịch sự */}
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.sectionTitle}>3. Độ lịch sự (Formality)</Text>
            <Text style={styles.highlightVal}>Mức {formality}</Text>
          </View>
          <View style={styles.formalityRow}>
            {FORMALITY_LEVELS.map((lvl) => {
              const active = formality === lvl.value;
              return (
                <Pressable
                  key={lvl.value}
                  style={[styles.formalityBtn, active && styles.formalityBtnActive]}
                  onPress={() => setFormality(lvl.value)}
                >
                  <Text style={[styles.formalityTitle, active && styles.formalityTitleActive]}>
                    {lvl.label}
                  </Text>
                  <Text style={[styles.formalityDesc, active && styles.formalityDescActive]}>
                    {lvl.desc}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* BƯỚC 4: Bối cảnh */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. Phù hợp dịp nào? (Contexts)</Text>
          <View style={styles.contextsRow}>
            {CONTEXT_OPTIONS.map((ctx) => {
              const active = selectedContexts.includes(ctx);
              return (
                <Pressable
                  key={ctx}
                  style={[styles.contextChip, active && styles.contextChipActive]}
                  onPress={() => toggleContext(ctx)}
                >
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'add-circle-outline'}
                    size={16}
                    color={active ? colors.onPrimary : colors.textMuted}
                  />
                  <Text style={[styles.contextChipText, active && styles.contextChipTextActive]}>
                    {ctx}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Màu sắc */}
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Màu sắc</Text>
            <Text style={styles.highlightVal}>{activeColor.name}</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.paletteScroll}
          >
            {COLOR_PALETTE.map((c) => {
              const active = selectedColorId === c.id;
              return (
                <Pressable
                  key={c.id}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c.hex },
                    c.border ? { borderWidth: 1, borderColor: c.border } : null,
                    active && styles.colorDotActive,
                  ]}
                  onPress={() => handleColorChange(c)}
                >
                  {active && (
                    <Ionicons
                      name="checkmark"
                      size={15}
                      color={c.id === 'white' || c.id === 'cream' ? colors.primary : '#FFFFFF'}
                    />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Cam kết lưu an toàn */}
        <View style={styles.infoAlert}>
          <Ionicons name="save-outline" size={18} color={colors.primary} />
          <Text style={styles.infoAlertText}>
            Dữ liệu trang phục được lưu trữ vĩnh viễn trong SQLite nội bộ thiết bị của bạn.
          </Text>
        </View>
      </ScrollView>

      {/* CHẠM 4: Lưu vào tủ đồ */}
      <View style={styles.bottomBar}>
        <Pressable
          style={[styles.saveBtn, busy && styles.saveBtnDisabled]}
          onPress={handleSaveToWardrobe}
          disabled={busy}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <>
              <Text style={styles.saveBtnText}>Lưu vào tủ đồ</Text>
              <Ionicons name="checkmark-sharp" size={20} color={colors.onPrimary} />
            </>
          )}
        </Pressable>
        <Text style={styles.bottomNote}>
          Hoàn tất thêm trang phục trong 4 chạm nhanh chóng.
        </Text>
      </View>

      <PermissionPrompt
        visible={showCameraPrompt}
        icon="camera-outline"
        title="Cho Closy dùng máy ảnh?"
        message="Closy cần máy ảnh để chụp trang phục của bạn. Ảnh chỉ được dùng để thêm vào tủ đồ."
        confirmLabel="Tiếp tục"
        cancelLabel="Để sau"
        onConfirm={() => {
          setShowCameraPrompt(false);
          openCamera();
        }}
        onCancel={() => setShowCameraPrompt(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: spacing.xs },
  headerTitleGroup: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  headerSubtitle: { fontSize: 12, color: colors.textMuted },

  container: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },

  section: { gap: spacing.xs + 2 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.text },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: colors.text },
  highlightVal: { fontSize: 12, fontWeight: '700', color: colors.primary },

  // Chọn ảnh
  methodRow: { flexDirection: 'row', gap: spacing.sm },
  methodBtn: {
    flex: 1,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 4,
  },
  methodBtnText: { fontSize: 12, fontWeight: '700', color: colors.text },

  // Xem trước
  previewCard: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    borderStyle: 'dashed',
    padding: spacing.md,
    gap: spacing.md,
    alignItems: 'center',
  },
  previewCardTransparent: {
    borderColor: colors.primary,
    backgroundColor: '#F8FCFD',
  },
  imageBox: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
  },
  loadingBox: { alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: 9, color: colors.primary, fontWeight: '700', marginTop: 4 },
  cancelProcText: {
    fontSize: 9,
    color: colors.textMuted,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
  },
  emptyImageBox: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  emptyImageText: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  previewImg: { width: 90, height: 90 },
  aiBadge: {
    position: 'absolute',
    bottom: 3,
    left: 3,
    right: 3,
    backgroundColor: 'rgba(15, 118, 110, 0.88)',
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  aiBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
  previewInfo: { flex: 1, gap: 4 },
  nameInput: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 2,
  },
  previewSub: { fontSize: 12, color: colors.textMuted },
  detectedColorBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  detectedColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detectedColorText: { fontSize: 11, fontWeight: '600', color: colors.primary },
  changeActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  changeActionText: { fontSize: 12, fontWeight: '700', color: colors.primary },

  // Chọn ảnh gốc / ảnh đã tách nền
  imageChoiceRow: { flexDirection: 'row', gap: spacing.xs },
  choiceChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  choiceChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { fontSize: 12, fontWeight: '600', color: colors.chipInactiveText },
  choiceTextActive: { color: colors.chipActiveText, fontWeight: '700' },

  // Danh mục
  categoryRow: { flexDirection: 'row', gap: spacing.xs + 2 },
  categoryBtn: {
    flex: 1,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 4,
  },
  categoryBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  categoryBtnText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  categoryBtnTextActive: { color: colors.onPrimary, fontWeight: '700' },

  // Độ lịch sự
  formalityRow: { flexDirection: 'row', gap: spacing.xs },
  formalityBtn: {
    flex: 1,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 2,
  },
  formalityBtnActive: { backgroundColor: '#F0F9FB', borderColor: colors.primary },
  formalityTitle: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  formalityTitleActive: { color: colors.primary },
  formalityDesc: { fontSize: 9, color: colors.textLight, textAlign: 'center' },
  formalityDescActive: { color: colors.primaryDark },

  // Bối cảnh
  contextsRow: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  contextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  contextChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  contextChipText: { fontSize: 12, fontWeight: '600', color: colors.chipInactiveText },
  contextChipTextActive: { color: colors.chipActiveText },

  // Bảng màu
  paletteScroll: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.xs },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  colorDotActive: { borderWidth: 2.5, borderColor: colors.primary },

  // Thông báo lưu
  infoAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#F0FDF4',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: spacing.sm + 2,
  },
  infoAlertText: { flex: 1, fontSize: 11, color: '#166534', lineHeight: 16 },

  // Thanh lưu
  bottomBar: {
    padding: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    gap: spacing.xs,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
  bottomNote: { fontSize: 10, color: colors.textLight, textAlign: 'center' },
});
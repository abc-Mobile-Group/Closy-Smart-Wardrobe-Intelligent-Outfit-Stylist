import React, { useState } from 'react';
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
import { ImageService } from '../src/services/ImageService';
import { Category, Formality } from '../src/types/item';
import { useWardrobeStore } from '../src/store/wardrobeStore';
import PermissionPrompt from '../src/components/PermissionPrompt';
import FormalityPicker from '../src/components/FormalityPicker';
import { clampFormality } from '../src/constants/formality';

const CATEGORIES: { id: Category; label: string; icon: any }[] = [
  { id: 'Áo', label: 'Áo', icon: 'shirt-outline' },
  { id: 'Quần', label: 'Quần', icon: 'file-tray-outline' },
  { id: 'Váy', label: 'Váy', icon: 'woman-outline' },
  { id: 'Đầm', label: 'Đầm', icon: 'sparkles-outline' },
  { id: 'Giày', label: 'Giày', icon: 'footsteps-outline' },
];

const CONTEXT_OPTIONS = ['Đi học', 'Đi làm', 'Đi chơi', 'Hẹn hò'] as const;

// Không còn nhận diện màu: lưu màu trung tính cố định cho các cột cũ (NOT NULL trong DB).
const NEUTRAL_HSL = { color_h: 0, color_s: 0, color_l: 50 };

export default function AddItemScreen() {
  const router = useRouter();
  const {
    category: categoryParam,
    name: nameParam,
    formality: formalityParam,
    contexts: contextsParam,
    imageUri: imageParam,
  } = useLocalSearchParams<{
    category?: string;
    name?: string;
    formality?: string;
    contexts?: string;
    imageUri?: string;
  }>();
  const initialCategory: Category = CATEGORIES.some((c) => c.id === categoryParam)
    ? (categoryParam as Category)
    : 'Áo';
  const addItemToStore = useWardrobeStore((state) => state.addItem);

  const [imageUri, setImageUri] = useState<string | null>(imageParam ? imageParam : null);
  const [itemName, setItemName] = useState(nameParam ?? '');
  const [category, setCategory] = useState<Category>(initialCategory);
  const [formality, setFormality] = useState<Formality>(clampFormality(Number(formalityParam ?? 3)));
  const [selectedContexts, setSelectedContexts] = useState<string[]>(
    contextsParam ? contextsParam.split(',').filter(Boolean) : ['Đi học', 'Đi làm'],
  );
  const [isSaving, setIsSaving] = useState(false);
  const [showCameraPrompt, setShowCameraPrompt] = useState(false);

  const toggleContext = (ctx: string) =>
    setSelectedContexts((prev) => (prev.includes(ctx) ? prev.filter((c) => c !== ctx) : [...prev, ctx]));

  /** Thu nhỏ ảnh để tiết kiệm bộ nhớ; lỗi thì dùng ảnh gốc. */
  const loadImage = async (rawUri: string) => {
    const { uri } = await ImageService.compressAndResize(rawUri, 1000);
    setImageUri(uri);
  };

  const askOpenSettings = (what: string) => {
    Alert.alert(`Cần quyền ${what}`, `Hãy bật quyền ${what} trong Cài đặt, hoặc chọn ảnh từ thư viện.`, [
      { text: 'Mở Cài đặt', onPress: () => Linking.openSettings() },
      ...(what === 'máy ảnh' ? [{ text: 'Chọn từ thư viện', onPress: () => handleGalleryPick() }] : []),
      { text: 'Để sau', style: 'cancel' as const },
    ]);
  };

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
      if (!res.canceled && res.assets?.length > 0) await loadImage(res.assets[0].uri);
    } catch (e: any) {
      Alert.alert('Lỗi', 'Không thể mở máy ảnh: ' + (e?.message || ''));
    }
  };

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
      if (!res.canceled && res.assets?.length > 0) await loadImage(res.assets[0].uri);
    } catch (e: any) {
      Alert.alert('Lỗi', 'Không thể mở thư viện: ' + (e?.message || ''));
    }
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!imageUri) {
      Alert.alert('Chưa chọn ảnh', 'Vui lòng chụp ảnh hoặc chọn ảnh trang phục từ thư viện!');
      return;
    }
    setIsSaving(true);
    try {
      await addItemToStore({
        name: itemName.trim() || category,
        category,
        image_path: imageUri,
        ...NEUTRAL_HSL,
        pattern: 'solid',
        extra_colors: [],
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>Thêm món đồ</Text>
          <Text style={styles.headerSubtitle}>Chọn ảnh, loại đồ, độ lịch sự và dịp mặc</Text>
        </View>
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Chọn hình ảnh</Text>
          <View style={styles.methodRow}>
            <Pressable style={styles.methodBtn} onPress={handleCameraCapture}>
              <Ionicons name="camera-outline" size={22} color={colors.primary} />
              <Text style={styles.methodBtnText}>Chụp ảnh</Text>
            </Pressable>
            <Pressable style={styles.methodBtn} onPress={handleGalleryPick}>
              <Ionicons name="images-outline" size={22} color={colors.primary} />
              <Text style={styles.methodBtnText}>Thư viện</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.previewCard}>
          <View style={styles.imageBox}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.previewImg} resizeMode="contain" />
            ) : (
              <Pressable style={styles.emptyImageBox} onPress={handleGalleryPick}>
                <Ionicons name="cloud-upload-outline" size={32} color={colors.primary} />
                <Text style={styles.emptyImageText}>Chạm để tải ảnh</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.previewInfo}>
            <TextInput
              style={styles.nameInput}
              value={itemName}
              onChangeText={setItemName}
              placeholder={`Tên món (mặc định: ${category})`}
              placeholderTextColor={colors.textLight}
            />
            <Text style={styles.previewSub}>Ví dụ: Sơ mi trắng, Quần jeans, Áo khoác dù...</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Danh mục trang phục</Text>
          <View style={styles.categoryRow}>
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  style={[styles.categoryBtn, active && styles.categoryBtnActive]}
                  onPress={() => setCategory(cat.id)}
                >
                  <Ionicons name={cat.icon} size={20} color={active ? colors.onPrimary : colors.textMuted} />
                  <Text style={[styles.categoryBtnText, active && styles.categoryBtnTextActive]}>{cat.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.sectionTitle}>3. Độ lịch sự</Text>
            <Text style={styles.highlightVal}>Mức {formality}</Text>
          </View>
          <FormalityPicker value={formality} onChange={setFormality} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. Phù hợp dịp nào?</Text>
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
                  <Text style={[styles.contextChipText, active && styles.contextChipTextActive]}>{ctx}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <Pressable style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]} onPress={handleSave} disabled={isSaving}>
          {isSaving ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <>
              <Text style={styles.saveBtnText}>Lưu vào tủ đồ</Text>
              <Ionicons name="checkmark-sharp" size={20} color={colors.onPrimary} />
            </>
          )}
        </Pressable>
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
  highlightVal: { fontSize: 12, fontWeight: '700', color: colors.primary },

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
  imageBox: {
    width: 110,
    height: 110,
    borderRadius: radius.md,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyImageBox: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  emptyImageText: { fontSize: 10, color: colors.primary, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  previewImg: { width: 106, height: 106 },
  previewInfo: { flex: 1, gap: 4 },
  nameInput: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 2,
  },
  previewSub: { fontSize: 11, color: colors.textMuted },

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

  bottomBar: {
    padding: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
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
});
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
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
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../src/constants/theme';
import { ImageService } from '../src/services/ImageService';
import { WeatherService } from '../src/services/WeatherService';
import { EVENT_CONTEXT } from '../src/engine/suggest';
import { analyzeTrial, makeTrialItem, TRIAL_ID, TrialResult } from '../src/services/TryOnService';
import { Category, Formality } from '../src/types/item';
import { useWardrobeStore } from '../src/store/wardrobeStore';
import PermissionPrompt from '../src/components/PermissionPrompt';
import FormalityPicker from '../src/components/FormalityPicker';

const CATEGORIES: { id: Category; label: string; icon: any }[] = [
  { id: 'Áo', label: 'Áo', icon: 'shirt-outline' },
  { id: 'Quần', label: 'Quần', icon: 'file-tray-outline' },
  { id: 'Váy', label: 'Váy', icon: 'woman-outline' },
  { id: 'Đầm', label: 'Đầm', icon: 'sparkles-outline' },
  { id: 'Giày', label: 'Giày', icon: 'footsteps-outline' },
];
const CONTEXT_OPTIONS = ['Đi học', 'Đi làm', 'Đi chơi', 'Hẹn hò'] as const;

const VERDICT = {
  buy: { icon: 'checkmark-circle', color: '#0D9488', bg: '#F0FDF4', border: '#BBF7D0', label: 'Nên mua' },
  consider: { icon: 'help-circle', color: '#B45309', bg: '#FFFBEB', border: '#FDE68A', label: 'Cân nhắc' },
  skip: { icon: 'close-circle', color: colors.danger, bg: '#FEF2F2', border: '#FECACA', label: 'Chưa nên mua' },
  unknown: { icon: 'information-circle', color: colors.primary, bg: '#F0F9FB', border: '#BAE6FD', label: 'Chưa đủ dữ liệu' },
} as const;

export default function TryOnScreen() {
  const router = useRouter();
    const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { items, loadItems } = useWardrobeStore();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<Category>('Áo');
  const [formality, setFormality] = useState<Formality>(3);
  const [selectedContexts, setSelectedContexts] = useState<string[]>(['Đi học', 'Đi làm']);
  const [showCameraPrompt, setShowCameraPrompt] = useState(false);
  const [result, setResult] = useState<TrialResult | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadItems();
    }, []),
  );

  // Đổi bất kỳ thông tin nào thì kết quả cũ không còn đúng
  useEffect(() => {
    setResult(null);
  }, [imageUri, itemName, category, formality, selectedContexts]);

  const toggleContext = (ctx: string) =>
    setSelectedContexts((prev) => (prev.includes(ctx) ? prev.filter((c) => c !== ctx) : [...prev, ctx]));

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

  const handleAnalyze = () => {
    if (!imageUri) {
      Alert.alert('Chưa chọn ảnh', 'Chọn ảnh món định mua (chụp màn hình Shopee cũng được).');
      return;
    }
    const trial = makeTrialItem({
      name: itemName,
      category,
      image_path: imageUri,
      formality,
      contexts: selectedContexts,
    });
    setResult(analyzeTrial(items, trial, WeatherService.getDefaultWeather()));
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
  };

  const handleAddToWardrobe = () => {
    router.push({
      pathname: '/add-item',
      params: {
        category,
        name: itemName.trim(),
        formality: String(formality),
        contexts: selectedContexts.join(','),
        imageUri: imageUri ?? '',
      },
    });
  };

  const meta = result ? VERDICT[result.verdict] : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>Thử đồ trước khi mua</Text>
          <Text style={styles.headerSubtitle}>Xem món định mua phối được mấy bộ với tủ của bạn</Text>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Ảnh món định mua</Text>
          <View style={styles.methodRow}>
            <Pressable style={styles.methodBtn} onPress={handleGalleryPick}>
              <Ionicons name="images-outline" size={22} color={colors.primary} />
              <Text style={styles.methodBtnText}>Ảnh / ảnh chụp màn hình</Text>
            </Pressable>
            <Pressable style={styles.methodBtn} onPress={handleCameraCapture}>
              <Ionicons name="camera-outline" size={22} color={colors.primary} />
              <Text style={styles.methodBtnText}>Chụp ảnh</Text>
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
            <Text style={styles.previewSub}>Đặt tên cụ thể: Sơ mi trắng, Quần jeans, Áo khoác dù...</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Loại đồ</Text>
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
          <Text style={styles.sectionTitle}>4. Định mặc dịp nào?</Text>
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

        <Pressable style={styles.analyzeBtn} onPress={handleAnalyze} accessibilityRole="button">
          <Ionicons name="shuffle" size={18} color={colors.onPrimary} />
          <Text style={styles.analyzeText}>Thử ghép vào tủ của tôi</Text>
        </Pressable>

        {result && meta && (
          <View style={styles.resultWrap}>
            <View style={[styles.verdictCard, { backgroundColor: meta.bg, borderColor: meta.border }]}>
              <View style={styles.verdictHead}>
                <Ionicons name={meta.icon} size={22} color={meta.color} />
                <Text style={[styles.verdictLabel, { color: meta.color }]}>{meta.label}</Text>
              </View>
              <Text style={styles.verdictHeadline}>{result.headline}</Text>
              {result.notes.map((n) => (
                <View key={n} style={styles.noteRow}>
                  <Ionicons name="ellipse" size={5} color={colors.textMuted} style={{ marginTop: 6 }} />
                  <Text style={styles.noteText}>{n}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Số bộ phối được theo dịp</Text>
            <View style={styles.contextsRow}>
              {result.byContext.map((c) => (
                <View key={c.context} style={[styles.countChip, c.count > 0 && styles.countChipOn]}>
                  <Text style={[styles.countText, c.count > 0 && styles.countTextOn]}>
                    {c.context === EVENT_CONTEXT ? 'Sự kiện' : c.context}: {c.count}
                  </Text>
                </View>
              ))}
            </View>

            {result.samples.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Ghép thử với đồ của bạn</Text>
                <Text style={styles.hintText}>
                  App không chấm màu. Hãy nhìn ảnh ghép bên dưới để tự đánh giá màu có hợp không.
                </Text>
                {result.samples.map((s) => (
                  <View key={s.id} style={styles.sampleCard}>
                    <View style={styles.sampleRow}>
                      {s.items.map((it) => {
                        const isNew = String(it.id) === String(TRIAL_ID);
                        return (
                          <View key={String(it.id)} style={styles.sampleThumbWrap}>
                            <Image
                              source={it.image}
                              style={[styles.sampleThumb, isNew && styles.sampleThumbNew]}
                              resizeMode="contain"
                            />
                            {isNew && <Text style={styles.newBadge}>Món mới</Text>}
                          </View>
                        );
                      })}
                    </View>
                    <Text style={styles.sampleSub} numberOfLines={2}>{s.subtitle}</Text>
                  </View>
                ))}
              </>
            )}

            <Pressable style={styles.buyBtn} onPress={handleAddToWardrobe} accessibilityRole="button">
              <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
              <Text style={styles.buyBtnText}>Đã mua? Thêm vào tủ đồ</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <PermissionPrompt
        visible={showCameraPrompt}
        icon="camera-outline"
        title="Cho Closy dùng máy ảnh?"
        message="Closy cần máy ảnh để chụp món bạn định mua. Ảnh chỉ dùng để thử ghép, không được lưu nếu bạn không thêm vào tủ."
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
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 4,
  },
  methodBtnText: { fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' },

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

  analyzeBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  analyzeText: { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },

  resultWrap: { gap: spacing.sm },
  verdictCard: { borderRadius: radius.md, borderWidth: 1, padding: spacing.md, gap: 6 },
  verdictHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  verdictLabel: { fontSize: 15, fontWeight: '800' },
  verdictHeadline: { fontSize: 13, fontWeight: '600', color: colors.text, lineHeight: 19 },
  noteRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  noteText: { flex: 1, fontSize: 12, color: colors.textMuted, lineHeight: 17 },

  countChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  countChipOn: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  countText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  countTextOn: { color: colors.primary, fontWeight: '700' },

  hintText: { fontSize: 11, color: colors.textMuted },
  sampleCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  sampleRow: { flexDirection: 'row', gap: spacing.xs },
  sampleThumbWrap: { flex: 1, alignItems: 'center', gap: 2 },
  sampleThumb: { width: '100%', height: 90, borderRadius: radius.sm, backgroundColor: '#EAE6E1' },
  sampleThumbNew: { borderWidth: 2, borderColor: colors.primary },
  newBadge: { fontSize: 10, fontWeight: '700', color: colors.primary },
  sampleSub: { fontSize: 12, color: colors.textMuted },

  buyBtn: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: 13,
    borderRadius: radius.md,
    backgroundColor: '#F0F9FB',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#93C5FD',
  },
  buyBtnText: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
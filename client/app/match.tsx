import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../src/constants/theme';
import { colorById, PaletteColor } from '../src/constants/colors';
import { findMatches } from '../src/engine/findMatches';
import { ImageService, ProcessImageResult } from '../src/services/ImageService';
import { MonitoringService } from '../src/services/MonitoringService';
import { useWardrobeStore } from '../src/store/wardrobeStore';
import { Category } from '../src/types/item';
import ColorPicker from '../src/components/ColorPicker';
import InlineBanner from '../src/components/InlineBanner';

const CATEGORIES: Category[] = ['Áo', 'Quần', 'Váy', 'Đầm', 'Giày'];

export default function MatchScreen() {
  const router = useRouter();
  const { items, loadItems } = useWardrobeStore();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessImageResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [category, setCategory] = useState<Category | null>(null);
  const [colorId, setColorId] = useState('');
  const [colorEdited, setColorEdited] = useState(false);
  const [editing, setEditing] = useState(false);
  const token = useRef(0); // bỏ qua kết quả của ảnh cũ

  useFocusEffect(
    React.useCallback(() => {
      loadItems();
    }, [loadItems]),
  );

  const analyze = async (uri: string) => {
    const current = ++token.current;
    setImageUri(uri);
    setResult(null);
    setCategory(null);
    setColorId('');
    setColorEdited(false);
    setEditing(false);
    setProcessing(true);
    MonitoringService.trackEvent('match_check_started');
    const res = await ImageService.processClothingImage(uri);
    if (current !== token.current) return;
    setProcessing(false);
    if (res.isClothing === false) {
      setImageUri(null);
      Alert.alert('Không thấy trang phục', res.rejectionReason || 'Hãy cắt ảnh sát vào món đồ rồi thử lại.');
      return;
    }
    setResult(res);
    if (res.isTransparent) setImageUri(res.uri);
    // Không đoán thay người dùng: thiếu loại hoặc màu thì để trống cho họ chọn.
    setCategory(res.category ?? null);
    setColorId(colorById(res.color?.closest_palette_id)?.id ?? '');
  };

  const pick = async (source: 'library' | 'camera') => {
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Chưa có quyền', 'Hãy bật quyền máy ảnh hoặc thư viện trong Cài đặt.');
        return;
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, quality: 0.85 };
      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (!res.canceled && res.assets?.length) await analyze(res.assets[0].uri);
    } catch (e: any) {
      Alert.alert('Lỗi', e?.message || 'Không mở được ảnh.');
    }
  };

  const color = colorById(colorId);
  const matches = useMemo(() => {
    if (!result || !category || !color) return null;
    return findMatches(
      {
        name: result.name || category,
        category,
        color_h: color.h,
        color_s: color.s,
        color_l: color.l,
        pattern: result.pattern ?? 'solid',
        // Đổi màu bằng tay thì màu phụ AI đoán không còn đáng tin.
        extra_colors: colorEdited ? '' : (result.extraColors ?? []).map((c) => c.hex).join(','),
      },
      items,
    );
  }, [result, category, color, colorEdited, items]);

  // Nhận diện thiếu thì luôn mở phần chọn tay.
  const showEditor = editing || !category || !color;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Quay lại">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Món nào hợp?</Text>
          <Text style={styles.sub}>Chụp món mẫu, xem trong tủ có gì hợp</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <Pressable style={styles.pickBtn} onPress={() => pick('library')} disabled={processing}>
            <Ionicons name="images-outline" size={20} color={colors.primary} />
            <Text style={styles.pickText}>Chọn từ thư viện</Text>
          </Pressable>
          <Pressable style={styles.pickBtn} onPress={() => pick('camera')} disabled={processing}>
            <Ionicons name="camera-outline" size={20} color={colors.primary} />
            <Text style={styles.pickText}>Chụp ảnh</Text>
          </Pressable>
        </View>
        {!imageUri && (
          <Text style={styles.sub}>Mẹo: cắt sát vào món đồ để nhận diện đúng hơn.</Text>
        )}

        {imageUri && <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />}
        {processing && (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.sub}>Đang nhận diện món đồ...</Text>
          </View>
        )}

        {result && (
          <>
            {result.isFallback && (
              <InlineBanner title="Chưa nhận diện trọn vẹn." message="Hãy kiểm tra hoặc tự chọn loại và màu bên dưới." />
            )}

            {category && color && (
              <Pressable style={styles.detected} onPress={() => setEditing(!editing)}>
                <Text style={styles.sub}>Món mẫu: {category} · {color.name}</Text>
                <Text style={styles.link}>{editing ? 'Xong' : 'Nhận sai? Sửa'}</Text>
              </Pressable>
            )}
            {showEditor && (
              <>
                <View style={styles.wrap}>
                  {CATEGORIES.map((c) => (
                    <Pressable key={c} style={[styles.chip, category === c && styles.chipActive]} onPress={() => setCategory(c)}>
                      <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
                <ColorPicker
                  selectedId={colorId}
                  onSelect={(c: PaletteColor) => {
                    setColorId(c.id);
                    setColorEdited(true);
                  }}
                />
              </>
            )}

            {matches === null ? (
              <Text style={styles.label}>Chọn loại và màu của món mẫu.</Text>
            ) : matches.length === 0 ? (
              <Text style={styles.label}>Chưa có món nào trong tủ hợp với món này.</Text>
            ) : (
              <>
                <Text style={styles.label}>{matches.length} món trong tủ hợp</Text>
                <View style={styles.wrap}>
                  {matches.map((i) => (
                    <View key={i.id} style={styles.card}>
                      <Image source={{ uri: i.image_path }} style={styles.thumb} resizeMode="contain" />
                      <Text style={styles.sub} numberOfLines={2}>{i.name}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted },
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', gap: spacing.sm },
  pickBtn: {
    flex: 1, alignItems: 'center', gap: 4, padding: spacing.md,
    borderRadius: radius.md, backgroundColor: colors.primaryLight,
  },
  pickText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  preview: { width: '100%', height: 220, borderRadius: radius.lg, backgroundColor: colors.surfaceSubtle },
  center: { alignItems: 'center', gap: spacing.xs },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  card: { width: '31%', gap: 4 },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.surfaceSubtle },
  detected: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { fontSize: 12, fontWeight: '700', color: colors.primary },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.surfaceSubtle },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.chipInactiveText },
  chipTextActive: { color: colors.onPrimary },
});

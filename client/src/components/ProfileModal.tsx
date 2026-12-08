import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../constants/theme';
import { useAuthStore } from '../store/authStore';
import { useWardrobeStore } from '../store/wardrobeStore';

type ProfileModalProps = {
  visible: boolean;
  onClose: () => void;
};

export default function ProfileModal({ visible, onClose }: ProfileModalProps) {
  const { name, updateName } = useAuthStore();
  const itemCount = useWardrobeStore((s) => s.items.length);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState(name || '');
  const [saving, setSaving] = useState(false);

  const displayName = name || 'Bạn mới';
  const initial = displayName.charAt(0).toUpperCase();

  const handleStartEdit = () => {
    setNewName(name || '');
    setEditing(true);
  };

  const handleSaveName = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    await updateName(newName.trim());
    setSaving(false);
    setEditing(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissOverlay} onPress={onClose} />

        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Hồ sơ của bạn</Text>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.profileSection}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>

            {editing ? (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.nameInput}
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="Nhập tên của bạn"
                  autoFocus
                />
                <Pressable style={styles.saveNameBtn} onPress={handleSaveName} disabled={saving}>
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveNameText}>Lưu</Text>
                  )}
                </Pressable>
                <Pressable style={styles.cancelEditBtn} onPress={() => setEditing(false)}>
                  <Text style={styles.cancelEditText}>Hủy</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.nameRow}>
                <Text style={styles.nameText}>{displayName}</Text>
                <Pressable onPress={handleStartEdit} hitSlop={8} style={styles.editIconBtn}>
                  <Ionicons name="pencil-outline" size={15} color={colors.primary} />
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.infoGroup}>
            <View style={styles.infoRow}>
              <View style={styles.infoLeft}>
                <Ionicons name="shirt-outline" size={17} color={colors.primary} />
                <Text style={styles.infoLabel}>Tủ đồ của bạn</Text>
              </View>
              <Text style={styles.infoValue}>{itemCount} món trang phục</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoLeft}>
                <Ionicons name="shield-checkmark-outline" size={17} color={colors.primary} />
                <Text style={styles.infoLabel}>Dữ liệu</Text>
              </View>
              <Text style={styles.infoValue}>Lưu trên thiết bị này</Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  dismissOverlay: { ...StyleSheet.absoluteFill },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...Platform.select({
      web: {
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
      } as any,
      default: { elevation: 8 },
    }),
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSection: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#BAE6FD',
    marginBottom: spacing.xs,
  },
  avatarText: { fontSize: 26, fontWeight: '800', color: colors.primary },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nameText: { fontSize: 18, fontWeight: '800', color: colors.text },
  editIconBtn: { padding: 4, backgroundColor: colors.primaryLight, borderRadius: radius.full },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 6, width: '100%', marginVertical: 4 },
  nameInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    color: colors.text,
    backgroundColor: '#FFFFFF',
  },
  saveNameBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.md,
  },
  saveNameText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  cancelEditBtn: { paddingHorizontal: 8, paddingVertical: 7 },
  cancelEditText: { color: colors.textMuted, fontSize: 13 },
  infoGroup: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoLabel: { fontSize: 13, color: colors.textMuted },
  infoValue: { fontSize: 13, fontWeight: '600', color: colors.text },
  divider: { height: 1, backgroundColor: colors.border },
});
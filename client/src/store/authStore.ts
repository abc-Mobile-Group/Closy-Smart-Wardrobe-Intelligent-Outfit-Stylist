import { create } from 'zustand';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'closy_profile_name';

async function loadName(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;
    }
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

async function saveName(value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.setItem(KEY, value);
    } else {
      await SecureStore.setItemAsync(KEY, value);
    }
  } catch (e) {
    console.warn('Không lưu được tên:', e);
  }
}

/** Hồ sơ cục bộ: không còn tài khoản, chỉ lưu tên hiển thị trên máy. */
type ProfileState = {
  email: string | null; // giữ lại để các màn hình cũ không phải sửa
  name: string | null;
  isProfileOpen: boolean;
  init: () => Promise<void>;
  updateName: (newName: string) => Promise<boolean>;
  openProfile: () => void;
  closeProfile: () => void;
};

export const useAuthStore = create<ProfileState>((set) => ({
  email: null,
  name: null,
  isProfileOpen: false,

  init: async () => set({ name: await loadName() }),

  updateName: async (newName: string) => {
    await saveName(newName);
    set({ name: newName });
    return true;
  },

  openProfile: () => set({ isProfileOpen: true }),
  closeProfile: () => set({ isProfileOpen: false }),
}));
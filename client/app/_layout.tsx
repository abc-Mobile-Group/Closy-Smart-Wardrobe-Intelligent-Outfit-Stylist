import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { getDb } from '../src/db/database';
import { useAuthStore } from '../src/store/authStore';
import { colors } from '../src/constants/theme';
import ProfileModal from '../src/components/ProfileModal';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { MonitoringService } from '../src/services/MonitoringService';
import { NotificationService } from '../src/services/NotificationService';

export default function RootLayout() {
  const { isProfileOpen, closeProfile } = useAuthStore();
  const [ready, setReady] = useState(false);

  // Khử viền đen focus mặc định của trình duyệt web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const id = 'closy-web-style';
      if (!document.getElementById(id)) {
        const style = document.createElement('style');
        style.id = id;
        style.textContent = `
          *:focus, *:focus-visible { outline: none !important; box-shadow: none !important; }
          [role="tab"] { outline: none !important; box-shadow: none !important; }
          button:focus { outline: none !important; }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  // Khởi động: mở DB (chạy migration) rồi đọc hồ sơ cục bộ.
  useEffect(() => {
    (async () => {
      try {
        await getDb();
      } catch (e) {
        console.warn('Không mở được DB', e);
      }
      await useAuthStore.getState().init();
      MonitoringService.trackEvent('app_open');
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!ready) return;
    return NotificationService.onTap(() => router.push('/events'));
  }, [ready]);

  return (
    <ErrorBoundary>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'fade',
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}
        />
        <Stack.Screen
          name="outfit-detail"
          options={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="add-item"
          options={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="events"
          options={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        />
      </Stack>
      <ProfileModal visible={isProfileOpen} onClose={closeProfile} />
      {!ready && (
        <View style={styles.splash}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      )}
      </View>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  splash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

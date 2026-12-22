import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { spacingScale, t } from '@folio/design';
import { MobileAuthProvider, useMobileAuth } from '../src/lib/auth-context';
import {
  ActionButton,
  EditorialCard,
  EditorialTextInput,
  ErrorBanner,
  ScreenShell,
  StatusBadge,
} from '../src/components/primitives';

function InviteCohortGate() {
  const {
    session,
    locale,
    colors,
    authError,
    isSubmittingAuth,
    redeemInviteCode,
    signOut,
  } = useMobileAuth();
  const [inviteCode, setInviteCode] = useState('');

  const isRevoked = session?.membershipStatus === 'revoked';

  return (
    <ScreenShell
      eyebrow="FOLIO MT · COHORT BETA"
      title={t(locale, 'auth.inviteRequired')}
      subtitle={`Tài khoản ${session?.email ?? ''} đã xác thực danh tính, nhưng cần mã mời hợp lệ để mở quyền truy cập dữ liệu nhóm học kín.`}
    >
      <EditorialCard>
        <StatusBadge
          label={isRevoked ? 'Quyền truy cập đã thu hồi' : 'Đang chờ kích hoạt mã mời'}
          tone={isRevoked ? 'danger' : 'warning'}
        />
        <Text
          allowFontScaling
          style={[styles.gateBody, { color: colors.textSecondary }]}
        >
          {isRevoked
            ? 'Quyền thành viên của tài khoản này đã bị quản trị viên thu hồi. Vui lòng liên hệ trưởng nhóm hoặc đăng xuất.'
            : 'Nhập mã mời một lần hoặc mã cohort do trưởng nhóm cung cấp để kích hoạt không gian học tập cá nhân được bảo vệ bởi PostgreSQL RLS.'}
        </Text>

        {!isRevoked ? (
          <>
            <EditorialTextInput
              label="Mã mời Cohort"
              placeholder="Ví dụ: FOLIO-BETA-2026"
              autoCapitalize="characters"
              autoCorrect={false}
              value={inviteCode}
              onChangeText={setInviteCode}
            />
            {authError ? <ErrorBanner message={authError} /> : null}
            <ActionButton
              label="Kích hoạt quyền thành viên"
              loading={isSubmittingAuth}
              disabled={inviteCode.trim().length < 4}
              onPress={() => {
                void redeemInviteCode(inviteCode);
              }}
            />
          </>
        ) : null}

        <ActionButton
          label={t(locale, 'auth.signOut')}
          variant="secondary"
          onPress={() => {
            void signOut();
          }}
        />
      </EditorialCard>
    </ScreenShell>
  );
}

function RootNavigationGate() {
  const { status, session, colors, resolvedTheme } = useMobileAuth();
  const segments = useSegments();
  const router = useRouter();

  const firstSegment = segments[0];
  const inAuthRoute = firstSegment === 'login' || firstSegment === 'auth';

  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated' && !inAuthRoute) {
      router.replace('/login');
    } else if (status === 'authenticated' && firstSegment === 'login') {
      router.replace('/(tabs)');
    }
  }, [firstSegment, inAuthRoute, router, status]);

  return (
    <>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      {status === 'loading' ? (
        <View style={[styles.loadingScreen, { backgroundColor: colors.bg }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text allowFontScaling style={[styles.loadingLabel, { color: colors.textSecondary }]}>
            Đang khôi phục phiên học tập bảo mật...
          </Text>
        </View>
      ) : status === 'authenticated' &&
        session &&
        session.membershipStatus !== 'active' &&
        !inAuthRoute ? (
        <InviteCohortGate />
      ) : (
        <Slot />
      )}
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 1,
            refetchOnReconnect: true,
          },
        },
      })
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <MobileAuthProvider>
          <RootNavigationGate />
        </MobileAuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacingScale.md,
    paddingHorizontal: spacingScale.xl,
  },
  loadingLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  gateBody: {
    fontSize: 14,
    lineHeight: 20,
  },
});

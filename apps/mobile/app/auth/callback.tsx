import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { spacingScale } from '@folio/design';
import { useMobileAuth } from '../../src/lib/auth-context';
import { getOAuthCallbackRedirectUrl } from '../../src/lib/supabase';
import { ActionButton, EditorialCard, ScreenShell } from '../../src/components/primitives';

export default function OAuthCallbackScreen() {
  const router = useRouter();
  const incomingUrl = Linking.useLinkingURL();
  const params = useLocalSearchParams<{
    code?: string;
    error?: string;
    error_description?: string;
  }>();
  const { colors, authError, completeOAuthCallbackUrl } = useMobileAuth();

  const handledRef = useRef(false);
  const [localFailure, setLocalFailure] = useState<string | null>(null);

  useEffect(() => {
    if (handledRef.current) return;

    if (params.error) {
      handledRef.current = true;
      setLocalFailure(params.error_description || params.error);
      return;
    }

    let callbackUrlToExchange: string | null = null;
    if (incomingUrl && incomingUrl.includes('code=')) {
      callbackUrlToExchange = incomingUrl;
    } else if (typeof params.code === 'string' && params.code.length > 0) {
      const base = getOAuthCallbackRedirectUrl();
      callbackUrlToExchange = `${base}?code=${encodeURIComponent(params.code)}`;
    }

    if (!callbackUrlToExchange) {
      return;
    }

    handledRef.current = true;
    void (async () => {
      const ok = await completeOAuthCallbackUrl(callbackUrlToExchange!);
      if (ok) {
        router.replace('/(tabs)');
      } else {
        setLocalFailure('Không thể hoàn tất trao đổi mã xác thực PKCE. Vui lòng thử đăng nhập lại.');
      }
    })();
  }, [completeOAuthCallbackUrl, incomingUrl, params.code, params.error, params.error_description, router]);

  const errorMessage = localFailure || authError;

  return (
    <ScreenShell
      eyebrow="PKCE OAUTH CALLBACK"
      title="Xác thực phiên đăng nhập"
      edges={['top', 'bottom', 'left', 'right']}
    >
      <EditorialCard>
        {errorMessage ? (
          <View style={styles.centerStack}>
            <Text allowFontScaling style={[styles.errorTitle, { color: colors.danger }]}>
              Đăng nhập chưa hoàn tất
            </Text>
            <Text allowFontScaling style={[styles.bodyText, { color: colors.textSecondary }]}>
              {errorMessage}
            </Text>
            <ActionButton
              label="Quay lại màn hình đăng nhập"
              variant="secondary"
              onPress={() => router.replace('/login')}
            />
          </View>
        ) : (
          <View style={styles.centerStack}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text allowFontScaling style={[styles.bodyText, { color: colors.textSecondary }]}>
              Đang trao đổi mã PKCE và lưu khóa phiên vào Expo SecureStore...
            </Text>
          </View>
        )}
      </EditorialCard>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  centerStack: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacingScale.lg,
    gap: spacingScale.md,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});

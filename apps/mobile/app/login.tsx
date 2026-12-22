import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { spacingScale, t } from '@folio/design';
import { useMobileAuth } from '../src/lib/auth-context';
import type { DevPersonaId } from '../src/lib/api';
import { getOAuthCallbackRedirectUrl } from '../src/lib/supabase';
import {
  ActionButton,
  EditorialCard,
  EditorialTextInput,
  ErrorBanner,
  ScreenShell,
  StatusBadge,
} from '../src/components/primitives';

const DEV_PERSONAS: ReadonlyArray<{
  id: DevPersonaId;
  label: string;
  caption: string;
}> = [
  {
    id: 'owner_admin',
    label: 'Trương Thế Bách (Owner / Admin)',
    caption: 'Thành viên active · Quyền duyệt nguồn & quản trị lời mời',
  },
  {
    id: 'member_a',
    label: 'Nguyễn Khánh Linh (Member A)',
    caption: 'Thành viên active · Dữ liệu ôn tập độc lập theo RLS user_id',
  },
  {
    id: 'member_b',
    label: 'Trần Hoàng Minh (Member B)',
    caption: 'Thành viên active · Kiểm thử cô lập dữ liệu chéo giữa 2 tài khoản',
  },
  {
    id: 'pending_invitee',
    label: 'Lê Thảo Vy (Chờ mã mời)',
    caption: 'Trạng thái pending · Kiểm thử cổng kích hoạt mã mời FOLIO-BETA-2026',
  },
];

export default function LoginScreen() {
  const router = useRouter();
  const {
    colors,
    locale,
    apiBaseUrl,
    isSupabaseConfigured,
    authError,
    isSubmittingAuth,
    clearAuthError,
    signInWithGooglePkce,
    connectLocalDevPersona,
  } = useMobileAuth();

  const [devServerInput, setDevServerInput] = useState<string>(apiBaseUrl);

  const handleGoogleOAuth = async () => {
    clearAuthError();
    const ok = await signInWithGooglePkce();
    if (ok) {
      router.replace('/(tabs)');
    }
  };

  const handleDevPersonaConnect = async (persona: DevPersonaId) => {
    clearAuthError();
    const ok = await connectLocalDevPersona(persona, devServerInput);
    if (ok) {
      router.replace('/(tabs)');
    }
  };

  return (
    <ScreenShell
      eyebrow="FOLIO MT · MOBILE WORKSPACE"
      title={t(locale, 'app.name')}
      subtitle={t(locale, 'app.tagline')}
      edges={['top', 'bottom', 'left', 'right']}
    >
      {/* Value Proposition & Privacy Posture */}
      <EditorialCard subtle>
        <View style={styles.badgeRow}>
          <StatusBadge label={t(locale, 'auth.inviteRequired')} tone="primary" />
          <StatusBadge label={t(locale, 'common.privateDefault')} tone="neutral" />
        </View>
        <Text allowFontScaling style={[styles.leadText, { color: colors.text }]}>
          Hệ thống ôn luyện tập trung cho 4 vòng tuyển dụng Management Trainee: CV & Đơn ứng tuyển,
          Online Assessment, Phỏng vấn STAR và Assessment Centre Business Case.
        </Text>
        <View style={styles.pillarList}>
          <Text allowFontScaling style={[styles.pillarItem, { color: colors.textSecondary }]}>
            • Đồng bộ tiến độ 4 vòng, thẻ nhớ SRS và lịch hạn nộp MT theo tài khoản riêng.
          </Text>
          <Text allowFontScaling style={[styles.pillarItem, { color: colors.textSecondary }]}>
            • Khóa đáp án Aptitude trên máy chủ và cô lập ghi chú bằng PostgreSQL RLS.
          </Text>
        </View>
      </EditorialCard>

      {authError ? <ErrorBanner message={authError} /> : null}

      {/* Primary Cloud Authentication Card (Real System Browser PKCE) */}
      <EditorialCard accentBorder={isSupabaseConfigured}>
        <Text allowFontScaling style={[styles.cardHeading, { color: colors.text }]}>
          Xác thực Google OAuth 2.0 (PKCE)
        </Text>

        {isSupabaseConfigured ? (
          <>
            <Text allowFontScaling style={[styles.cardBody, { color: colors.textSecondary }]}>
              Mở trình duyệt hệ thống an toàn và hoàn tất trao đổi khóa PKCE về ứng dụng qua liên
              kết sâu {getOAuthCallbackRedirectUrl()}. Token phiên được mã hóa trong SecureStore.
            </Text>
            <ActionButton
              label={t(locale, 'auth.signInGoogle')}
              loading={isSubmittingAuth}
              onPress={() => {
                void handleGoogleOAuth();
              }}
            />
          </>
        ) : (
          <View
            style={[
              styles.pendingCloudBox,
              {
                backgroundColor: colors.warningSubtle,
                borderColor: colors.warning,
              },
            ]}
          >
            <StatusBadge label="Đang chờ cấu hình đám mây" tone="warning" />
            <Text allowFontScaling style={[styles.pendingCloudText, { color: colors.text }]}>
              Biến môi trường EXPO_PUBLIC_SUPABASE_URL và EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY chưa
              được khai báo trên bản dựng này. Nút Google OAuth đám mây được tạm khóa trung thực
              (tuyệt đối không giả lập hộp thoại đăng nhập Google).
            </Text>
          </View>
        )}
      </EditorialCard>

      {/* Strictly Separated Non-Production Local Dev Sync Mode (__DEV__ Only) */}
      {__DEV__ ? (
        <EditorialCard>
          <View style={styles.badgeRow}>
            <StatusBadge label="NON-PRODUCTION · __DEV__ ONLY" tone="warning" />
          </View>
          <Text allowFontScaling style={[styles.cardHeading, { color: colors.text }]}>
            Đồng bộ Máy chủ Cục bộ (PostgreSQL RLS Dev Sync)
          </Text>
          <Text allowFontScaling style={[styles.cardBody, { color: colors.textSecondary }]}>
            Kết nối trực tiếp tới Next.js API cục bộ qua Bearer token lưu trong Expo SecureStore để
            kiểm thử đồng bộ đa thiết bị Web + Mobile trên cùng cơ sở dữ liệu PostgreSQL RLS.
          </Text>

          <EditorialTextInput
            label="Địa chỉ Next.js API cục bộ (EXPO_PUBLIC_API_URL)"
            placeholder="http://localhost:3000"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={devServerInput}
            onChangeText={setDevServerInput}
            helperText="Mặc định http://localhost:3000 (trên Android Emulator dùng http://10.0.2.2:3000)."
          />

          <View style={styles.personaStack}>
            {DEV_PERSONAS.map((p) => (
              <View
                key={p.id}
                style={[
                  styles.personaRow,
                  {
                    backgroundColor: colors.subtleSurface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.personaInfo}>
                  <Text allowFontScaling style={[styles.personaTitle, { color: colors.text }]}>
                    {p.label}
                  </Text>
                  <Text
                    allowFontScaling
                    style={[styles.personaCaption, { color: colors.textSecondary }]}
                  >
                    {p.caption}
                  </Text>
                </View>
                <ActionButton
                  label="Kết nối"
                  variant="secondary"
                  loading={isSubmittingAuth}
                  onPress={() => {
                    void handleDevPersonaConnect(p.id);
                  }}
                />
              </View>
            ))}
          </View>
        </EditorialCard>
      ) : null}

      {/* Independent Study Tool Disclaimer */}
      <View style={styles.disclaimerWrap}>
        <Text allowFontScaling style={[styles.disclaimerText, { color: colors.textSecondary }]}>
          {t(locale, 'app.disclaimer')}
        </Text>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacingScale.xs,
  },
  leadText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  pillarList: {
    gap: 4,
  },
  pillarItem: {
    fontSize: 13,
    lineHeight: 19,
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: '700',
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  pendingCloudBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: spacingScale.md,
    gap: spacingScale.xs,
  },
  pendingCloudText: {
    fontSize: 13,
    lineHeight: 19,
  },
  personaStack: {
    gap: spacingScale.sm,
    marginTop: spacingScale.xs,
  },
  personaRow: {
    borderWidth: 1,
    borderRadius: 8,
    padding: spacingScale.md,
    gap: spacingScale.sm,
  },
  personaInfo: {
    gap: 2,
  },
  personaTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  personaCaption: {
    fontSize: 12,
    lineHeight: 17,
  },
  disclaimerWrap: {
    paddingVertical: spacingScale.sm,
  },
  disclaimerText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
});

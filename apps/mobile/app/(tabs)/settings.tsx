import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { folioQueryKeys } from '@folio/data';
import { spacingScale, t, type ThemePreference } from '@folio/design';
import {
  ActionButton,
  EditorialCard,
  EditorialTextInput,
  FilterChip,
  ScreenShell,
  SectionHeading,
  StatusBadge,
} from '../../src/components/primitives';
import { useMobileAuth } from '../../src/lib/auth-context';

export default function MobileSettingsScreen() {
  const queryClient = useQueryClient();
  const {
    session,
    api,
    apiBaseUrl,
    colors,
    locale,
    themePreference,
    setThemePreferenceLocal,
    refreshSession,
    signOut,
  } = useMobileAuth();
  const userId = session?.userId ?? 'anon';

  const { data } = useQuery({
    queryKey: folioQueryKeys.settings(userId),
    enabled: Boolean(session),
    queryFn: () => api.getSettings(),
  });

  const [displayName, setDisplayName] = useState(session?.displayName ?? '');
  const [selectedLocale, setSelectedLocale] = useState<'vi' | 'en'>(locale);

  useEffect(() => {
    if (data?.profile) {
      setDisplayName(data.profile.display_name);
      setSelectedLocale(data.profile.locale);
    }
  }, [data?.profile]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.updateSettings({
        displayName: displayName.trim() || 'Ứng viên MT',
        locale: selectedLocale,
        timezone: 'Asia/Ho_Chi_Minh',
        themePreference,
      }),
    onSuccess: async () => {
      await refreshSession();
      void queryClient.invalidateQueries({ queryKey: folioQueryKeys.settings(userId) });
    },
  });

  return (
    <ScreenShell
      eyebrow="Tài khoản & Đồng bộ"
      title="Cài đặt"
      subtitle="Quản lý hồ sơ, giao diện và bảo mật phiên đăng nhập SecureStore."
    >
      <EditorialCard>
        <View style={styles.rowBetween}>
          <Text style={[styles.titleText, { color: colors.text }]}>
            {session?.displayName ?? 'Ứng viên MT'}
          </Text>
          <StatusBadge label={session?.role === 'admin' ? 'Admin' : 'Member'} tone="primary" />
        </View>
        <Text style={[styles.metaText, { color: colors.textSecondary }]}>{session?.email}</Text>
        <Text style={[styles.metaText, { color: colors.textSecondary }]}>
          Endpoint đồng bộ: {apiBaseUrl}
        </Text>
      </EditorialCard>

      <SectionHeading title="Tùy chọn hiển thị" />
      <EditorialCard>
        <EditorialTextInput
          label="Tên hiển thị"
          value={displayName}
          onChangeText={setDisplayName}
        />

        <Text style={[styles.label, { color: colors.text }]}>Ngôn ngữ</Text>
        <View style={styles.chipRow}>
          <FilterChip
            label="Tiếng Việt"
            selected={selectedLocale === 'vi'}
            onPress={() => setSelectedLocale('vi')}
          />
          <FilterChip
            label="English"
            selected={selectedLocale === 'en'}
            onPress={() => setSelectedLocale('en')}
          />
        </View>

        <Text style={[styles.label, { color: colors.text }]}>Giao diện (Theme)</Text>
        <View style={styles.chipRow}>
          {(['system', 'light', 'dark'] as ThemePreference[]).map((pref) => (
            <FilterChip
              key={pref}
              label={pref === 'system' ? 'Hệ thống' : pref === 'light' ? 'Sáng' : 'Tối'}
              selected={themePreference === pref}
              onPress={() => {
                void setThemePreferenceLocal(pref);
              }}
            />
          ))}
        </View>

        <ActionButton
          label="Lưu thay đổi hồ sơ"
          loading={saveMutation.isPending}
          onPress={() => saveMutation.mutate()}
        />
      </EditorialCard>

      <EditorialCard subtle>
        <Text style={[styles.metaText, { color: colors.textSecondary }]}>
          {t(locale, 'app.disclaimer')}
        </Text>
      </EditorialCard>

      <ActionButton
        label="Đăng xuất & Xóa SecureStore / Cache"
        variant="danger"
        onPress={() => {
          void signOut();
        }}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingScale.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacingScale.sm,
  },
  titleText: {
    fontSize: 16,
    fontWeight: '700',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  metaText: {
    fontSize: 13,
    lineHeight: 19,
  },
});

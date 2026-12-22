import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { radiusScale, t, typographyScale } from '@folio/design';
import { useMobileAuth } from '../../src/lib/auth-context';

function TabGlyph({
  symbol,
  focused,
  activeColor,
  inactiveColor,
  activeBg,
}: {
  symbol: string;
  focused: boolean;
  activeColor: string;
  inactiveColor: string;
  activeBg: string;
}) {
  return (
    <View
      style={[
        styles.glyphPill,
        focused && {
          backgroundColor: activeBg,
        },
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[
          styles.glyphText,
          {
            color: focused ? activeColor : inactiveColor,
            fontWeight: focused ? '800' : '600',
          },
        ]}
      >
        {symbol}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { colors, locale } = useMobileAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          minHeight: Platform.OS === 'ios' ? 82 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 22 : 8,
        },
        tabBarItemStyle: {
          minHeight: typographyScale.minTouchTargetPx,
          minWidth: typographyScale.minTouchTargetPx,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t(locale, 'nav.today'),
          tabBarAccessibilityLabel: `${t(locale, 'nav.today')} — Tổng quan hôm nay`,
          tabBarIcon: ({ focused }) => (
            <TabGlyph
              symbol="HN"
              focused={focused}
              activeColor={colors.primary}
              inactiveColor={colors.textSecondary}
              activeBg={colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: t(locale, 'mobile.learn'),
          tabBarAccessibilityLabel: `${t(locale, 'mobile.learn')} — Lộ trình, Thư viện và SRS`,
          tabBarIcon: ({ focused }) => (
            <TabGlyph
              symbol="HL"
              focused={focused}
              activeColor={colors.primary}
              inactiveColor={colors.textSecondary}
              activeBg={colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: t(locale, 'mobile.practice'),
          tabBarAccessibilityLabel: `${t(locale, 'mobile.practice')} — Aptitude, Case Lab và STAR`,
          tabBarIcon: ({ focused }) => (
            <TabGlyph
              symbol="LT"
              focused={focused}
              activeColor={colors.primary}
              inactiveColor={colors.textSecondary}
              activeBg={colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="tracker"
        options={{
          title: t(locale, 'mobile.tracker'),
          tabBarAccessibilityLabel: `${t(locale, 'mobile.tracker')} — Danh mục chương trình MT`,
          tabBarIcon: ({ focused }) => (
            <TabGlyph
              symbol="MT"
              focused={focused}
              activeColor={colors.primary}
              inactiveColor={colors.textSecondary}
              activeBg={colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t(locale, 'mobile.more'),
          tabBarAccessibilityLabel: `${t(locale, 'mobile.more')} — Hồ sơ và cài đặt tài khoản`,
          tabBarIcon: ({ focused }) => (
            <TabGlyph
              symbol="CD"
              focused={focused}
              activeColor={colors.primary}
              inactiveColor={colors.textSecondary}
              activeBg={colors.accent}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  glyphPill: {
    minWidth: 36,
    height: 24,
    borderRadius: radiusScale.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  glyphText: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
});

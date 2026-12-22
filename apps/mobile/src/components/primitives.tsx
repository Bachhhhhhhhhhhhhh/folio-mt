import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { radiusScale, spacingScale, typographyScale } from '@folio/design';
import { useMobileAuth } from '../lib/auth-context';

const MIN_TOUCH = typographyScale.minTouchTargetPx; // 44dp minimum WCAG/mobile touch target

export function ScreenShell({
  eyebrow,
  title,
  subtitle,
  rightAction,
  scrollable = true,
  edges = ['top', 'left', 'right'],
  children,
  footer,
}: {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  scrollable?: boolean;
  edges?: Edge[];
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { colors } = useMobileAuth();

  const headerNode =
    eyebrow || title || subtitle || rightAction ? (
      <View style={[styles.headerContainer, { borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            {eyebrow ? (
              <Text
                allowFontScaling
                maxFontSizeMultiplier={1.3}
                style={[styles.eyebrowText, { color: colors.primary }]}
              >
                {eyebrow.toUpperCase()}
              </Text>
            ) : null}
            {title ? (
              <Text
                allowFontScaling
                maxFontSizeMultiplier={1.3}
                style={[styles.screenTitle, { color: colors.text }]}
              >
                {title}
              </Text>
            ) : null}
          </View>
          {rightAction ? <View style={styles.headerRight}>{rightAction}</View> : null}
        </View>
        {subtitle ? (
          <Text
            allowFontScaling
            maxFontSizeMultiplier={1.35}
            style={[styles.screenSubtitle, { color: colors.textSecondary }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    ) : null;

  return (
    <SafeAreaView edges={edges} style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scrollable ? (
          <ScrollView
            style={styles.flexOne}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {headerNode}
            <View style={styles.bodyContent}>{children}</View>
          </ScrollView>
        ) : (
          <View style={styles.flexOne}>
            {headerNode}
            <View style={[styles.flexOne, styles.bodyContent]}>{children}</View>
          </View>
        )}
        {footer ? (
          <View
            style={[
              styles.stickyFooter,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
              },
            ]}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function EditorialCard({
  children,
  subtle = false,
  accentBorder = false,
  style,
}: {
  children: React.ReactNode;
  subtle?: boolean;
  accentBorder?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useMobileAuth();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: subtle ? colors.subtleSurface : colors.surface,
          borderColor: accentBorder ? colors.primary : colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeading({
  title,
  meta,
}: {
  title: string;
  meta?: string;
}) {
  const { colors } = useMobileAuth();
  return (
    <View style={styles.sectionHeaderRow}>
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.3}
        style={[styles.sectionTitle, { color: colors.text }]}
      >
        {title}
      </Text>
      {meta ? (
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[styles.sectionMeta, { color: colors.textSecondary }]}
        >
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

export type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'danger';

export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityHint,
  style,
  textStyle,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const { colors } = useMobileAuth();

  let bg = colors.primary;
  let border = colors.primary;
  let fg = colors.onPrimary;

  if (variant === 'secondary') {
    bg = colors.surface;
    border = colors.border;
    fg = colors.text;
  } else if (variant === 'subtle') {
    bg = colors.subtleSurface;
    border = colors.border;
    fg = colors.text;
  } else if (variant === 'danger') {
    bg = colors.dangerSubtle;
    border = colors.danger;
    fg = colors.danger;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.buttonBase,
        {
          backgroundColor: bg,
          borderColor: border,
          opacity: disabled ? 0.52 : pressed ? 0.84 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[styles.buttonLabel, { color: fg }, textStyle]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ value: T; label: string; badge?: string | number }>;
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useMobileAuth();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segmentedTrack,
        {
          backgroundColor: colors.subtleSurface,
          borderColor: colors.border,
        },
      ]}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={opt.label}
            onPress={() => onChange(opt.value)}
            style={[
              styles.segmentItem,
              selected && {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Text
              allowFontScaling
              maxFontSizeMultiplier={1.25}
              numberOfLines={1}
              style={[
                styles.segmentLabel,
                {
                  color: selected ? colors.text : colors.textSecondary,
                  fontWeight: selected ? '700' : '500',
                },
              ]}
            >
              {opt.label}
              {opt.badge !== undefined ? ` (${opt.badge})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const { colors } = useMobileAuth();
  let bg = colors.subtleSurface;
  let fg = colors.textSecondary;
  let border = colors.border;

  if (tone === 'primary') {
    bg = colors.accent;
    fg = colors.text;
    border = colors.primary;
  } else if (tone === 'success') {
    bg = colors.successSubtle;
    fg = colors.success;
    border = colors.success;
  } else if (tone === 'warning') {
    bg = colors.warningSubtle;
    fg = colors.warning;
    border = colors.warning;
  } else if (tone === 'danger') {
    bg = colors.dangerSubtle;
    fg = colors.danger;
    border = colors.danger;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: border }]}>
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.25}
        style={[styles.badgeText, { color: fg }]}
      >
        {label}
      </Text>
    </View>
  );
}

export function EditorialTextInput({
  label,
  helperText,
  errorText,
  multiline,
  minLines = 1,
  style,
  ...rest
}: TextInputProps & {
  label?: string;
  helperText?: string;
  errorText?: string;
  minLines?: number;
}) {
  const { colors } = useMobileAuth();
  const minHeight = multiline ? Math.max(MIN_TOUCH, minLines * 24 + 20) : MIN_TOUCH;

  return (
    <View style={styles.inputGroup}>
      {label ? (
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[styles.inputLabel, { color: colors.text }]}
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        allowFontScaling
        placeholderTextColor={colors.textSecondary}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.textInput,
          {
            minHeight,
            backgroundColor: colors.surface,
            borderColor: errorText ? colors.danger : colors.border,
            color: colors.text,
          },
          style,
        ]}
        {...rest}
      />
      {errorText ? (
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[styles.helperText, { color: colors.danger }]}
        >
          {errorText}
        </Text>
      ) : helperText ? (
        <Text
          allowFontScaling
          maxFontSizeMultiplier={1.3}
          style={[styles.helperText, { color: colors.textSecondary }]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  const { colors } = useMobileAuth();
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={[styles.progressTrack, { backgroundColor: colors.subtleSurface }]}
    >
      <View
        style={[
          styles.progressFill,
          {
            width: `${clamped}%`,
            backgroundColor: colors.primary,
          },
        ]}
      />
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { colors } = useMobileAuth();
  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: colors.dangerSubtle,
          borderColor: colors.danger,
        },
      ]}
    >
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[styles.bannerText, { color: colors.danger }]}
      >
        {message}
      </Text>
      {onRetry ? (
        <ActionButton
          label="Thử lại"
          variant="secondary"
          onPress={onRetry}
          style={styles.retryBtn}
        />
      ) : null}
    </View>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useMobileAuth();
  return (
    <EditorialCard subtle>
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.3}
        style={[styles.emptyTitle, { color: colors.text }]}
      >
        {title}
      </Text>
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.35}
        style={[styles.emptyDesc, { color: colors.textSecondary }]}
      >
        {description}
      </Text>
      {actionLabel && onAction ? (
        <View style={styles.emptyActionWrap}>
          <ActionButton label={actionLabel} variant="secondary" onPress={onAction} />
        </View>
      ) : null}
    </EditorialCard>
  );
}

export function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useMobileAuth();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterChip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text
        allowFontScaling
        maxFontSizeMultiplier={1.25}
        style={[
          styles.filterChipText,
          {
            color: selected ? colors.onPrimary : colors.text,
            fontWeight: selected ? '600' : '500',
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacingScale['2xl'],
  },
  headerContainer: {
    paddingHorizontal: spacingScale.lg,
    paddingTop: spacingScale.md,
    paddingBottom: spacingScale.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacingScale.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingScale.md,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  headerRight: {
    flexShrink: 0,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  screenTitle: {
    fontSize: typographyScale.mobile.headingLg,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  screenSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
  },
  bodyContent: {
    paddingHorizontal: spacingScale.lg,
    paddingTop: spacingScale.lg,
    gap: spacingScale.md,
  },
  stickyFooter: {
    paddingHorizontal: spacingScale.lg,
    paddingVertical: spacingScale.md,
    borderTopWidth: 1,
  },
  card: {
    borderRadius: radiusScale.panel,
    borderWidth: 1,
    padding: spacingScale.lg,
    gap: spacingScale.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacingScale.sm,
    marginTop: spacingScale.xs,
  },
  sectionTitle: {
    fontSize: typographyScale.mobile.headingSm,
    fontWeight: '700',
  },
  sectionMeta: {
    fontSize: typographyScale.mobile.label,
  },
  buttonBase: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: spacingScale.lg,
    paddingVertical: spacingScale.sm + 2,
    borderRadius: radiusScale.input,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: radiusScale.panel,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: MIN_TOUCH,
    borderRadius: radiusScale.input,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacingScale.sm,
  },
  segmentLabel: {
    fontSize: typographyScale.mobile.label,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacingScale.sm + 2,
    paddingVertical: 3,
    borderRadius: radiusScale.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: typographyScale.mobile.label,
    fontWeight: '600',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: radiusScale.input,
    paddingHorizontal: spacingScale.md,
    paddingVertical: spacingScale.sm + 2,
    fontSize: typographyScale.mobile.body,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
  },
  progressTrack: {
    height: 7,
    borderRadius: radiusScale.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radiusScale.pill,
  },
  banner: {
    borderRadius: radiusScale.panel,
    borderWidth: 1,
    padding: spacingScale.md,
    gap: spacingScale.sm,
  },
  bannerText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  retryBtn: {
    alignSelf: 'flex-start',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  emptyActionWrap: {
    marginTop: spacingScale.xs,
    alignSelf: 'flex-start',
  },
  filterChip: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: spacingScale.md,
    paddingVertical: spacingScale.sm,
    borderRadius: radiusScale.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 13,
  },
});

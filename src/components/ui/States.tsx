import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Explains what is empty, why, and offers the next step. */
export function EmptyState({
  title,
  hint,
  icon = 'info',
  actionLabel,
  onAction,
}: {
  title: string;
  hint?: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.empty}>
      <View style={[styles.iconCircle, { backgroundColor: theme.surfaceMuted }]}>
        <Icon name={icon} size={28} color={theme.textMuted} />
      </View>
      <ThemedText type="bodyStrong" style={styles.center}>
        {title}
      </ThemedText>
      {hint ? (
        <ThemedText type="small" themeColor="textSecondary" style={[styles.center, styles.hint]}>
          {hint}
        </ThemedText>
      ) : null}
      {actionLabel && onAction ? <Button title={actionLabel} variant="secondary" onPress={onAction} /> : null}
    </Animated.View>
  );
}

/** Inline banner for offline / warnings / info. */
export function Banner({ icon, tone = 'accent', children }: { icon: IconName; tone?: 'accent' | 'primary' | 'danger'; children: React.ReactNode }) {
  const theme = useTheme();
  const c = {
    accent: { bg: theme.accentSoft, fg: theme.accent },
    primary: { bg: theme.primarySoft, fg: theme.primaryText },
    danger: { bg: theme.dangerSoft, fg: theme.danger },
  }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: c.bg }]} accessibilityLiveRegion="polite">
      <Icon name={icon} size={18} color={c.fg} />
      <ThemedText type="small" style={[styles.bannerText, { color: c.fg }]}>
        {children}
      </ThemedText>
    </View>
  );
}

/** Pulsing placeholder block shown while content loads. */
export function Skeleton({
  width = '100%',
  height = 14,
  radius = Radii.sm,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: theme.backgroundSelected }, animated, style]} />;
}

export function ProgressBar({ value }: { value: number }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
      <View style={[styles.fill, { width: `${Math.min(100, Math.max(0, value * 100))}%`, backgroundColor: theme.primary }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five, paddingHorizontal: Spacing.four },
  iconCircle: { width: 64, height: 64, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  hint: { maxWidth: 320, marginBottom: Spacing.two },
  banner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: 12, borderRadius: Radii.md },
  bannerText: { flex: 1 },
  track: { height: 8, borderRadius: Radii.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: Radii.pill },
});

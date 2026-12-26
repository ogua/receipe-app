import { Image } from 'expo-image';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ScreenProps = ScrollViewProps & {
  /**
   * Large in-screen title for tab roots (they have no native header). When
   * set, the screen also owns the top safe-area inset.
   */
  title?: string;
  subtitle?: string;
  /** Show the LeftoverChef logo + name above the title. */
  brand?: boolean;
  /** Actions shown to the right of the title. */
  headerRight?: React.ReactNode;
  /** FlatList owners pass false and render their own scroller as children. */
  scroll?: boolean;
  /** Pinned bottom action area (primary submit). */
  footer?: React.ReactNode;
};

export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <View style={styles.brand} accessible accessibilityLabel="LeftoverChef">
      <Image source={require('@/assets/images/logo-mark.png')} style={{ width: size, height: size, borderRadius: size * 0.23 }} />
      <ThemedText type="heading" style={styles.brandText}>
        Leftover<ThemedText type="heading" themeColor="primaryText" style={styles.brandText}>Chef</ThemedText>
      </ThemedText>
    </View>
  );
}

/**
 * Standard screen chrome. Tab roots pass `title`; stack screens rely on the
 * native header for the top inset. A solid status-bar backdrop keeps
 * scrolled content from sliding under the clock and icons.
 */
export function Screen({ title, subtitle, brand, headerRight, scroll = true, footer, children, contentContainerStyle, ...rest }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const ownsTopInset = !!title;

  const header = title ? (
    <View style={[styles.header, { paddingTop: Spacing.three }]}>
      {brand ? <BrandMark /> : null}
      <View style={styles.titleRow}>
        <View style={styles.headerText}>
          <ThemedText type={brand ? 'title' : 'display'} accessibilityRole="header">
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText type="small" themeColor="textSecondary">
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>
    </View>
  ) : null;

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: theme.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {ownsTopInset ? <View style={{ height: insets.top, backgroundColor: theme.background }} /> : null}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentInsetAdjustmentBehavior={ownsTopInset ? 'never' : 'automatic'}
          contentContainerStyle={[styles.content, { paddingBottom: Spacing.five + (footer ? 0 : insets.bottom) }, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          {...rest}>
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={styles.flex}>
          {header ? <View style={styles.fixedHeader}>{header}</View> : null}
          {children}
        </View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.two, borderTopColor: theme.border, backgroundColor: theme.surface }]}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  header: { gap: Spacing.three },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  fixedHeader: { paddingHorizontal: Spacing.three },
  headerText: { flex: 1, gap: 4 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  footer: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { letterSpacing: -0.3 },
});

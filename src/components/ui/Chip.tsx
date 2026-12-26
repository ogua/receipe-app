import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ChipTone = 'neutral' | 'primary' | 'accent' | 'danger';

type ChipProps = {
  label: string;
  tone?: ChipTone;
  icon?: IconName;
  /** Filter/toggle chip: filled when selected. */
  selected?: boolean;
  onPress?: () => void;
  /** Shows an × button. */
  onRemove?: () => void;
};

/** Pill used for ingredients, tags, filters and unresolved terms. */
export function Chip({ label, tone = 'neutral', icon, selected, onPress, onRemove }: ChipProps) {
  const theme = useTheme();
  const colors = {
    neutral: { bg: theme.surfaceMuted, fg: theme.textSecondary },
    primary: { bg: theme.primarySoft, fg: theme.primaryText },
    accent: { bg: theme.accentSoft, fg: theme.accent },
    danger: { bg: theme.dangerSoft, fg: theme.danger },
  }[tone];

  const bg = selected ? theme.primary : colors.bg;
  const fg = selected ? theme.onPrimary : colors.fg;

  const body = (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {selected ? <Icon name="check" size={13} color={fg} /> : icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <ThemedText type="small" style={[styles.label, { color: fg }]} numberOfLines={1}>
        {label}
      </ThemedText>
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label}`} hitSlop={10} onPress={onRemove}>
          <Icon name="close" size={13} color={fg} />
        </Pressable>
      ) : null}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  label: { fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pressed: { opacity: 0.75 },
});

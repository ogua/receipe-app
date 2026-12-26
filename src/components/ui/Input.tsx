import { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/Icon';
import { MinTouch, Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type InputProps = TextInputProps & {
  label?: string;
  hint?: string;
  error?: string | null;
  icon?: IconName;
  optional?: boolean;
};

/** Labeled text input with hint, inline error, leading icon and focus ring. */
export const Input = forwardRef<TextInputInstance, InputProps>(function Input(
  { label, hint, error, icon, optional, style, multiline, onFocus, onBlur, ...rest },
  ref,
) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? theme.danger : focused ? theme.primary : theme.borderStrong;

  return (
    <View style={styles.wrapper}>
      {label ? (
        <ThemedText type="label" themeColor="textSecondary">
          {label}
          {optional ? (
            <ThemedText type="caption" themeColor="textMuted">
              {'  '}Optional
            </ThemedText>
          ) : null}
        </ThemedText>
      ) : null}
      <View
        style={[
          styles.field,
          multiline && styles.multilineField,
          { borderColor, backgroundColor: theme.surface },
          focused && styles.focused,
        ]}>
        {icon ? <Icon name={icon} size={18} color={theme.textMuted} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={theme.textMuted}
          accessibilityLabel={label ?? rest.placeholder}
          accessibilityHint={error ?? hint}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.multiline, { color: theme.text }, style]}
          {...rest}
        />
      </View>
      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }} accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : hint ? (
        <ThemedText type="caption" themeColor="textMuted">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    minHeight: MinTouch,
  },
  multilineField: { alignItems: 'flex-start', paddingVertical: 10 },
  focused: { borderWidth: 1.5 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  multiline: { minHeight: 84, textAlignVertical: 'top', paddingVertical: 2 },
});

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Platform, type ColorValue, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type MaterialName = ComponentProps<typeof MaterialIcons>['name'];

/**
 * Semantic icon names → SF Symbols on iOS (native, no font needed) and
 * Material Icons (@expo/vector-icons, bundled in Expo Go) everywhere else.
 */
const ICONS = {
  search: { ios: 'magnifyingglass', md: 'search' },
  camera: { ios: 'camera.fill', md: 'photo-camera' },
  photoLibrary: { ios: 'photo.on.rectangle', md: 'photo-library' },
  heart: { ios: 'heart', md: 'favorite-border' },
  heartFill: { ios: 'heart.fill', md: 'favorite' },
  star: { ios: 'star', md: 'star-border' },
  starFill: { ios: 'star.fill', md: 'star' },
  close: { ios: 'xmark', md: 'close' },
  closeCircle: { ios: 'xmark.circle.fill', md: 'cancel' },
  add: { ios: 'plus', md: 'add' },
  trash: { ios: 'trash', md: 'delete' },
  edit: { ios: 'pencil', md: 'edit' },
  clock: { ios: 'clock', md: 'schedule' },
  people: { ios: 'person.2', md: 'group' },
  flame: { ios: 'flame', md: 'local-fire-department' },
  warning: { ios: 'exclamationmark.triangle.fill', md: 'warning' },
  info: { ios: 'info.circle', md: 'info' },
  check: { ios: 'checkmark', md: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', md: 'check-circle' },
  offline: { ios: 'wifi.slash', md: 'wifi-off' },
  download: { ios: 'arrow.down.circle', md: 'download' },
  cloud: { ios: 'globe', md: 'travel-explore' },
  pantry: { ios: 'cabinet', md: 'kitchen' },
  sparkles: { ios: 'sparkles', md: 'auto-awesome' },
  filter: { ios: 'line.3.horizontal.decrease.circle', md: 'filter-list' },
  chevronRight: { ios: 'chevron.right', md: 'chevron-right' },
  chevronUp: { ios: 'chevron.up', md: 'expand-less' },
  chevronDown: { ios: 'chevron.down', md: 'expand-more' },
  swap: { ios: 'arrow.triangle.2.circlepath', md: 'swap-horiz' },
  book: { ios: 'book', md: 'menu-book' },
  shuffle: { ios: 'shuffle', md: 'shuffle' },
  more: { ios: 'ellipsis.circle', md: 'more-vert' },
  bowl: { ios: 'fork.knife', md: 'rice-bowl' },
  leaf: { ios: 'leaf', md: 'eco' },
} as const satisfies Record<string, { ios: SymbolViewProps['name'] & string; md: MaterialName }>;

export type IconName = keyof typeof ICONS;

type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorValue;
  style?: StyleProp<ViewStyle>;
  /** Icons are decorative by default; pass a label only for standalone meaning. */
  accessibilityLabel?: string;
};

export function Icon({ name, size = 20, color, style, accessibilityLabel }: IconProps) {
  const theme = useTheme();
  const tint = color ?? theme.text;
  const a11y = {
    accessible: !!accessibilityLabel,
    accessibilityLabel,
    importantForAccessibility: accessibilityLabel ? ('yes' as const) : ('no-hide-descendants' as const),
  };

  if (Platform.OS === 'ios') {
    return <SymbolView name={ICONS[name].ios} size={size} tintColor={tint} style={style} {...a11y} />;
  }
  return <MaterialIcons name={ICONS[name].md} size={size} color={tint as string} style={style as StyleProp<TextStyle>} {...a11y} />;
}

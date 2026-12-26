/**
 * LeftoverChef design tokens — the single source of styling truth.
 * Screens must never hardcode hex values; read semantic colours from
 * `useTheme()` or use the components in `src/components/ui`.
 *
 * Brand: emerald (fresh, "no waste"), amber for partial matches and
 * unrecognised input, warm stone neutrals — carried over from the web app.
 */

import { Platform, type TextStyle } from 'react-native';

const light = {
  text: '#1C1917',
  textSecondary: '#57534E',
  textMuted: '#78716C',
  background: '#FAFAF9',
  backgroundElement: '#FFFFFF',
  backgroundSelected: '#E7E5E4',
  surface: '#FFFFFF',
  surfaceMuted: '#F5F5F4',
  border: '#E7E5E4',
  borderStrong: '#D6D3D1',
  primary: '#047857',
  primaryPressed: '#065F46',
  primarySoft: '#D1FAE5',
  /** Primary used as text/icon on surfaces (contrast-safe in both modes). */
  primaryText: '#047857',
  onPrimary: '#FFFFFF',
  accent: '#B45309',
  accentSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',
  dangerStrong: '#B91C1C',
  star: '#F59E0B',
  heroStart: '#065F46',
  heroEnd: '#047857',
};

const dark: typeof light = {
  text: '#F5F5F4',
  textSecondary: '#D6D3D1',
  textMuted: '#A8A29E',
  background: '#0C0A09',
  backgroundElement: '#1C1917',
  backgroundSelected: '#292524',
  surface: '#1C1917',
  surfaceMuted: '#292524',
  border: '#292524',
  borderStrong: '#44403C',
  primary: '#10B981',
  primaryPressed: '#059669',
  primarySoft: '#063B2C',
  primaryText: '#34D399',
  onPrimary: '#04140E',
  accent: '#FBBF24',
  accentSoft: '#3A2A08',
  danger: '#F87171',
  dangerSoft: '#3A1414',
  dangerStrong: '#DC2626',
  star: '#FBBF24',
  heroStart: '#064E3B',
  heroEnd: '#065F46',
};

export const Colors = { light, dark } as const;

export type ThemeColor = keyof typeof light;
export type ThemeColors = typeof light;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
});

export const Type = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800' },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
} satisfies Record<string, TextStyle>;

/** 4pt spacing grid. */
export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;

export const Radii = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const Shadow = Platform.select({
  android: { elevation: 1 },
  default: { shadowColor: '#1c1917', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
}) as object;

/** Minimum touch target (Material 48dp / Apple 44pt). */
export const MinTouch = 48;

export const MaxContentWidth = 800;

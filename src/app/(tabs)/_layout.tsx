import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/hooks/use-theme';

/**
 * iOS uses SF Symbols; Android uses pre-rendered PNG tab icons
 * (assets/images/tabs, generated from Material Icons) so the bar never depends
 * on a runtime font load. Labels are always shown so every tab is findable.
 */
export default function TabsLayout() {
  const theme = useTheme();

  return (
    <NativeTabs
      backgroundColor={theme.surface}
      indicatorColor={theme.primarySoft}
      tintColor={theme.primary}
      iconColor={{ default: theme.textMuted, selected: theme.primary }}
      labelVisibilityMode="labeled"
      labelStyle={{ default: { color: theme.textMuted }, selected: { color: theme.primaryText } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Find</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" src={require('@/assets/images/tabs/find.png')} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="browse">
        <NativeTabs.Trigger.Label>Recipes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book" src={require('@/assets/images/tabs/browse.png')} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="favorites">
        <NativeTabs.Trigger.Label>Saved</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'heart', selected: 'heart.fill' }} src={require('@/assets/images/tabs/favorites.png')} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" src={require('@/assets/images/tabs/profile.png')} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

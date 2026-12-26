import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { bootstrap } from '@/db/bootstrap';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    bootstrap()
      .then(() => setStatus('ready'))
      .catch((e) => {
        console.error('Bootstrap failed', e);
        setStatus('error');
      })
      .finally(() => SplashScreen.hideAsync());
  }, [attempt]);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: colors.primary, background: colors.background, card: colors.background, text: colors.text, border: colors.border },
  };

  if (status === 'loading') return null;

  if (status === 'error') {
    return (
      <View style={[styles.error, { backgroundColor: colors.background }]}>
        <ThemedText type="heading">Couldn’t open your recipe library</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Something went wrong preparing the on-device database. Please try again.
        </ThemedText>
        <Button
          title="Try again"
          onPress={() => {
            setStatus('loading');
            setAttempt((a) => a + 1);
          }}
        />
      </View>
    );
  }

  return (
    <ThemeProvider value={navTheme}>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerTintColor: colors.primaryText, headerShadowVisible: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="recipe/[slug]/index" options={{ title: '' }} />
        <Stack.Screen name="recipe/[slug]/edit" options={{ title: 'Edit recipe' }} />
        <Stack.Screen name="recipe/new" options={{ title: 'New recipe' }} />
        <Stack.Screen name="library" options={{ title: 'Discover recipes' }} />
        <Stack.Screen name="scan" options={{ title: 'Scan ingredients', presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  center: { textAlign: 'center' },
});

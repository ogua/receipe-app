import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/hooks/use-theme';
import type { Recipe } from '@/lib/types';

/**
 * Recipe photo: the user's own (local file) → online (remote, disk-cached so
 * saved recipes keep working offline) → a quiet branded placeholder, also used on error.
 */
export function RecipeImage({ recipe, style, iconSize = 36 }: { recipe: Recipe; style?: StyleProp<ImageStyle>; iconSize?: number }) {
  const theme = useTheme();
  const uri = recipe.localImage ?? recipe.imageUrl;
  const [failedUri, setFailedUri] = useState<string | null>(null);

  if (!uri || failedUri === uri) {
    return (
      <View
        style={[styles.placeholder, { backgroundColor: theme.primarySoft }, style as StyleProp<ViewStyle>]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Icon name="bowl" size={iconSize} color={theme.primaryText} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[styles.image, style]}
      contentFit="cover"
      cachePolicy="disk"
      transition={150}
      accessibilityIgnoresInvertColors
      onError={() => setFailedUri(uri)}
    />
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', backgroundColor: 'transparent' },
  placeholder: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});

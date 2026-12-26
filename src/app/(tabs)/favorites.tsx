import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { RecipeCard } from '@/components/recipe-card';
import { EmptyState, Screen } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useCatalogue } from '@/stores/catalogue-store';
import { useUserStore } from '@/stores/user-store';

/** Port of FavoritesPage — newest favourite first. Everything here works offline. */
export default function FavoritesScreen() {
  const catalogue = useCatalogue();
  const favorites = useUserStore((s) => s.favorites);

  const recipes = useMemo(
    () =>
      [...favorites]
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => catalogue.recipes.get(id))
        .filter((r) => !!r),
    [catalogue, favorites],
  );

  return (
    <Screen title="Saved recipes" subtitle="Your favourites, available even without internet." scroll={false}>
      <FlatList
        data={recipes}
        keyExtractor={(r) => String(r.id)}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="heart"
            title="No favorites yet"
            hint="Tap the heart on any recipe to keep it here."
            actionLabel="Browse recipes"
            onAction={() => router.navigate('/browse')}
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.three, gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});

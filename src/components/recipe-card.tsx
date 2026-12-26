import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { RecipeImage } from '@/components/recipe-image';
import { ThemedText } from '@/components/themed-text';
import { Chip, ChipRow, Icon } from '@/components/ui';
import { Radii, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Recipe } from '@/lib/types';
import { useCatalogue } from '@/stores/catalogue-store';
import { useUserStore } from '@/stores/user-store';

/** Browse / favourites card — port of partials/recipe-card.blade.php. */
export function RecipeCard({ recipe }: { recipe: Recipe }) {
  const theme = useTheme();
  const catalogue = useCatalogue();
  const rating = useUserStore((s) => s.ratings.get(recipe.id));
  const isFavorite = useUserStore((s) => s.favorites.has(recipe.id));
  const category = recipe.categoryId ? catalogue.categories.get(recipe.categoryId)?.name : null;
  const tags = recipe.tagIds.map((id) => catalogue.tags.get(id)).filter((t) => !!t);
  const meta = [recipe.cuisine, category].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${recipe.name}${meta ? `, ${meta}` : ''}`}
      onPress={() => router.push({ pathname: '/recipe/[slug]', params: { slug: recipe.slug } })}
      style={({ pressed }) => [
        styles.card,
        Shadow,
        { backgroundColor: pressed ? theme.surfaceMuted : theme.surface, borderColor: theme.border },
      ]}>
      <View>
        <RecipeImage recipe={recipe} style={styles.image} />
        {isFavorite ? (
          <View style={[styles.fav, { backgroundColor: theme.surface }]}>
            <Icon name="heartFill" size={14} color={theme.danger} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <ThemedText type="heading" style={styles.flex} numberOfLines={2}>
            {recipe.name}
          </ThemedText>
          {rating ? (
            <View style={styles.rating}>
              <Icon name="starFill" size={14} color={theme.star} />
              <ThemedText type="small" themeColor="textSecondary">
                {rating.stars}
              </ThemedText>
            </View>
          ) : null}
        </View>
        {meta ? (
          <ThemedText type="small" themeColor="textMuted">
            {meta}
            {recipe.source === 'user' ? ' · My recipe' : ''}
          </ThemedText>
        ) : null}
        {tags.length > 0 ? (
          <ChipRow>
            {tags.map((t) => (
              <Chip key={t.id} label={t.name} tone={t.type === 'allergen' ? 'danger' : 'primary'} />
            ))}
          </ChipRow>
        ) : null}
        {recipe.description ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {recipe.description}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  image: { height: 160 },
  fav: { position: 'absolute', top: 10, right: 10, borderRadius: Radii.pill, padding: 6 },
  body: { padding: Spacing.three, gap: Spacing.two },
  titleRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  flex: { flex: 1 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingTop: 3 },
});

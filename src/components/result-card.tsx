import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { RecipeImage } from '@/components/recipe-image';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui';
import { Radii, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { RecommendationResult } from '@/lib/recommend';
import { useCatalogue } from '@/stores/catalogue-store';

/** Finder result — port of the result cards in recipe-finder.blade.php. */
export function ResultCard({ result }: { result: RecommendationResult }) {
  const theme = useTheme();
  const catalogue = useCatalogue();
  const { recipe } = result;
  const name = (id: number) => catalogue.ingredients.get(id)?.name ?? '?';
  const category = recipe.categoryId ? catalogue.categories.get(recipe.categoryId)?.name : null;
  const meta = [recipe.cuisine, category].filter(Boolean).join(' · ');
  const missing = result.missingIngredientIds.map(name);
  const accent = result.isFullMatch ? theme.primaryText : theme.accent;
  const accentSoft = result.isFullMatch ? theme.primarySoft : theme.accentSoft;
  const have = result.matchedIngredientIds.length;
  const total = Math.max(1, result.requiredCount);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${recipe.name}, ${result.matchPercent}% match`}
      onPress={() => router.push({ pathname: '/recipe/[slug]', params: { slug: recipe.slug } })}
      style={({ pressed }) => [
        styles.card,
        Shadow,
        { backgroundColor: pressed ? theme.surfaceMuted : theme.surface, borderColor: theme.border },
      ]}>
      <View style={styles.top}>
        <RecipeImage recipe={recipe} style={styles.image} iconSize={30} />
        <View style={styles.body}>
          <ThemedText type="heading" numberOfLines={2}>
            {recipe.name}
          </ThemedText>
          {meta ? (
            <ThemedText type="small" themeColor="textMuted" numberOfLines={1}>
              {meta}
            </ThemedText>
          ) : null}
          <View style={styles.matchRow}>
            <View style={[styles.badge, { backgroundColor: accentSoft }]}>
              <ThemedText type="caption" style={[styles.badgeText, { color: accent }]}>
                {result.matchPercent}% match
              </ThemedText>
            </View>
            <ThemedText type="caption" themeColor="textSecondary">
              {have} of {total} ingredients
            </ThemedText>
          </View>
          <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
            <View style={[styles.fill, { width: `${Math.min(100, result.matchPercent)}%`, backgroundColor: accent }]} />
          </View>
        </View>
        <Icon name="chevronRight" size={20} color={theme.textMuted} />
      </View>

      {missing.length > 0 || result.substitutionsUsed.size > 0 ? (
        <View style={[styles.footer, { borderTopColor: theme.border }]}>
          {missing.length > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              <ThemedText type="small" style={[styles.strong, { color: theme.danger }]}>
                You’ll need:{' '}
              </ThemedText>
              {missing.join(', ')}
            </ThemedText>
          ) : null}
          {[...result.substitutionsUsed].map(([missingId, subId]) => (
            <View key={missingId} style={styles.subRow}>
              <Icon name="swap" size={14} color={theme.primaryText} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
                No {name(missingId)}? Use your{' '}
                <ThemedText type="small" style={[styles.strong, { color: theme.primaryText }]}>
                  {name(subId)}
                </ThemedText>
                .
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.lg, borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  image: { width: 84, height: 84, borderRadius: Radii.md, overflow: 'hidden' },
  body: { flex: 1, gap: 4 },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: 2 },
  badge: { borderRadius: Radii.pill, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontWeight: '800' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  fill: { height: '100%', borderRadius: 2 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 6 },
  strong: { fontWeight: '700' },
  subRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  flex: { flex: 1 },
});

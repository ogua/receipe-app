import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { RecipeImage } from '@/components/recipe-image';
import { StarRating } from '@/components/star-rating';
import { ThemedText } from '@/components/themed-text';
import { Card, Chip, ChipRow, EmptyState, Icon, IconButton, Screen } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMeasure } from '@/lib/measure';
import { deleteRecipe } from '@/services/library';
import { useCatalogue } from '@/stores/catalogue-store';
import { useUserStore } from '@/stores/user-store';

/** Port of RecipeShow. */
export default function RecipeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const theme = useTheme();
  const catalogue = useCatalogue();
  const recipe = catalogue.recipes.get(catalogue.recipeIdBySlug.get(slug) ?? -1);
  const isFavorite = useUserStore((s) => (recipe ? s.favorites.has(recipe.id) : false));
  const toggleFavorite = useUserStore((s) => s.toggleFavorite);

  if (!recipe || !recipe.isPublished) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Not found' }} />
        <EmptyState icon="info" title="Recipe not found" hint="It may have been removed from your library." actionLabel="Back" onAction={() => router.back()} />
      </Screen>
    );
  }

  const category = recipe.categoryId ? catalogue.categories.get(recipe.categoryId)?.name : null;
  const tags = recipe.tagIds.map((id) => catalogue.tags.get(id)).filter((t) => !!t);
  const hasNutrition = [recipe.calories, recipe.proteinG, recipe.carbsG, recipe.fatG].some((v) => v !== null);
  const canEdit = recipe.source === 'user';
  const canDelete = recipe.source !== 'seed';

  const confirmDelete = () =>
    Alert.alert('Delete recipe?', `“${recipe.name}” will be removed from this phone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          router.back();
          await deleteRecipe(recipe.id);
        },
      },
    ]);

  const openMenu = () =>
    Alert.alert(recipe.name, undefined, [
      ...(canEdit ? [{ text: 'Edit', onPress: () => router.push({ pathname: '/recipe/[slug]/edit', params: { slug: recipe.slug } }) }] : []),
      ...(canDelete ? [{ text: 'Delete', style: 'destructive' as const, onPress: confirmDelete }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon={isFavorite ? 'heartFill' : 'heart'}
                label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                color={isFavorite ? theme.danger : theme.text}
                onPress={() => toggleFavorite(recipe)}
              />
              {canEdit || canDelete ? <IconButton icon="more" label="More actions" onPress={openMenu} /> : null}
            </View>
          ),
        }}
      />

      <RecipeImage recipe={recipe} style={styles.hero} iconSize={64} />

      <View style={styles.gap}>
        <ThemedText type="display">{recipe.name}</ThemedText>
        <ChipRow>
          {recipe.cuisine ? <Chip label={recipe.cuisine} /> : null}
          {category ? <Chip label={category} /> : null}
          {tags.map((t) => (
            <Chip key={t.id} label={t.name} tone={t.type === 'allergen' ? 'danger' : 'primary'} icon={t.type === 'allergen' ? 'warning' : undefined} />
          ))}
        </ChipRow>
        {recipe.description ? <ThemedText themeColor="textSecondary">{recipe.description}</ThemedText> : null}
      </View>

      <View style={[styles.facts, { backgroundColor: theme.surfaceMuted }]}>
        <Fact icon="people" label="Serves" value={String(recipe.servings)} />
        {recipe.prepMinutes !== null ? <Fact icon="clock" label="Prep" value={`${recipe.prepMinutes} min`} /> : null}
        {recipe.cookMinutes !== null ? <Fact icon="flame" label="Cook" value={`${recipe.cookMinutes} min`} /> : null}
      </View>

      <Card>
        <ThemedText type="heading">Ingredients</ThemedText>
        {recipe.ingredients.map((row) => {
          const measure = formatMeasure(row);
          return (
            <View key={row.ingredientId} style={styles.ingredientRow}>
              <View style={[styles.dot, { backgroundColor: theme.primary }]} />
              <ThemedText style={styles.flex}>
                {measure ? <ThemedText style={styles.bold}>{measure} </ThemedText> : null}
                {catalogue.ingredients.get(row.ingredientId)?.name}
                {row.optional ? <ThemedText themeColor="textMuted"> (optional)</ThemedText> : null}
                {row.note ? <ThemedText themeColor="textMuted"> — {row.note}</ThemedText> : null}
              </ThemedText>
            </View>
          );
        })}
      </Card>

      {hasNutrition ? (
        <Card tone="muted">
          <ThemedText type="heading">Nutrition per serving</ThemedText>
          <View style={styles.nutrition}>
            <Nutrient label="Calories" value={recipe.calories} unit="kcal" />
            <Nutrient label="Protein" value={recipe.proteinG} unit="g" />
            <Nutrient label="Carbs" value={recipe.carbsG} unit="g" />
            <Nutrient label="Fat" value={recipe.fatG} unit="g" />
          </View>
        </Card>
      ) : null}

      {recipe.steps.length > 0 ? (
        <Card>
          <ThemedText type="heading">Method</ThemedText>
          {recipe.steps.map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: theme.primarySoft }]}>
                <ThemedText type="label" style={{ color: theme.primaryText }}>
                  {i + 1}
                </ThemedText>
              </View>
              <ThemedText style={styles.flex}>{step}</ThemedText>
            </View>
          ))}
        </Card>
      ) : null}

      <StarRating recipeId={recipe.id} />

      {recipe.source === 'themealdb' ? (
        <ThemedText type="caption" themeColor="textMuted" style={styles.center}>
          Discovered recipe · nutrition info not available
        </ThemedText>
      ) : null}
    </Screen>
  );
}

function Fact({ icon, label, value }: { icon: 'people' | 'clock' | 'flame'; label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={20} color={theme.primaryText} />
      <ThemedText type="caption" themeColor="textMuted">
        {label}
      </ThemedText>
      <ThemedText type="label">{value}</ThemedText>
    </View>
  );
}

function Nutrient({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  if (value === null) return null;
  return (
    <View style={styles.fact}>
      <ThemedText type="heading">
        {Number(value.toFixed(1))}
        <ThemedText type="caption"> {unit}</ThemedText>
      </ThemedText>
      <ThemedText type="caption" themeColor="textMuted">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  hero: { height: 220, borderRadius: Radii.lg, overflow: 'hidden' },
  gap: { gap: Spacing.two },
  facts: { flexDirection: 'row', borderRadius: Radii.lg, paddingVertical: Spacing.three },
  fact: { flex: 1, alignItems: 'center', gap: 2 },
  ingredientRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  nutrition: { flexDirection: 'row' },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});

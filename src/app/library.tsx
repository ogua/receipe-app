import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Banner, Button, Card, Chip, ChipRow, EmptyState, Icon, Input, ProgressBar, Screen, Skeleton } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import { useOnline } from '@/hooks/use-online';
import { useTheme } from '@/hooks/use-theme';
import { mealDb, MealDbError } from '@/lib/mealdb/client';
import type { MealDbMeal, MealDbMealStub } from '@/lib/mealdb/types';
import { importMeals, removeImportedRecipes, type ImportProgress, type ImportSummary } from '@/services/library';
import { useCatalogue } from '@/stores/catalogue-store';

type Mode = 'search' | 'ingredient' | 'category' | 'cuisine' | 'random';
type Meal = MealDbMeal | MealDbMealStub;

const MODES: { value: Mode; label: string }[] = [
  { value: 'search', label: 'By name' },
  { value: 'ingredient', label: 'By ingredient' },
  { value: 'category', label: 'Category' },
  { value: 'cuisine', label: 'Cuisine' },
  { value: 'random', label: 'Surprise me' },
];

/** Discover: search the online recipe collection and save recipes to the phone. */
export default function LibraryScreen() {
  const params = useLocalSearchParams<{ ingredient?: string }>();
  const theme = useTheme();
  const online = useOnline();
  const catalogue = useCatalogue();

  const [mode, setMode] = useState<Mode>(params.ingredient ? 'ingredient' : 'search');
  const [query, setQuery] = useState(params.ingredient ?? '');
  const [lists, setLists] = useState<{ categories: string[]; areas: string[] } | null>(null);
  const [results, setResults] = useState<Meal[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const importedIds = useMemo(
    () => new Set(catalogue.recipeList.map((r) => r.externalId).filter((id): id is string => !!id)),
    [catalogue],
  );
  const importedCount = catalogue.recipeList.filter((r) => r.source === 'themealdb').length;
  const importing = progress !== null;

  const run = async (fetcher: (signal: AbortSignal) => Promise<Meal[]>) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    setSummary(null);
    setSelected(new Set());
    try {
      setResults(await fetcher(controller.signal));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof MealDbError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  };

  // Lists for the category / cuisine pickers, fetched once when needed.
  useEffect(() => {
    if (!online || lists || (mode !== 'category' && mode !== 'cuisine')) return;
    Promise.all([mealDb.categories(), mealDb.areas()])
      .then(([categories, areas]) => setLists({ categories, areas }))
      .catch(() => setError('Couldn’t load the recipe collection. Please try again.'));
  }, [online, lists, mode]);

  // Arriving from the finder's "Search online": run the ingredient search straight away.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current || !params.ingredient || !online) return;
    autoRan.current = true;
    run((signal) => mealDb.byIngredient(params.ingredient!, signal));
  }, [params.ingredient, online]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    if (mode === 'search') run((s) => mealDb.searchByName(q, s));
    if (mode === 'ingredient') run((s) => mealDb.byIngredient(q, s));
  };

  const surprise = () =>
    run(async (signal) => {
      const meals = await Promise.all(Array.from({ length: 10 }, () => mealDb.random(signal)));
      return meals.filter((m): m is MealDbMeal => !!m);
    });

  const startImport = async (items: Meal[]) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setSummary(null);
    setProgress({ done: 0, total: items.length, added: 0, skipped: 0, failed: 0 });
    try {
      setSummary(await importMeals(items, { onProgress: setProgress, signal: controller.signal }));
      setSelected(new Set());
    } finally {
      setProgress(null);
    }
  };

  const newResults = results?.filter((m) => !importedIds.has(m.idMeal)) ?? [];
  const toImport = selected.size > 0 ? newResults.filter((m) => selected.has(m.idMeal)) : newResults;

  const confirmRemoveAll = () =>
    Alert.alert('Remove discovered recipes?', `All ${importedCount} recipes you saved from Discover will be removed from this phone, including from your favorites.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeImportedRecipes() },
    ]);

  return (
    <Screen
      footer={
        progress ? (
          <View style={styles.progress}>
            <ThemedText type="small" themeColor="textSecondary">
              Saving {progress.done} of {progress.total}… ({progress.added} added)
            </ThemedText>
            <ProgressBar value={progress.total ? progress.done / progress.total : 0} />
            <Button title="Cancel" variant="ghost" size="sm" onPress={() => abortRef.current?.abort()} />
          </View>
        ) : newResults.length > 0 ? (
          <Button
            title={selected.size > 0 ? `Save ${toImport.length} selected` : `Save all ${toImport.length}`}
            icon="download"
            size="lg"
            disabled={!online}
            onPress={() => startImport(toImport)}
          />
        ) : undefined
      }>
      {!online ? <Banner icon="offline">You’re offline. Connect to the internet to explore new recipes — everything you’ve saved still works.</Banner> : null}

      <View style={[styles.hero, { backgroundColor: theme.primarySoft }]}>
        <Icon name="cloud" size={28} color={theme.primaryText} />
        <View style={styles.flex}>
          <ThemedText type="bodyStrong" style={{ color: theme.primaryText }}>
            Explore hundreds of dishes
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Save the ones you like — they’re kept on your phone, work offline and show up in your recommendations.
          </ThemedText>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modes}>
        {MODES.map((m) => (
          <Chip
            key={m.value}
            label={m.label}
            selected={mode === m.value}
            onPress={() => {
              setMode(m.value);
              setResults(null);
              setError(null);
            }}
          />
        ))}
      </ScrollView>

      {mode === 'search' || mode === 'ingredient' ? (
        <View style={styles.searchRow}>
          <View style={styles.flex}>
            <Input
              icon="search"
              value={query}
              onChangeText={setQuery}
              placeholder={mode === 'search' ? 'e.g. curry, soup, pancakes' : 'e.g. chicken, okra, rice'}
              returnKeyType="search"
              onSubmitEditing={submit}
              autoCorrect={false}
              editable={online}
            />
          </View>
          <Button title="Search" onPress={submit} disabled={!online || !query.trim()} />
        </View>
      ) : null}

      {mode === 'category' || mode === 'cuisine' ? (
        lists ? (
          <ChipRow>
            {(mode === 'category' ? lists.categories : lists.areas).map((value) => (
              <Chip
                key={value}
                label={value}
                onPress={() => run((s) => (mode === 'category' ? mealDb.byCategory(value, s) : mealDb.byArea(value, s)))}
              />
            ))}
          </ChipRow>
        ) : online ? (
          <Skeleton height={80} />
        ) : null
      ) : null}

      {mode === 'random' ? <Button title="Get 10 random recipes" icon="shuffle" variant="secondary" disabled={!online} onPress={surprise} /> : null}

      {error ? <Banner icon="warning" tone="danger">{error}</Banner> : null}
      {summary ? (
        <Banner icon="checkCircle" tone="primary">
          Added {summary.added} recipe{summary.added === 1 ? '' : 's'}
          {summary.skipped ? ` · ${summary.skipped} already saved` : ''}
          {summary.failed ? ` · ${summary.failed} failed` : ''}.
        </Banner>
      ) : null}

      {loading ? (
        <View style={styles.list}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={64} radius={Radii.md} />
          ))}
        </View>
      ) : results ? (
        results.length === 0 ? (
          <EmptyState icon="search" title="No recipes found" hint="Try another word, category or cuisine." />
        ) : (
          <View style={styles.list}>
            <View style={styles.listHeader}>
              <ThemedText type="label" themeColor="textSecondary">
                {results.length} found · {results.length - newResults.length} already saved
              </ThemedText>
              {selected.size > 0 ? <Chip label="Clear selection" onPress={() => setSelected(new Set())} /> : null}
            </View>
            {results.map((meal) => {
              const imported = importedIds.has(meal.idMeal);
              const isSelected = selected.has(meal.idMeal);
              return (
                <Pressable
                  key={meal.idMeal}
                  disabled={imported || importing}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected || imported, disabled: imported }}
                  accessibilityLabel={`${meal.strMeal}${imported ? ', already saved' : ''}`}
                  onPress={() => {
                    const next = new Set(selected);
                    if (isSelected) next.delete(meal.idMeal);
                    else next.add(meal.idMeal);
                    setSelected(next);
                  }}
                  style={[styles.mealRow, { backgroundColor: isSelected ? theme.primarySoft : theme.surface, borderColor: theme.border }]}>
                  {meal.strMealThumb ? (
                    <Image source={{ uri: `${meal.strMealThumb}/preview` }} style={styles.thumb} contentFit="cover" />
                  ) : (
                    <View style={[styles.thumb, { backgroundColor: theme.surfaceMuted }]} />
                  )}
                  <ThemedText type="bodyStrong" style={styles.flex} numberOfLines={2}>
                    {meal.strMeal}
                  </ThemedText>
                  {imported ? (
                    <Chip label="Saved" icon="check" tone="primary" />
                  ) : (
                    <Icon name={isSelected ? 'checkCircle' : 'add'} size={22} color={isSelected ? theme.primary : theme.textMuted} />
                  )}
                </Pressable>
              );
            })}
          </View>
        )
      ) : null}

      <Card tone="muted">
        <ThemedText type="heading">Saved from Discover</ThemedText>
        <ThemedText themeColor="textSecondary">
          {importedCount} recipe{importedCount === 1 ? '' : 's'} saved on this phone.
        </ThemedText>
        {importedCount > 0 ? <Button title="Remove discovered recipes" icon="trash" variant="ghost" onPress={confirmRemoveAll} disabled={importing} /> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  modes: { gap: 8 },
  searchRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  flex: { flex: 1 },
  list: { gap: Spacing.two },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 8,
    borderRadius: Radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumb: { width: 56, height: 56, borderRadius: Radii.sm },
  progress: { gap: Spacing.two },
  hero: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: Spacing.three, borderRadius: Radii.lg },
});

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { RecipeCard } from '@/components/recipe-card';
import { ThemedText } from '@/components/themed-text';
import { Chip, ChipRow, EmptyState, IconButton, Input, Screen } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { RecipeSource } from '@/lib/types';
import { useCatalogue } from '@/stores/catalogue-store';

const SOURCES: { value: RecipeSource | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'seed', label: 'Ghanaian classics' },
  { value: 'themealdb', label: 'Discovered' },
  { value: 'user', label: 'My recipes' },
];

/** Port of RecipeIndex: search + category / cuisine / dietary-tag (AND) filters. */
export default function BrowseScreen() {
  const catalogue = useCatalogue();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [source, setSource] = useState<RecipeSource | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const recipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogue.recipeList
      .filter(
        (r) =>
          r.isPublished &&
          (!q || r.name.toLowerCase().includes(q)) &&
          (categoryId === null || r.categoryId === categoryId) &&
          (cuisine === null || r.cuisine === cuisine) &&
          (source === null || r.source === source) &&
          tagIds.every((t) => r.tagIds.includes(t)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [catalogue, search, categoryId, cuisine, tagIds, source]);

  const activeFilters = (categoryId !== null ? 1 : 0) + (cuisine !== null ? 1 : 0) + tagIds.length + (source !== null ? 1 : 0);
  const usedCategories = catalogue.categoryList.filter((c) => catalogue.recipeList.some((r) => r.categoryId === c.id));

  const resetFilters = () => {
    setCategoryId(null);
    setCuisine(null);
    setTagIds([]);
    setSource(null);
  };

  const header = (
    <View style={styles.controls}>
      <Input icon="search" value={search} onChangeText={setSearch} placeholder="Search recipes" autoCorrect={false} clearButtonMode="while-editing" />
      <View style={styles.filterBar}>
        <Chip
          label={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
          icon={showFilters ? 'chevronUp' : 'filter'}
          selected={activeFilters > 0}
          onPress={() => setShowFilters((v) => !v)}
        />
        <ThemedText type="small" themeColor="textMuted">
          {recipes.length} recipe{recipes.length === 1 ? '' : 's'}
        </ThemedText>
      </View>
      {showFilters ? (
        <View style={styles.filters}>
          <FilterGroup title="Source">
            {SOURCES.map((s) => (
              <Chip key={s.label} label={s.label} selected={source === s.value} onPress={() => setSource(s.value)} />
            ))}
          </FilterGroup>
          <FilterGroup title="Category">
            {usedCategories.map((c) => (
              <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
            ))}
          </FilterGroup>
          <FilterGroup title="Cuisine" scroll>
            {catalogue.cuisines.map((c) => (
              <Chip key={c} label={c} selected={cuisine === c} onPress={() => setCuisine(cuisine === c ? null : c)} />
            ))}
          </FilterGroup>
          <FilterGroup title="Dietary">
            {catalogue.tagList.map((t) => (
              <Chip
                key={t.id}
                label={t.name}
                tone={t.type === 'allergen' ? 'danger' : 'neutral'}
                selected={tagIds.includes(t.id)}
                onPress={() => setTagIds(tagIds.includes(t.id) ? tagIds.filter((x) => x !== t.id) : [...tagIds, t.id])}
              />
            ))}
          </FilterGroup>
          {activeFilters > 0 ? <Chip label="Reset filters" icon="close" onPress={resetFilters} /> : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen
      title="Recipes"
      subtitle="Everything in your collection, ready offline."
      scroll={false}
      headerRight={
        <>
          <IconButton icon="cloud" label="Discover recipes" onPress={() => router.push('/library')} />
          <IconButton icon="add" label="Add my own recipe" onPress={() => router.push('/recipe/new')} />
        </>
      }>
      <FlatList
        data={recipes}
        keyExtractor={(r) => String(r.id)}
        renderItem={({ item }) => <RecipeCard recipe={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title="No recipes match"
            hint="Try a different search or clear the filters, or discover more recipes online."
            actionLabel="Discover recipes"
            onAction={() => router.push('/library')}
          />
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={6}
        windowSize={7}
      />
    </Screen>
  );
}

function FilterGroup({ title, children, scroll }: { title: string; children: React.ReactNode; scroll?: boolean }) {
  return (
    <View style={styles.group}>
      <ThemedText type="label" themeColor="textSecondary">
        {title}
      </ThemedText>
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hscroll}>
          {children}
        </ScrollView>
      ) : (
        <ChipRow>{children}</ChipRow>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.three, gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  controls: { gap: Spacing.two },
  filterBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  filters: { gap: Spacing.three, paddingVertical: Spacing.two },
  group: { gap: Spacing.two },
  hscroll: { gap: 8 },
});

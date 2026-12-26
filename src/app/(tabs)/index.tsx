import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { IngredientPicker } from '@/components/ingredient-picker';
import { ResultCard } from '@/components/result-card';
import { ThemedText } from '@/components/themed-text';
import { Banner, Button, Card, Chip, ChipRow, Icon, type IconName, Input, ProgressBar, Screen } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseIngredientText } from '@/lib/nl-parse';
import { leftoverCoverage, recommend } from '@/lib/recommend';
import { useCatalogue } from '@/stores/catalogue-store';
import { useFinderStore } from '@/stores/finder-store';
import { useUserContext, useUserStore } from '@/stores/user-store';

/** Port of RecipeFinder: "What's in your kitchen?" → ranked recipes. */
export default function FinderScreen() {
  const theme = useTheme();
  const catalogue = useCatalogue();
  const user = useUserContext();
  const pantryIds = useUserStore((s) => s.pantryIds);
  const savePantry = useUserStore((s) => s.savePantry);
  const { selectedIds, searched, unresolved, setSelected, addIngredients, dismissUnresolved, search, clear } = useFinderStore();
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // After the first search, results follow the chips live (add/remove updates instantly).
  const results = useMemo(() => (searched ? recommend(catalogue, selectedIds, user) : []), [catalogue, searched, selectedIds, user]);
  const coverage = searched ? leftoverCoverage(results, selectedIds) : 0;
  const used = Math.round(coverage * selectedIds.length);

  const findRecipes = () => {
    setNotice(null);
    if (text.trim()) {
      const parsed = parseIngredientText(catalogue, text);
      addIngredients(parsed.ids, parsed.unresolved);
      setText('');
    }
    search();
  };

  const names = selectedIds.map((id) => catalogue.ingredients.get(id)?.name).filter((n): n is string => !!n);
  const canSearch = !!text.trim() || selectedIds.length > 0;

  return (
    <Screen brand title="What’s in your kitchen?" subtitle="Tell us what’s left over — we’ll find meals that use it up.">
      <Card style={styles.inputCard}>
        <Input
          value={text}
          onChangeText={setText}
          placeholder="e.g. leftover rice, 2 tomatoes, half an onion and some smoked fish"
          multiline
          maxLength={500}
          accessibilityLabel="Describe your ingredients"
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={() => canSearch && findRecipes()}
        />

        <View style={styles.row}>
          <Button title="Scan a photo" icon="camera" variant="secondary" style={styles.flex} onPress={() => router.push('/scan')} />
          {pantryIds.length > 0 ? (
            <Button
              title="My pantry"
              icon="pantry"
              variant="outline"
              style={styles.flex}
              onPress={() => setSelected([...selectedIds, ...pantryIds])}
            />
          ) : null}
        </View>

        <View style={styles.divider}>
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <ThemedText type="caption" themeColor="textMuted">
            OR ADD ONE AT A TIME
          </ThemedText>
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
        </View>
        <IngredientPicker selected={selectedIds} onChange={setSelected} hideChips />

        {selectedIds.length > 0 ? (
          <View style={styles.gap}>
            <View style={styles.spread}>
              <ThemedText type="label">Your ingredients · {selectedIds.length}</ThemedText>
              <Button
                title="Clear all"
                variant="ghost"
                size="sm"
                onPress={() => {
                  clear();
                  setNotice(null);
                }}
              />
            </View>
            <ChipRow>
              {selectedIds.map((id) => (
                <Chip
                  key={id}
                  label={catalogue.ingredients.get(id)?.name ?? '?'}
                  tone="primary"
                  onRemove={() => setSelected(selectedIds.filter((s) => s !== id))}
                />
              ))}
            </ChipRow>
          </View>
        ) : null}

        {unresolved.length > 0 ? (
          <View style={[styles.unresolved, { backgroundColor: theme.accentSoft }]}>
            <ThemedText type="small" style={{ color: theme.accent }}>
              Not recognised — try another word or pick from the list:
            </ThemedText>
            <ChipRow>
              {unresolved.map((t) => (
                <Chip key={t} label={t} tone="accent" onRemove={() => dismissUnresolved(t)} />
              ))}
            </ChipRow>
          </View>
        ) : null}

        <Button title="Find recipes" icon="search" size="lg" onPress={findRecipes} disabled={!canSearch} />

        {selectedIds.length > 0 ? (
          <Button
            title="Save these as my pantry"
            icon="pantry"
            variant="ghost"
            size="sm"
            onPress={async () => {
              await savePantry(selectedIds);
              setNotice('Saved to your pantry.');
            }}
          />
        ) : null}
        {notice ? (
          <Banner icon="checkCircle" tone="primary">
            {notice}
          </Banner>
        ) : null}
      </Card>

      {!searched ? (
        <HowItWorks />
      ) : selectedIds.length === 0 ? (
        <Card tone="muted">
          <ThemedText type="bodyStrong">Add some ingredients</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Describe what you have, scan a photo, or pick ingredients from the list.
          </ThemedText>
        </Card>
      ) : (
        <View style={styles.results}>
          <View style={styles.spread}>
            <ThemedText type="title">Recipes for you</ThemedText>
            <ThemedText type="small" themeColor="textMuted">
              {results.length} match{results.length === 1 ? '' : 'es'}
            </ThemedText>
          </View>

          <Card>
            <View style={styles.spread}>
              <View style={styles.flex}>
                <ThemedText type="label" themeColor="textSecondary">
                  Leftover coverage
                </ThemedText>
                <ThemedText type="small" themeColor="textMuted">
                  {used} of {selectedIds.length} ingredients used across these recipes
                </ThemedText>
              </View>
              <ThemedText type="title" style={{ color: coverage >= 0.8 ? theme.primaryText : theme.accent }}>
                {Math.round(coverage * 100)}%
              </ThemedText>
            </View>
            <ProgressBar value={coverage} />
          </Card>

          {results.length === 0 ? (
            <Card tone="muted">
              <ThemedText type="bodyStrong">No close matches yet</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Add a few more ingredients, or explore more recipes below.
              </ThemedText>
            </Card>
          ) : (
            results.map((r) => <ResultCard key={r.recipe.id} result={r} />)
          )}

          {results.length < 5 && names.length > 0 ? (
            <Card style={styles.discover}>
              <View style={[styles.discoverIcon, { backgroundColor: theme.primarySoft }]}>
                <Icon name="cloud" size={24} color={theme.primaryText} />
              </View>
              <View style={styles.flex}>
                <ThemedText type="bodyStrong">Discover more recipes</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Explore hundreds more dishes made with {names.slice(0, 3).join(', ')} and save your favourites to cook offline.
                </ThemedText>
              </View>
              <Button
                title="Explore recipes"
                icon="chevronRight"
                variant="secondary"
                onPress={() => router.push({ pathname: '/library', params: { ingredient: names[0] } })}
              />
            </Card>
          ) : null}

          <ThemedText type="caption" themeColor="textMuted" style={styles.center}>
            Results follow the diet and allergy settings in your profile.
          </ThemedText>
        </View>
      )}
    </Screen>
  );
}

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'sparkles', title: 'Tell us what you have', body: 'Type it naturally or snap a photo of your fridge.' },
  { icon: 'bowl', title: 'Get matched recipes', body: 'Ranked by how much of your leftovers they use.' },
  { icon: 'leaf', title: 'Cook, save, waste less', body: 'Save favourites and they work offline.' },
];

function HowItWorks() {
  const theme = useTheme();
  return (
    <Card tone="muted">
      <ThemedText type="label" themeColor="textSecondary">
        HOW IT WORKS
      </ThemedText>
      {STEPS.map((s) => (
        <View key={s.title} style={styles.step}>
          <View style={[styles.stepIcon, { backgroundColor: theme.surface }]}>
            <Icon name={s.icon} size={20} color={theme.primaryText} />
          </View>
          <View style={styles.flex}>
            <ThemedText type="bodyStrong">{s.title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {s.body}
            </ThemedText>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  inputCard: { gap: Spacing.three },
  flex: { flex: 1 },
  gap: { gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  divider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  unresolved: { gap: Spacing.two, padding: 12, borderRadius: Radii.md },
  results: { gap: Spacing.three },
  discover: { gap: Spacing.three },
  discoverIcon: { width: 44, height: 44, borderRadius: Radii.md, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 4 },
  stepIcon: { width: 40, height: 40, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});

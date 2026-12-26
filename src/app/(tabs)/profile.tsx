import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { IngredientPicker } from '@/components/ingredient-picker';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, ChipRow, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useCatalogue } from '@/stores/catalogue-store';
import { useUserStore } from '@/stores/user-store';

/**
 * Port of ProfilePage (dietary preferences + pantry). No account: everything
 * is saved on this phone the moment it changes.
 */
export default function ProfileScreen() {
  const catalogue = useCatalogue();
  const dietaryTagIds = useUserStore((s) => s.dietaryTagIds);
  const saveDietaryTags = useUserStore((s) => s.saveDietaryTags);
  const pantryIds = useUserStore((s) => s.pantryIds);
  const savePantry = useUserStore((s) => s.savePantry);

  const toggleTag = (id: number) =>
    saveDietaryTags(dietaryTagIds.includes(id) ? dietaryTagIds.filter((t) => t !== id) : [...dietaryTagIds, id]);

  const diets = catalogue.tagList.filter((t) => t.type === 'diet');
  const allergens = catalogue.tagList.filter((t) => t.type === 'allergen');
  const counts = { seed: 0, themealdb: 0, user: 0 };
  catalogue.recipeList.forEach((r) => counts[r.source]++);

  return (
    <Screen title="Profile" subtitle="Your preferences stay on this phone.">
      <Card>
        <ThemedText type="heading">Dietary preferences</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Recommendations only include recipes that match every diet you choose, and never include your allergens.
        </ThemedText>
        <ThemedText type="label" themeColor="textSecondary">
          My diet
        </ThemedText>
        <ChipRow>
          {diets.map((t) => (
            <Chip key={t.id} label={t.name} selected={dietaryTagIds.includes(t.id)} onPress={() => toggleTag(t.id)} />
          ))}
        </ChipRow>
        <ThemedText type="label" themeColor="textSecondary">
          My allergies
        </ThemedText>
        <ChipRow>
          {allergens.map((t) => (
            <Chip key={t.id} label={t.name} tone="danger" selected={dietaryTagIds.includes(t.id)} onPress={() => toggleTag(t.id)} />
          ))}
        </ChipRow>
      </Card>

      <Card>
        <ThemedText type="heading">My pantry</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Staples you usually have. Load them into the finder with one tap.
        </ThemedText>
        <IngredientPicker selected={pantryIds} onChange={savePantry} placeholder="Add a pantry staple…" />
      </Card>

      <Card>
        <ThemedText type="heading">My library</ThemedText>
        <View style={styles.stats}>
          <Stat value={counts.seed} label="Ghanaian classics" />
          <Stat value={counts.themealdb} label="Discovered" />
          <Stat value={counts.user} label="My recipes" />
        </View>
        <Button title="Discover recipes" icon="cloud" variant="secondary" onPress={() => router.push('/library')} />
        <Button title="Add my own recipe" icon="add" variant="outline" onPress={() => router.push('/recipe/new')} />
      </Card>

      <ThemedText type="caption" themeColor="textMuted" style={styles.about}>
        LeftoverChef works offline. Photo scanning and discovering new recipes need an internet connection.
      </ThemedText>
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="title">{value}</ThemedText>
      <ThemedText type="caption" themeColor="textMuted" style={styles.center}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.two },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  center: { textAlign: 'center' },
  about: { textAlign: 'center', paddingHorizontal: Spacing.three },
});

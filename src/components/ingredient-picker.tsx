import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip, ChipRow, Icon, Input } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { searchIngredients } from '@/lib/catalogue';
import { normalizeTerm } from '@/lib/text';
import { useCatalogue } from '@/stores/catalogue-store';

type Props = {
  selected: number[];
  onChange: (ids: number[]) => void;
  placeholder?: string;
  /** Recipe form: offer "Add “xyz”" when nothing matches. */
  onCreate?: (name: string) => void;
  /** Hide the selected chips (caller renders them itself). */
  hideChips?: boolean;
};

/** Port of the IngredientPicker Livewire component: autocomplete over names and aliases. */
export function IngredientPicker({ selected, onChange, placeholder = 'Search ingredients…', onCreate, hideChips }: Props) {
  const theme = useTheme();
  const catalogue = useCatalogue();
  const [query, setQuery] = useState('');
  const suggestions = searchIngredients(catalogue, query, selected);
  const cleaned = normalizeTerm(query);
  const canCreate = !!onCreate && cleaned.length >= 2 && !catalogue.ingredientIdByName.has(cleaned) && !catalogue.ingredientIdByAlias.has(cleaned);

  const pick = (id: number) => {
    onChange([...selected, id]);
    setQuery('');
  };

  return (
    <View style={styles.wrapper}>
      <Input
        icon="search"
        value={query}
        onChangeText={setQuery}
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => suggestions[0] && pick(suggestions[0].id)}
      />
      {query.trim() !== '' && (suggestions.length > 0 || canCreate) ? (
        <View style={[styles.dropdown, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {suggestions.map((s) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`Add ${s.name}`}
              onPress={() => pick(s.id)}
              style={({ pressed }) => [styles.option, pressed && { backgroundColor: theme.surfaceMuted }]}>
              <ThemedText style={styles.flex}>{s.name}</ThemedText>
              {s.group ? (
                <ThemedText type="caption" themeColor="textMuted">
                  {s.group}
                </ThemedText>
              ) : null}
            </Pressable>
          ))}
          {canCreate ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onCreate!(cleaned);
                setQuery('');
              }}
              style={({ pressed }) => [styles.option, pressed && { backgroundColor: theme.surfaceMuted }]}>
              <Icon name="add" size={16} color={theme.primaryText} />
              <ThemedText style={[styles.flex, { color: theme.primaryText }]}>Add “{cleaned}” as a new ingredient</ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!hideChips && selected.length > 0 ? (
        <ChipRow>
          {selected.map((id) => (
            <Chip
              key={id}
              label={catalogue.ingredients.get(id)?.name ?? '?'}
              tone="primary"
              onRemove={() => onChange(selected.filter((s) => s !== id))}
            />
          ))}
        </ChipRow>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.two },
  dropdown: { borderWidth: 1, borderRadius: Radii.md, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: 14, paddingVertical: 12 },
  flex: { flex: 1 },
});

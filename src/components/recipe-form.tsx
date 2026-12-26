import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { IngredientPicker } from '@/components/ingredient-picker';
import { RecipeImage } from '@/components/recipe-image';
import { ThemedText } from '@/components/themed-text';
import { Banner, Button, Card, Chip, ChipRow, IconButton, Input, Screen } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import type { RecipeDraft } from '@/db/catalogue-repo';
import { useTheme } from '@/hooks/use-theme';
import { deriveTagSlugs } from '@/lib/derive-tags';
import { parseMeasure } from '@/lib/measure';
import type { Recipe } from '@/lib/types';
import { createIngredients, persistRecipePhoto } from '@/services/library';
import { useCatalogue } from '@/stores/catalogue-store';

type Row = { ingredientId: number; measure: string; optional: boolean };

function toNumber(s: string): number | null {
  const n = Number(s.replace(',', '.'));
  return s.trim() && Number.isFinite(n) ? n : null;
}

/**
 * Add / edit a personal recipe — replaces the Filament recipe form and its
 * ingredients relation manager. Diet and allergen tags are suggested from the
 * ingredients and can be adjusted.
 */
export function RecipeForm({ initial, onSave }: { initial?: Recipe; onSave: (draft: RecipeDraft) => Promise<void> }) {
  const theme = useTheme();
  const catalogue = useCatalogue();

  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [categoryId, setCategoryId] = useState<number | null>(initial?.categoryId ?? null);
  const [cuisine, setCuisine] = useState(initial?.cuisine ?? '');
  const [servings, setServings] = useState(String(initial?.servings ?? 4));
  const [prep, setPrep] = useState(initial?.prepMinutes?.toString() ?? '');
  const [cook, setCook] = useState(initial?.cookMinutes?.toString() ?? '');
  const [calories, setCalories] = useState(initial?.calories?.toString() ?? '');
  const [protein, setProtein] = useState(initial?.proteinG?.toString() ?? '');
  const [carbs, setCarbs] = useState(initial?.carbsG?.toString() ?? '');
  const [fat, setFat] = useState(initial?.fatG?.toString() ?? '');
  const [photo, setPhoto] = useState<string | null>(initial?.localImage ?? null);
  const [rows, setRows] = useState<Row[]>(
    initial?.ingredients.map((r) => ({
      ingredientId: r.ingredientId,
      measure: r.rawMeasure ?? [r.quantity ?? '', r.unit ?? ''].join(' ').trim(),
      optional: r.optional,
    })) ?? [],
  );
  const [steps, setSteps] = useState<string[]>(initial?.steps.length ? initial.steps : ['']);
  const [manualTagIds, setManualTagIds] = useState<number[] | null>(initial ? initial.tagIds : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const tagIdBySlug = useMemo(() => new Map(catalogue.tagList.map((t) => [t.slug, t.id])), [catalogue]);
  const suggestedTagIds = deriveTagSlugs(
    rows.map((r) => ({ name: catalogue.ingredients.get(r.ingredientId)?.name ?? '', optional: r.optional })),
  )
    .map((s) => tagIdBySlug.get(s))
    .filter((id): id is number => id !== undefined);
  const tagIds = manualTagIds ?? suggestedTagIds;

  const pickPhoto = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera access needed', 'Allow camera access in Settings to take a photo.');
        return;
      }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.8 };
    const result = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  const addCreatedIngredient = async (ingredientName: string) => {
    const [id] = await createIngredients([ingredientName]);
    setRows((r) => (r.some((x) => x.ingredientId === id) ? r : [...r, { ingredientId: id, measure: '', optional: false }]));
  };

  const save = async () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Give your recipe a name.';
    if (rows.length === 0) e.ingredients = 'Add at least one ingredient.';
    if (!steps.some((s) => s.trim())) e.steps = 'Add at least one step.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      // Copy a newly picked photo into app storage (an unchanged one is already there).
      const localImage = photo && photo !== initial?.localImage ? persistRecipePhoto(photo) : photo;
      await onSave({
        name: name.trim(),
        description: description.trim() || null,
        steps: steps.map((s) => s.trim()).filter(Boolean),
        imageUrl: null,
        localImage,
        categoryId,
        cuisine: cuisine.trim() || null,
        servings: Math.max(1, Math.round(toNumber(servings) ?? 4)),
        calories: toNumber(calories),
        proteinG: toNumber(protein),
        carbsG: toNumber(carbs),
        fatG: toNumber(fat),
        prepMinutes: toNumber(prep),
        cookMinutes: toNumber(cook),
        source: 'user',
        externalId: null,
        tagIds,
        ingredients: rows.map((r) => {
          const parsed = parseMeasure(r.measure);
          const understood = parsed.quantity !== null || parsed.unit !== null;
          return { ingredientId: r.ingredientId, ...parsed, optional: r.optional, note: null, rawMeasure: understood ? null : r.measure.trim() || null };
        }),
      });
    } catch (err) {
      console.error(err);
      Alert.alert('Couldn’t save', 'Something went wrong saving your recipe. Please try again.');
      setSaving(false);
    }
  };

  const previewRecipe = { ...(initial ?? ({} as Recipe)), localImage: photo, imageUrl: initial?.imageUrl ?? null };

  return (
    <Screen footer={<Button title="Save recipe" size="lg" onPress={save} loading={saving} />}>
      <Card>
        <RecipeImage recipe={previewRecipe} style={styles.photo} />
        <View style={styles.row}>
          <Button title="Take photo" icon="camera" variant="secondary" size="sm" style={styles.flex} onPress={() => pickPhoto(true)} />
          <Button title="Choose photo" icon="photoLibrary" variant="secondary" size="sm" style={styles.flex} onPress={() => pickPhoto(false)} />
        </View>
        {photo ? <Button title="Remove photo" variant="ghost" size="sm" onPress={() => setPhoto(null)} /> : null}
      </Card>

      <Card>
        <Input label="Name" value={name} onChangeText={setName} placeholder="e.g. Grandma’s palm nut soup" error={errors.name} />
        <Input label="Description" optional value={description} onChangeText={setDescription} multiline placeholder="What makes it special?" />
        <ThemedText type="label" themeColor="textSecondary">
          Category
        </ThemedText>
        <ChipRow>
          {catalogue.categoryList.map((c) => (
            <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
          ))}
        </ChipRow>
        <Input label="Cuisine" optional value={cuisine} onChangeText={setCuisine} placeholder="e.g. Ghanaian" />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Input label="Serves" value={servings} onChangeText={setServings} keyboardType="number-pad" />
          </View>
          <View style={styles.flex}>
            <Input label="Prep (min)" value={prep} onChangeText={setPrep} keyboardType="number-pad" />
          </View>
          <View style={styles.flex}>
            <Input label="Cook (min)" value={cook} onChangeText={setCook} keyboardType="number-pad" />
          </View>
        </View>
      </Card>

      <Card>
        <ThemedText type="heading">Ingredients</ThemedText>
        <IngredientPicker
          selected={rows.map((r) => r.ingredientId)}
          onChange={(ids) =>
            setRows(ids.map((id) => rows.find((r) => r.ingredientId === id) ?? { ingredientId: id, measure: '', optional: false }))
          }
          onCreate={addCreatedIngredient}
          placeholder="Add an ingredient…"
          hideChips
        />
        {errors.ingredients ? <Banner icon="warning" tone="danger">{errors.ingredients}</Banner> : null}
        {rows.map((row, i) => (
          <View key={row.ingredientId} style={[styles.ingredientRow, { borderColor: theme.border }]}>
            <View style={styles.flex}>
              <ThemedText type="bodyStrong">{catalogue.ingredients.get(row.ingredientId)?.name}</ThemedText>
              <TextInput
                value={row.measure}
                onChangeText={(t) => setRows(rows.map((r, j) => (j === i ? { ...r, measure: t } : r)))}
                placeholder="Amount, e.g. 2 cups"
                placeholderTextColor={theme.textMuted}
                style={[styles.measure, { color: theme.text, borderColor: theme.borderStrong }]}
                accessibilityLabel={`Amount of ${catalogue.ingredients.get(row.ingredientId)?.name}`}
              />
            </View>
            <View style={styles.optional}>
              <ThemedText type="caption" themeColor="textMuted">
                Optional
              </ThemedText>
              <Switch
                value={row.optional}
                onValueChange={(v) => setRows(rows.map((r, j) => (j === i ? { ...r, optional: v } : r)))}
                trackColor={{ true: theme.primary }}
              />
            </View>
            <IconButton icon="trash" label="Remove ingredient" color={theme.danger} onPress={() => setRows(rows.filter((_, j) => j !== i))} />
          </View>
        ))}
      </Card>

      <Card>
        <ThemedText type="heading">Method</ThemedText>
        {errors.steps ? <Banner icon="warning" tone="danger">{errors.steps}</Banner> : null}
        {steps.map((step, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={[styles.stepNumber, { backgroundColor: theme.primarySoft }]}>
              <ThemedText type="label" style={{ color: theme.primaryText }}>
                {i + 1}
              </ThemedText>
            </View>
            <View style={styles.flex}>
              <Input value={step} onChangeText={(t) => setSteps(steps.map((s, j) => (j === i ? t : s)))} multiline placeholder="Describe this step" />
            </View>
            <View>
              {i > 0 ? (
                <IconButton
                  icon="chevronUp"
                  label="Move step up"
                  size={18}
                  onPress={() => setSteps(steps.map((s, j) => (j === i - 1 ? steps[i] : j === i ? steps[i - 1] : s)))}
                />
              ) : null}
              {steps.length > 1 ? (
                <IconButton icon="close" label="Remove step" size={18} onPress={() => setSteps(steps.filter((_, j) => j !== i))} />
              ) : null}
            </View>
          </View>
        ))}
        <Button title="Add step" icon="add" variant="outline" size="sm" onPress={() => setSteps([...steps, ''])} />
      </Card>

      <Card>
        <ThemedText type="heading">Diet & allergens</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {manualTagIds ? 'Adjusted by you.' : 'Suggested from your ingredients — tap to adjust.'} Halal and gluten-free are never
          set automatically.
        </ThemedText>
        <ChipRow>
          {catalogue.tagList.map((t) => (
            <Chip
              key={t.id}
              label={t.name}
              tone={t.type === 'allergen' ? 'danger' : 'neutral'}
              selected={tagIds.includes(t.id)}
              onPress={() => setManualTagIds(tagIds.includes(t.id) ? tagIds.filter((x) => x !== t.id) : [...tagIds, t.id])}
            />
          ))}
        </ChipRow>
        {manualTagIds ? (
          <Pressable onPress={() => setManualTagIds(null)} accessibilityRole="button">
            <ThemedText type="small" style={{ color: theme.primaryText }}>
              Reset to suggestions
            </ThemedText>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <ThemedText type="heading">Nutrition per serving</ThemedText>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Input label="kcal" optional value={calories} onChangeText={setCalories} keyboardType="decimal-pad" />
          </View>
          <View style={styles.flex}>
            <Input label="Protein g" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Input label="Carbs g" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" />
          </View>
          <View style={styles.flex}>
            <Input label="Fat g" value={fat} onChangeText={setFat} keyboardType="decimal-pad" />
          </View>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { height: 180, borderRadius: Radii.md, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two },
  measure: { borderWidth: 1, borderRadius: Radii.sm, paddingHorizontal: 10, paddingVertical: 6, marginTop: 4, fontSize: 14 },
  optional: { alignItems: 'center' },
  stepRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  stepNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
});

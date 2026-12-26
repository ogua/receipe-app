import type { SQLiteDatabase } from 'expo-sqlite';

import type { CatalogueData } from '@/lib/catalogue';
import { guessGroup } from '@/lib/derive-tags';
import { slugify } from '@/lib/text';
import type { Recipe, RecipeIngredient, RecipeSource, TagType } from '@/lib/types';

export type RecipeDraft = Omit<Recipe, 'id' | 'slug' | 'createdAt' | 'isPublished'> & { slug?: string };

type RecipeRow = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  steps: string;
  image_url: string | null;
  local_image: string | null;
  category_id: number | null;
  cuisine: string | null;
  servings: number;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  source: RecipeSource;
  external_id: string | null;
  is_published: number;
  created_at: number;
};

/** Read every catalogue table into plain objects for buildCatalogue(). */
export async function loadCatalogueData(db: SQLiteDatabase): Promise<CatalogueData> {
  const [ingredients, aliases, substitutions, recipeRows, pivots, tagPivots, tags, categories] = await Promise.all([
    db.getAllAsync<{ id: number; name: string; slug: string; grp: string | null }>('SELECT id, name, slug, grp FROM ingredients'),
    db.getAllAsync<{ ingredient_id: number; alias: string }>('SELECT ingredient_id, alias FROM ingredient_aliases'),
    db.getAllAsync<{ ingredient_id: number; substitute_ingredient_id: number }>('SELECT * FROM ingredient_substitutions'),
    db.getAllAsync<RecipeRow>('SELECT * FROM recipes'),
    db.getAllAsync<{
      recipe_id: number;
      ingredient_id: number;
      quantity: number | null;
      unit: string | null;
      is_optional: number;
      note: string | null;
      raw_measure: string | null;
    }>('SELECT * FROM ingredient_recipe ORDER BY recipe_id, position'),
    db.getAllAsync<{ recipe_id: number; dietary_tag_id: number }>('SELECT * FROM dietary_tag_recipe'),
    db.getAllAsync<{ id: number; name: string; slug: string; type: TagType }>('SELECT * FROM dietary_tags'),
    db.getAllAsync<{ id: number; name: string; slug: string }>('SELECT * FROM categories'),
  ]);

  const rowsByRecipe = new Map<number, RecipeIngredient[]>();
  for (const p of pivots) {
    const list = rowsByRecipe.get(p.recipe_id) ?? [];
    list.push({
      ingredientId: p.ingredient_id,
      quantity: p.quantity,
      unit: p.unit,
      optional: !!p.is_optional,
      note: p.note,
      rawMeasure: p.raw_measure,
    });
    rowsByRecipe.set(p.recipe_id, list);
  }

  const tagsByRecipe = new Map<number, number[]>();
  for (const t of tagPivots) {
    const list = tagsByRecipe.get(t.recipe_id) ?? [];
    list.push(t.dietary_tag_id);
    tagsByRecipe.set(t.recipe_id, list);
  }

  return {
    ingredients: ingredients.map((i) => ({ id: i.id, name: i.name, slug: i.slug, group: i.grp })),
    aliases: aliases.map((a) => ({ ingredientId: a.ingredient_id, alias: a.alias })),
    substitutions: substitutions.map((s) => ({ ingredientId: s.ingredient_id, substituteId: s.substitute_ingredient_id })),
    recipes: recipeRows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      steps: safeParseSteps(r.steps),
      imageUrl: r.image_url,
      localImage: r.local_image,
      categoryId: r.category_id,
      cuisine: r.cuisine,
      servings: r.servings,
      calories: r.calories,
      proteinG: r.protein_g,
      carbsG: r.carbs_g,
      fatG: r.fat_g,
      prepMinutes: r.prep_minutes,
      cookMinutes: r.cook_minutes,
      source: r.source,
      externalId: r.external_id,
      isPublished: !!r.is_published,
      createdAt: r.created_at,
      ingredients: rowsByRecipe.get(r.id) ?? [],
      tagIds: tagsByRecipe.get(r.id) ?? [],
    })),
    tags,
    categories,
  };
}

function safeParseSteps(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

async function uniqueSlug(db: SQLiteDatabase, base: string, exceptId?: number): Promise<string> {
  const root = slugify(base) || 'recipe';
  for (let n = 1; ; n++) {
    const slug = n === 1 ? root : `${root}-${n}`;
    const row = await db.getFirstAsync<{ id: number }>('SELECT id FROM recipes WHERE slug = ?', slug);
    if (!row || row.id === exceptId) return slug;
  }
}

async function writeRelations(db: SQLiteDatabase, recipeId: number, draft: RecipeDraft) {
  await db.runAsync('DELETE FROM ingredient_recipe WHERE recipe_id = ?', recipeId);
  await db.runAsync('DELETE FROM dietary_tag_recipe WHERE recipe_id = ?', recipeId);

  const seen = new Set<number>();
  let position = 0;
  for (const row of draft.ingredients) {
    if (seen.has(row.ingredientId)) continue;
    seen.add(row.ingredientId);
    await db.runAsync(
      `INSERT INTO ingredient_recipe (recipe_id, ingredient_id, quantity, unit, is_optional, note, raw_measure, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      recipeId, row.ingredientId, row.quantity, row.unit, row.optional ? 1 : 0, row.note, row.rawMeasure, position++,
    );
  }
  for (const tagId of new Set(draft.tagIds)) {
    await db.runAsync('INSERT INTO dietary_tag_recipe (recipe_id, dietary_tag_id) VALUES (?, ?)', recipeId, tagId);
  }
}

function recipeValues(draft: RecipeDraft) {
  return [
    draft.name.trim(), draft.description, JSON.stringify(draft.steps), draft.imageUrl, draft.localImage,
    draft.categoryId, draft.cuisine, draft.servings, draft.calories, draft.proteinG, draft.carbsG, draft.fatG,
    draft.prepMinutes, draft.cookMinutes,
  ] as const;
}

/** Insert a recipe with its ingredient rows and tags. Call inside a transaction. */
export async function insertRecipe(db: SQLiteDatabase, draft: RecipeDraft): Promise<number> {
  const slug = draft.slug ?? (await uniqueSlug(db, draft.name));
  const result = await db.runAsync(
    `INSERT INTO recipes (name, description, steps, image_url, local_image, category_id, cuisine, servings, calories,
       protein_g, carbs_g, fat_g, prep_minutes, cook_minutes, slug, source, external_id, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    ...recipeValues(draft), slug, draft.source, draft.externalId, Date.now(),
  );
  const id = result.lastInsertRowId;
  await writeRelations(db, id, draft);
  return id;
}

/** Replace a recipe's fields, ingredient rows and tags. Call inside a transaction. */
export async function updateRecipe(db: SQLiteDatabase, id: number, draft: RecipeDraft): Promise<string> {
  const slug = draft.slug ?? (await uniqueSlug(db, draft.name, id));
  await db.runAsync(
    `UPDATE recipes SET name = ?, description = ?, steps = ?, image_url = ?, local_image = ?, category_id = ?,
       cuisine = ?, servings = ?, calories = ?, protein_g = ?, carbs_g = ?, fat_g = ?, prep_minutes = ?,
       cook_minutes = ?, slug = ? WHERE id = ?`,
    ...recipeValues(draft), slug, id,
  );
  await writeRelations(db, id, draft);
  return slug;
}

export async function deleteRecipes(db: SQLiteDatabase, ids: readonly number[]): Promise<void> {
  for (const id of ids) await db.runAsync('DELETE FROM recipes WHERE id = ?', id);
}

export async function ensureCategory(db: SQLiteDatabase, name: string): Promise<number> {
  const slug = slugify(name);
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM categories WHERE slug = ? OR name = ?', slug, name);
  if (existing) return existing.id;
  return (await db.runAsync('INSERT INTO categories (name, slug) VALUES (?, ?)', name, slug)).lastInsertRowId;
}

/** Find a canonical ingredient by exact name, or create it (lowercase) with a guessed group. */
export async function ensureIngredient(db: SQLiteDatabase, rawName: string, source: RecipeSource): Promise<number> {
  const name = rawName.trim().toLowerCase();
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM ingredients WHERE name = ?', name);
  if (existing) return existing.id;
  const byAlias = await db.getFirstAsync<{ ingredient_id: number }>(
    'SELECT ingredient_id FROM ingredient_aliases WHERE alias = ?',
    name,
  );
  if (byAlias) return byAlias.ingredient_id;
  return (
    await db.runAsync('INSERT INTO ingredients (name, slug, grp, source) VALUES (?, ?, ?, ?)', name, slugify(name), guessGroup(name), source)
  ).lastInsertRowId;
}

export async function addAlias(db: SQLiteDatabase, ingredientId: number, alias: string): Promise<void> {
  await db.runAsync('INSERT OR IGNORE INTO ingredient_aliases (ingredient_id, alias) VALUES (?, ?)', ingredientId, alias.toLowerCase());
}

export async function existingExternalIds(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ external_id: string }>('SELECT external_id FROM recipes WHERE external_id IS NOT NULL');
  return new Set(rows.map((r) => r.external_id));
}

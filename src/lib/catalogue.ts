import type { Category, DietaryTag, Ingredient, Recipe, Substitution } from '@/lib/types';

export type CatalogueData = {
  ingredients: Ingredient[];
  aliases: { ingredientId: number; alias: string }[];
  substitutions: Substitution[];
  recipes: Recipe[];
  tags: DietaryTag[];
  categories: Category[];
};

/**
 * In-memory, read-optimised view of the on-device database. Rebuilt whenever
 * recipes or ingredients change (seed, import, add, delete).
 */
export type Catalogue = {
  ingredients: Map<number, Ingredient>;
  /** Ingredients sorted by id — the prefix-match fallback scans in this order. */
  ingredientList: Ingredient[];
  ingredientIdByName: Map<string, number>;
  ingredientIdByAlias: Map<string, number>;
  aliasesByIngredient: Map<number, string[]>;
  substitutions: Substitution[];
  recipes: Map<number, Recipe>;
  /** Recipes sorted by id (stable candidate order for ranking ties). */
  recipeList: Recipe[];
  recipeIdBySlug: Map<string, number>;
  recipeIdsByIngredient: Map<number, number[]>;
  tags: Map<number, DietaryTag>;
  tagList: DietaryTag[];
  categories: Map<number, Category>;
  categoryList: Category[];
  cuisines: string[];
};

export function buildCatalogue(data: CatalogueData): Catalogue {
  const ingredientList = [...data.ingredients].sort((a, b) => a.id - b.id);
  const recipeList = [...data.recipes].sort((a, b) => a.id - b.id);

  const aliasesByIngredient = new Map<number, string[]>();
  for (const { ingredientId, alias } of data.aliases) {
    const list = aliasesByIngredient.get(ingredientId) ?? [];
    list.push(alias);
    aliasesByIngredient.set(ingredientId, list);
  }

  const recipeIdsByIngredient = new Map<number, number[]>();
  for (const recipe of recipeList) {
    for (const row of recipe.ingredients) {
      const list = recipeIdsByIngredient.get(row.ingredientId) ?? [];
      list.push(recipe.id);
      recipeIdsByIngredient.set(row.ingredientId, list);
    }
  }

  const cuisines = [...new Set(recipeList.map((r) => r.cuisine).filter((c): c is string => !!c))].sort();

  return {
    ingredients: new Map(ingredientList.map((i) => [i.id, i])),
    ingredientList,
    ingredientIdByName: new Map(ingredientList.map((i) => [i.name, i.id])),
    ingredientIdByAlias: new Map(data.aliases.map((a) => [a.alias, a.ingredientId])),
    aliasesByIngredient,
    substitutions: data.substitutions,
    recipes: new Map(recipeList.map((r) => [r.id, r])),
    recipeList,
    recipeIdBySlug: new Map(recipeList.map((r) => [r.slug, r.id])),
    recipeIdsByIngredient,
    tags: new Map(data.tags.map((t) => [t.id, t])),
    tagList: [...data.tags].sort((a, b) => a.id - b.id),
    categories: new Map(data.categories.map((c) => [c.id, c])),
    categoryList: [...data.categories].sort((a, b) => a.name.localeCompare(b.name)),
    cuisines,
  };
}

/** Autocomplete for the ingredient picker: name or alias contains the query, max 8, by name. */
export function searchIngredients(
  catalogue: Catalogue,
  query: string,
  excludeIds: readonly number[] = [],
  limit = 8,
): Ingredient[] {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];
  const exclude = new Set(excludeIds);

  return catalogue.ingredientList
    .filter(
      (i) =>
        !exclude.has(i.id) &&
        (i.name.includes(q) || (catalogue.aliasesByIngredient.get(i.id) ?? []).some((a) => a.includes(q))),
    )
    .sort((a, b) => {
      // Names that start with the query first, then alphabetical.
      const aStarts = a.name.startsWith(q) ? 0 : 1;
      const bStarts = b.name.startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}

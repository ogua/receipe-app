import { buildCatalogue, type CatalogueData } from '@/lib/catalogue';
import seed from '@/assets/data/seed.json';
import type { DietaryTag, Ingredient, Recipe, UserContext } from '@/lib/types';

let nextId = 1;

/** Tiny factory mirroring the Laravel test helpers (Ingredient::factory, makeRecipeWithIngredients). */
export function factory() {
  const data: CatalogueData = { ingredients: [], aliases: [], substitutions: [], recipes: [], tags: [], categories: [] };

  const api = {
    ingredient(name = `ingredient-${nextId}`): Ingredient {
      const i = { id: nextId++, name, slug: name, group: null };
      data.ingredients.push(i);
      return i;
    },
    alias(ingredient: Ingredient, alias: string) {
      data.aliases.push({ ingredientId: ingredient.id, alias });
    },
    substitution(ingredient: Ingredient, substitute: Ingredient) {
      data.substitutions.push({ ingredientId: ingredient.id, substituteId: substitute.id });
    },
    tag(name: string, type: DietaryTag['type']): DietaryTag {
      const t = { id: nextId++, name, slug: name.toLowerCase(), type };
      data.tags.push(t);
      return t;
    },
    recipe(required: Ingredient[] = [], optional: Ingredient[] = [], attrs: Partial<Recipe> = {}): Recipe {
      const id = nextId++;
      const r: Recipe = {
        id,
        slug: `recipe-${id}`,
        name: `Recipe ${id}`,
        description: null,
        steps: [],
        imageUrl: null,
        localImage: null,
        categoryId: null,
        cuisine: null,
        servings: 4,
        calories: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
        prepMinutes: null,
        cookMinutes: null,
        source: 'seed',
        externalId: null,
        isPublished: true,
        createdAt: 0,
        tagIds: [],
        ...attrs,
        ingredients: [
          ...required.map((i) => row(i.id, false)),
          ...optional.map((i) => row(i.id, true)),
        ],
      };
      data.recipes.push(r);
      return r;
    },
    build: () => buildCatalogue(data),
  };
  return api;
}

function row(ingredientId: number, optional: boolean) {
  return { ingredientId, quantity: null, unit: null, optional, note: null, rawMeasure: null };
}

export function user(partial: Partial<UserContext> = {}): UserContext {
  return { dietTagIds: [], allergenTagIds: [], ratings: new Map(), favoriteIds: new Set(), ...partial };
}

/** The real bundled seed, loaded the same way src/db/seed.ts inserts it (ids by array position). */
export function seedCatalogue() {
  const f = factory();
  const byName = new Map<string, Ingredient>();
  for (const i of seed.ingredients) {
    const ing = f.ingredient(i.name);
    byName.set(i.name, ing);
    i.aliases.forEach((a) => f.alias(ing, a));
  }
  for (const [missing, sub] of seed.substitutions) f.substitution(byName.get(missing)!, byName.get(sub)!);
  const tagBySlug = new Map(seed.dietaryTags.map((t) => [t.slug, f.tag(t.name, t.type as DietaryTag['type'])]));
  for (const r of seed.recipes) {
    f.recipe(
      r.ingredients.filter((i) => !i.optional).map((i) => byName.get(i.name)!),
      r.ingredients.filter((i) => i.optional).map((i) => byName.get(i.name)!),
      { slug: r.slug, name: r.name, cuisine: r.cuisine, tagIds: r.tags.map((s) => tagBySlug.get(s)!.id) },
    );
  }
  return { catalogue: f.build(), byName, tagBySlug };
}

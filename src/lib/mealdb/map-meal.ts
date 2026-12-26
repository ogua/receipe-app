import type { Catalogue } from '@/lib/catalogue';
import { lookupExact } from '@/lib/ingredient-resolver';
import { parseMeasure } from '@/lib/measure';
import { MODIFIER_WORDS } from '@/lib/nl-parse';
import { normalizeTerm } from '@/lib/text';
import type { MappedMeal, MealDbMeal } from '@/lib/mealdb/types';

/** Not worth tracking as ingredients — every kitchen has them. */
const IGNORED_INGREDIENTS = new Set(['water', 'boiling water', 'cold water', 'warm water', 'hot water', 'ice', 'ice cubes']);

export function splitSteps(instructions: string | null): string[] {
  if (!instructions) return [];

  let steps = instructions
    .split(/\r?\n+/)
    .map((line) =>
      line
        .replace(/^\s*(step\s*\d+[:.)]?|\d+[.)]|[•*▢-])\s*/i, '')
        .trim(),
    )
    .filter((line) => line.length > 0 && !/^step\s*\d*$/i.test(line));

  // One long paragraph: break into sentences, two per step.
  if (steps.length === 1 && steps[0].length > 400) {
    const sentences = steps[0].split(/(?<=[.!?])\s+(?=[A-Z])/);
    steps = [];
    for (let i = 0; i < sentences.length; i += 2) steps.push(sentences.slice(i, i + 2).join(' '));
  }

  return steps;
}

export function mapMeal(meal: MealDbMeal): MappedMeal {
  const ingredients: MappedMeal['ingredients'] = [];
  const seen = new Set<string>();

  for (let i = 1; i <= 20; i++) {
    const name = normalizeTerm(meal[`strIngredient${i}`] ?? '');
    if (!name || IGNORED_INGREDIENTS.has(name) || seen.has(name)) continue;
    seen.add(name);

    const rawMeasure = (meal[`strMeasure${i}`] ?? '').trim() || null;
    ingredients.push({ name, rawMeasure, ...parseMeasure(rawMeasure) });
  }

  const category = meal.strCategory?.trim() || null;
  const cuisine = meal.strArea?.trim() && meal.strArea !== 'Unknown' ? meal.strArea.trim() : null;
  const description = [cuisine, category?.toLowerCase()].filter(Boolean).join(' ') || 'A';

  return {
    externalId: meal.idMeal,
    name: meal.strMeal.trim(),
    description: `${capitalize(description)} dish.`,
    steps: splitSteps(meal.strInstructions),
    imageUrl: meal.strMealThumb || null,
    category,
    cuisine,
    ingredients,
  };
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Map a TheMealDB ingredient name onto an existing canonical ingredient when
 * it's the same thing: exact name/alias, or a known name once descriptive
 * words are dropped ("plum tomatoes" → tomato, "chicken breasts" → chicken,
 * "minced garlic" → garlic, "brown rice" → rice). Returns undefined when a new
 * canonical ingredient should be created instead — i.e. a non-descriptive word
 * is left over ("chicken stock", "stir-fry vegetables").
 */
export function matchExistingIngredient(catalogue: Catalogue, name: string): number | undefined {
  const exact = lookupExact(catalogue, name);
  if (exact !== undefined) return exact;

  const words = name.split(' ');
  const core = words.filter((w) => !MODIFIER_WORDS.has(w));
  if (core.length === 0 || core.length === words.length) return undefined;
  return lookupExact(catalogue, core.join(' '));
}

import type { MealDbMeal, MealDbMealStub } from '@/lib/mealdb/types';

/**
 * TheMealDB's public test key ("1") is for development and education. For a
 * store release set EXPO_PUBLIC_MEALDB_BASE_URL to the app's proxy
 * (src/app/api/mealdb/[endpoint]+api.ts), which holds the paid supporter key.
 */
const BASE_URL = process.env.EXPO_PUBLIC_MEALDB_BASE_URL || 'https://www.themealdb.com/api/json/v1/1';

export class MealDbError extends Error {}

async function get<T>(endpoint: string, params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/${endpoint}${qs ? `?${qs}` : ''}`, { signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new MealDbError('Could not reach TheMealDB. Check your internet connection.');
  }
  if (!res.ok) throw new MealDbError(`TheMealDB returned an error (${res.status}).`);
  return (await res.json()) as T;
}

type MealsResponse<T> = { meals: T[] | null | 'Invalid ID' };

function meals<T>(r: MealsResponse<T>): T[] {
  return Array.isArray(r.meals) ? r.meals : [];
}

export const mealDb = {
  searchByName: async (name: string, signal?: AbortSignal) =>
    meals(await get<MealsResponse<MealDbMeal>>('search.php', { s: name }, signal)),

  byCategory: async (category: string, signal?: AbortSignal) =>
    meals(await get<MealsResponse<MealDbMealStub>>('filter.php', { c: category }, signal)),

  byArea: async (area: string, signal?: AbortSignal) =>
    meals(await get<MealsResponse<MealDbMealStub>>('filter.php', { a: area }, signal)),

  byIngredient: async (ingredient: string, signal?: AbortSignal) =>
    meals(await get<MealsResponse<MealDbMealStub>>('filter.php', { i: ingredient.replace(/\s+/g, '_') }, signal)),

  lookup: async (id: string, signal?: AbortSignal) =>
    meals(await get<MealsResponse<MealDbMeal>>('lookup.php', { i: id }, signal))[0] ?? null,

  random: async (signal?: AbortSignal) => meals(await get<MealsResponse<MealDbMeal>>('random.php', {}, signal))[0] ?? null,

  categories: async (signal?: AbortSignal) =>
    meals(await get<MealsResponse<{ strCategory: string }>>('list.php', { c: 'list' }, signal)).map((c) => c.strCategory),

  areas: async (signal?: AbortSignal) =>
    meals(await get<MealsResponse<{ strArea: string }>>('list.php', { a: 'list' }, signal))
      .map((a) => a.strArea)
      .filter((a) => a !== 'Unknown'),
};

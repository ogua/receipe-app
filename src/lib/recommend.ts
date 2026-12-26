import type { Catalogue } from '@/lib/catalogue';
import { round } from '@/lib/text';
import type { Recipe, UserContext } from '@/lib/types';

/**
 * Scoring constants — cited in the thesis methodology chapter. Keep identical
 * to App\Services\RecipeRecommendationService.
 */
export const MATCH_WEIGHT = 0.7;
export const COVERAGE_WEIGHT = 0.2;
export const BOOST_WEIGHT = 0.1;
export const SUBSTITUTE_CREDIT = 0.5;
export const NOISE_FLOOR = 0.3;
export const FULL_MATCH_THRESHOLD = 0.8;

export type RecommendationResult = {
  recipe: Recipe;
  score: number;
  matchPercent: number;
  /** User ingredients directly matching required rows. */
  matchedIngredientIds: number[];
  /** Required ingredients the user lacks with no substitute. */
  missingIngredientIds: number[];
  /** Missing ingredient id → substitute ingredient id the user holds. */
  substitutionsUsed: Map<number, number>;
  /** Count of required (non-optional) ingredients, for "You have X of Y". */
  requiredCount: number;
  isFullMatch: boolean;
};

/**
 * Without a server there are no community ratings; the user's own rating of
 * a recipe stands in for ratings_avg in the boost and the tie-break.
 */
function ratingOf(recipe: Recipe, user?: UserContext): number {
  return user?.ratings.get(recipe.id) ?? 0;
}

/**
 * Rank published recipes against the user's available ingredients.
 *
 * Diet tags act as hard filters (a recipe must carry every diet tag the user
 * requires), allergen tags as hard exclusions. A missing required ingredient
 * covered by a substitute the user holds earns partial credit.
 */
export function recommend(
  catalogue: Catalogue,
  ingredientIds: readonly number[],
  user?: UserContext,
  limit = 20,
): RecommendationResult[] {
  const ids = [...new Set(ingredientIds)];
  if (ids.length === 0) return [];

  const userIdSet = new Set(ids);

  // Missing ingredients the user can cover with a substitute they hold (first wins).
  const coverableBy = new Map<number, number>();
  for (const s of catalogue.substitutions) {
    if (userIdSet.has(s.substituteId) && !coverableBy.has(s.ingredientId)) {
      coverableBy.set(s.ingredientId, s.substituteId);
    }
  }

  const expandedIds = new Set([...ids, ...coverableBy.keys()]);
  const candidateIds = new Set<number>();
  for (const id of expandedIds) {
    for (const recipeId of catalogue.recipeIdsByIngredient.get(id) ?? []) candidateIds.add(recipeId);
  }

  const dietTagIds = user?.dietTagIds ?? [];
  const allergenTagIds = new Set(user?.allergenTagIds ?? []);
  const likedCuisines = likedCuisinesOf(catalogue, user);

  const results: RecommendationResult[] = [];
  for (const recipe of catalogue.recipeList) {
    if (!candidateIds.has(recipe.id) || !recipe.isPublished) continue;
    if (!dietTagIds.every((t) => recipe.tagIds.includes(t))) continue;
    if (recipe.tagIds.some((t) => allergenTagIds.has(t))) continue;

    const result = scoreRecipe(recipe, userIdSet, ids, coverableBy, likedCuisines, user);
    if (result) results.push(result);
  }

  return results
    .sort((a, b) => b.score - a.score || ratingOf(b.recipe, user) - ratingOf(a.recipe, user))
    .slice(0, limit);
}

function scoreRecipe(
  recipe: Recipe,
  userIdSet: Set<number>,
  ingredientIds: number[],
  coverableBy: Map<number, number>,
  likedCuisines: Set<string>,
  user?: UserContext,
): RecommendationResult | null {
  const required = recipe.ingredients.filter((r) => !r.optional);
  const requiredCount = Math.max(1, required.length);

  const direct = required.filter((r) => userIdSet.has(r.ingredientId));
  const missing = required.filter((r) => !userIdSet.has(r.ingredientId));

  const substitutionsUsed = new Map<number, number>();
  for (const row of missing) {
    const sub = coverableBy.get(row.ingredientId);
    if (sub !== undefined) substitutionsUsed.set(row.ingredientId, sub);
  }

  const matchRatio = (direct.length + SUBSTITUTE_CREDIT * substitutionsUsed.size) / requiredCount;
  if (matchRatio < NOISE_FLOOR) return null;

  const allIds = new Set(recipe.ingredients.map((r) => r.ingredientId));
  const coverage = ingredientIds.filter((id) => allIds.has(id)).length / ingredientIds.length;

  const boost =
    0.5 * (ratingOf(recipe, user) / 5) + 0.5 * (recipe.cuisine && likedCuisines.has(recipe.cuisine) ? 1 : 0);

  const score = MATCH_WEIGHT * matchRatio + COVERAGE_WEIGHT * coverage + BOOST_WEIGHT * boost;

  return {
    recipe,
    score: round(score, 4),
    matchPercent: Math.round(matchRatio * 100),
    matchedIngredientIds: direct.map((r) => r.ingredientId),
    missingIngredientIds: missing.filter((r) => !substitutionsUsed.has(r.ingredientId)).map((r) => r.ingredientId),
    substitutionsUsed,
    requiredCount: required.length,
    isFullMatch: matchRatio >= FULL_MATCH_THRESHOLD,
  };
}

/**
 * Fraction of the user's input ingredients that found a use (as a direct match
 * or as a substitute) in at least one recommendation — the thesis "≥80% of
 * leftover ingredients matched" evaluation metric.
 */
export function leftoverCoverage(results: readonly RecommendationResult[], ingredientIds: readonly number[]): number {
  const ids = [...new Set(ingredientIds)];
  if (ids.length === 0) return 0;

  const used = new Set<number>();
  for (const r of results) {
    r.matchedIngredientIds.forEach((id) => used.add(id));
    r.substitutionsUsed.forEach((sub) => used.add(sub));
  }

  return round(ids.filter((id) => used.has(id)).length / ids.length, 4);
}

/** Cuisines the user has rated highly (≥4) or favorited — a small personalisation boost. */
function likedCuisinesOf(catalogue: Catalogue, user?: UserContext): Set<string> {
  const liked = new Set<string>();
  if (!user) return liked;

  user.ratings.forEach((stars, recipeId) => {
    const cuisine = stars >= 4 ? catalogue.recipes.get(recipeId)?.cuisine : null;
    if (cuisine) liked.add(cuisine);
  });
  user.favoriteIds.forEach((recipeId) => {
    const cuisine = catalogue.recipes.get(recipeId)?.cuisine;
    if (cuisine) liked.add(cuisine);
  });

  return liked;
}

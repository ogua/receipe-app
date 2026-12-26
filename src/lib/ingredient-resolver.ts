import type { Catalogue } from '@/lib/catalogue';
import { editDistance, normalizeTerm, singularize } from '@/lib/text';

export type ResolveResult = { ids: number[]; unresolved: string[] };

/** Exact lookup of an already-normalised phrase: name, alias, then their singular forms. */
export function lookupExact(catalogue: Catalogue, phrase: string): number | undefined {
  for (const variant of new Set([phrase, singularize(phrase)])) {
    const id = catalogue.ingredientIdByName.get(variant) ?? catalogue.ingredientIdByAlias.get(variant);
    if (id !== undefined) return id;
  }
  return undefined;
}

/** `name LIKE 'term%'` fallback, first by id like the Laravel query. */
export function lookupPrefix(catalogue: Catalogue, term: string): number | undefined {
  return catalogue.ingredientList.find((i) => i.name.startsWith(term))?.id;
}

/**
 * Closest canonical name or alias within an edit-distance budget that scales
 * with word length (typos like "tomatoe", "plantian", "okro").
 */
export function lookupFuzzy(catalogue: Catalogue, term: string): number | undefined {
  if (term.length < 4) return undefined;
  const max = term.length >= 7 ? 2 : 1;
  let best: { id: number; d: number } | undefined;

  const consider = (candidate: string, id: number) => {
    const d = editDistance(term, candidate, max);
    if (d <= max && (!best || d < best.d)) best = { id, d };
  };

  for (const i of catalogue.ingredientList) consider(i.name, i.id);
  for (const [alias, id] of catalogue.ingredientIdByAlias) consider(alias, id);
  return best?.id;
}

/**
 * Port of App\Services\IngredientResolver: resolve free-text terms using
 * canonical names, aliases, singularisation and a prefix fallback. Unresolved
 * terms are returned so the UI can show them instead of silently dropping input.
 */
export function resolveIngredients(
  catalogue: Catalogue,
  terms: readonly string[],
  options: { fuzzy?: boolean } = {},
): ResolveResult {
  const normalized = [...new Set(terms.map(normalizeTerm).filter((t) => t !== ''))];
  const ids: number[] = [];
  const unresolved: string[] = [];

  for (const term of normalized) {
    const id =
      lookupExact(catalogue, term) ??
      lookupPrefix(catalogue, term) ??
      (options.fuzzy ? lookupFuzzy(catalogue, term) : undefined);

    if (id !== undefined) ids.push(id);
    else unresolved.push(term);
  }

  return { ids: [...new Set(ids)], unresolved };
}

import { leftoverCoverage, recommend } from '@/lib/recommend';
import { factory, seedCatalogue, user } from './helpers';

// Ported 1:1 from tests/Feature/RecipeRecommendationServiceTest.php
describe('recommend', () => {
  it('ranks a full ingredient match above a partial match', () => {
    const f = factory();
    const [rice, tomato, onion, garlic] = [f.ingredient(), f.ingredient(), f.ingredient(), f.ingredient()];
    const full = f.recipe([rice, tomato]);
    const partial = f.recipe([rice, tomato, onion, garlic]);

    const results = recommend(f.build(), [rice.id, tomato.id]);

    expect(results).toHaveLength(2);
    expect(results[0].recipe.id).toBe(full.id);
    expect(results[0].matchPercent).toBe(100);
    expect(results[0].isFullMatch).toBe(true);
    expect(results[1].recipe.id).toBe(partial.id);
    expect(results[1].matchPercent).toBe(50);
    expect(results[1].isFullMatch).toBe(false);
  });

  it('excludes optional ingredients from the match ratio', () => {
    const f = factory();
    const [rice, bayLeaf] = [f.ingredient(), f.ingredient()];
    f.recipe([rice], [bayLeaf]);

    const results = recommend(f.build(), [rice.id]);

    expect(results).toHaveLength(1);
    expect(results[0].matchPercent).toBe(100);
    expect(results[0].isFullMatch).toBe(true);
  });

  it('grants half credit when a missing ingredient has a substitute the user holds', () => {
    const f = factory();
    const [rice, groundnutPaste, peanutButter] = [f.ingredient(), f.ingredient(), f.ingredient()];
    f.substitution(groundnutPaste, peanutButter);
    f.recipe([rice, groundnutPaste]);

    const results = recommend(f.build(), [rice.id, peanutButter.id]);

    expect(results).toHaveLength(1);
    expect(results[0].matchPercent).toBe(75);
    expect([...results[0].substitutionsUsed]).toEqual([[groundnutPaste.id, peanutButter.id]]);
    expect(results[0].missingIngredientIds).toEqual([]);
  });

  it('only shows recipes carrying every diet tag the user requires', () => {
    const f = factory();
    const vegetarian = f.tag('Vegetarian', 'diet');
    const [rice, tomato] = [f.ingredient(), f.ingredient()];
    const tagged = f.recipe([rice, tomato], [], { tagIds: [vegetarian.id] });
    f.recipe([rice, tomato]);

    const results = recommend(f.build(), [rice.id, tomato.id], user({ dietTagIds: [vegetarian.id] }));

    expect(results.map((r) => r.recipe.id)).toEqual([tagged.id]);
  });

  it('never shows recipes carrying an allergen tag the user has', () => {
    const f = factory();
    const peanuts = f.tag('Contains Peanuts', 'allergen');
    const [rice, groundnutPaste] = [f.ingredient(), f.ingredient()];
    f.recipe([rice, groundnutPaste], [], { tagIds: [peanuts.id] });
    const safe = f.recipe([rice, groundnutPaste]);

    const results = recommend(f.build(), [rice.id, groundnutPaste.id], user({ allergenTagIds: [peanuts.id] }));

    expect(results.map((r) => r.recipe.id)).toEqual([safe.id]);
  });

  it('ranks recipes that use up more of the leftovers higher on equal match ratio', () => {
    const f = factory();
    const [rice, tomato, onion, garlic] = [f.ingredient(), f.ingredient(), f.ingredient(), f.ingredient()];
    const usesTwo = f.recipe([rice, tomato]);
    const usesFour = f.recipe([rice, tomato], [onion, garlic]);

    const results = recommend(f.build(), [rice.id, tomato.id, onion.id, garlic.id]);

    expect(results.map((r) => r.recipe.id)).toEqual([usesFour.id, usesTwo.id]);
  });

  it('computes leftover coverage across the result set', () => {
    const f = factory();
    const [rice, tomato, okra] = [f.ingredient(), f.ingredient(), f.ingredient()];
    f.recipe([rice, tomato]);
    const ids = [rice.id, tomato.id, okra.id];

    expect(leftoverCoverage(recommend(f.build(), ids), ids)).toBeCloseTo(2 / 3, 3);
  });

  it('counts substituted user ingredients toward leftover coverage', () => {
    const f = factory();
    const [rice, groundnutPaste, peanutButter] = [f.ingredient(), f.ingredient(), f.ingredient()];
    f.substitution(groundnutPaste, peanutButter);
    f.recipe([rice, groundnutPaste]);
    const ids = [rice.id, peanutButter.id];

    expect(leftoverCoverage(recommend(f.build(), ids), ids)).toBeCloseTo(1, 3);
  });

  it('discards matches below the noise floor', () => {
    const f = factory();
    const ingredients = [f.ingredient(), f.ingredient(), f.ingredient(), f.ingredient()];
    f.recipe(ingredients);

    expect(recommend(f.build(), [ingredients[0].id])).toEqual([]);
  });

  it('excludes unpublished recipes', () => {
    const f = factory();
    const rice = f.ingredient();
    f.recipe([rice], [], { isPublished: false });

    expect(recommend(f.build(), [rice.id])).toEqual([]);
  });

  it('returns nothing for empty input', () => {
    expect(recommend(factory().build(), [])).toEqual([]);
  });

  it('boosts recipes from cuisines the user has rated highly', () => {
    const f = factory();
    const [rice, tomato] = [f.ingredient(), f.ingredient()];
    const ghanaian = f.recipe([rice, tomato], [], { cuisine: 'Ghanaian' });
    const italian = f.recipe([rice, tomato], [], { cuisine: 'Italian' });
    const previouslyLiked = f.recipe([], [], { cuisine: 'Ghanaian' });

    const results = recommend(f.build(), [rice.id, tomato.id], user({ ratings: new Map([[previouslyLiked.id, 5]]) }));

    expect(results[0].recipe.id).toBe(ghanaian.id);
    expect(results[results.length - 1].recipe.id).toBe(italian.id);
  });

  it('boosts cuisines of favorited recipes', () => {
    const f = factory();
    const [rice, tomato] = [f.ingredient(), f.ingredient()];
    f.recipe([rice, tomato], [], { cuisine: 'Ghanaian' }); // created first, so it would win a tie
    const italian = f.recipe([rice, tomato], [], { cuisine: 'Italian' });
    const fav = f.recipe([], [], { cuisine: 'Italian' });

    const results = recommend(f.build(), [rice.id, tomato.id], user({ favoriteIds: new Set([fav.id]) }));

    expect(results[0].recipe.id).toBe(italian.id);
  });
});

describe('recommend against the bundled Ghanaian seed', () => {
  it('ranks Jollof Rice first for rice, tomato, onion and chicken', () => {
    const { catalogue, byName } = seedCatalogue();
    const ids = ['rice', 'tomato', 'onion', 'chicken', 'vegetable oil', 'tomato paste'].map((n) => byName.get(n)!.id);

    const results = recommend(catalogue, ids);

    expect(results[0].recipe.slug).toBe('jollof-rice');
  });

  it('hides meat dishes for a vegetarian profile', () => {
    const { catalogue, byName, tagBySlug } = seedCatalogue();
    const ids = ['black-eyed beans', 'palm oil', 'onion', 'tomato', 'chicken', 'groundnut paste'].map((n) => byName.get(n)!.id);

    const results = recommend(catalogue, ids, user({ dietTagIds: [tagBySlug.get('vegetarian')!.id] }));

    expect(results.length).toBeGreaterThan(0);
    expect(results.map((r) => r.recipe.slug)).not.toContain('groundnut-soup');
  });
});

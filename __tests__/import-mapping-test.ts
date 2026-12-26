import fixture from './fixtures/mealdb-lookup-52772.json';
import { classifyIngredient, deriveTagSlugs } from '@/lib/derive-tags';
import { formatMeasure, parseMeasure } from '@/lib/measure';
import { mapMeal, matchExistingIngredient, splitSteps } from '@/lib/mealdb/map-meal';
import type { MealDbMeal } from '@/lib/mealdb/types';
import { seedCatalogue } from './helpers';

describe('parseMeasure', () => {
  it.each([
    ['3/4 cup', 0.75, 'cups'],
    ['1 1/2 tsp', 1.5, 'tsp'],
    ['200g', 200, 'g'],
    ['4 Tablespoons', 4, 'tbsp'],
    ['2', 2, null],
    ['½ cup', 0.5, 'cups'],
    ['Pinch', null, 'pinch'],
    ['to taste', null, null],
  ])('%s → %p %p', (raw, quantity, unit) => {
    expect(parseMeasure(raw)).toEqual({ quantity, unit });
  });

  it('formats quantities like the web view and falls back to raw text', () => {
    expect(formatMeasure({ quantity: 1.5, unit: 'tbsp', rawMeasure: null })).toBe('1½ tbsp');
    expect(formatMeasure({ quantity: 2, unit: 'cups', rawMeasure: null })).toBe('2 cups');
    expect(formatMeasure({ quantity: null, unit: null, rawMeasure: 'To serve' })).toBe('To serve');
  });
});

describe('deriveTagSlugs', () => {
  it('does not mistake garden egg or eggplant for eggs, or coconut milk for dairy', () => {
    expect(classifyIngredient('garden egg').egg).toBe(false);
    expect(classifyIngredient('eggplant').egg).toBe(false);
    expect(classifyIngredient('coconut milk').dairy).toBe(false);
    expect(classifyIngredient('peanut butter')).toMatchObject({ dairy: false, peanut: true });
  });

  it('applies diet tags on required ingredients and allergens on all', () => {
    const tags = deriveTagSlugs([
      { name: 'rice', optional: false },
      { name: 'tomato', optional: false },
      { name: 'chicken', optional: true },
      { name: 'egg', optional: true },
    ]);
    expect(tags).toEqual(['vegetarian', 'vegan', 'contains-eggs']);
  });

  it('flags meat, shellfish and dairy dishes', () => {
    expect(deriveTagSlugs([{ name: 'prawns', optional: false }, { name: 'butter', optional: false }])).toEqual([
      'contains-shellfish',
      'contains-dairy',
    ]);
  });
});

describe('TheMealDB mapping', () => {
  const meal = fixture.meals[0] as unknown as MealDbMeal;

  it('maps a meal into recipe fields', () => {
    const m = mapMeal(meal);
    expect(m).toMatchObject({ externalId: '52772', name: 'Teriyaki Chicken Casserole', cuisine: 'Japanese', category: 'Chicken' });
    expect(m.imageUrl).toMatch(/^https:\/\//);
    expect(m.ingredients.map((i) => i.name)).not.toContain('water');
    expect(m.ingredients.find((i) => i.name === 'soy sauce')).toMatchObject({ quantity: 0.75, unit: 'cups', rawMeasure: '3/4 cup' });
    expect(m.steps.length).toBeGreaterThan(3);
    expect(m.steps.every((s) => !s.startsWith('*'))).toBe(true);
  });

  it('maps descriptive names onto existing ingredients but keeps distinct ones new', () => {
    const { catalogue, byName } = seedCatalogue();
    expect(matchExistingIngredient(catalogue, 'chicken breasts')).toBe(byName.get('chicken')!.id);
    expect(matchExistingIngredient(catalogue, 'minced garlic')).toBe(byName.get('garlic')!.id);
    expect(matchExistingIngredient(catalogue, 'plum tomatoes')).toBe(byName.get('tomato')!.id);
    expect(matchExistingIngredient(catalogue, 'soy sauce')).toBe(byName.get('soy sauce')!.id);
    expect(matchExistingIngredient(catalogue, 'stir-fry vegetables')).toBeUndefined();
    expect(matchExistingIngredient(catalogue, 'chicken stock')).toBeUndefined();
  });

  it('splits STEP-numbered instructions', () => {
    expect(splitSteps('STEP 1\r\nBoil water.\r\n\r\nSTEP 2\r\nAdd rice.')).toEqual(['Boil water.', 'Add rice.']);
  });
});

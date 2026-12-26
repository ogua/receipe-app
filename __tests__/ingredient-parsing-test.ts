import { resolveIngredients } from '@/lib/ingredient-resolver';
import { parseIngredientText } from '@/lib/nl-parse';
import { factory, seedCatalogue } from './helpers';

// Ported 1:1 from tests/Feature/IngredientResolverTest.php
describe('resolveIngredients', () => {
  it('resolves canonical ingredient names', () => {
    const f = factory();
    const tomato = f.ingredient('tomato');
    expect(resolveIngredients(f.build(), ['tomato'])).toEqual({ ids: [tomato.id], unresolved: [] });
  });

  it('resolves aliases to their canonical ingredient', () => {
    const f = factory();
    const kontomire = f.ingredient('kontomire');
    f.alias(kontomire, 'cocoyam leaves');
    expect(resolveIngredients(f.build(), ['cocoyam leaves']).ids).toEqual([kontomire.id]);
  });

  it('is case and whitespace insensitive', () => {
    const f = factory();
    const gardenEgg = f.ingredient('garden egg');
    expect(resolveIngredients(f.build(), ['  Garden   EGG  ']).ids).toEqual([gardenEgg.id]);
  });

  it('resolves plural forms via singularisation', () => {
    const f = factory();
    const tomato = f.ingredient('tomato');
    expect(resolveIngredients(f.build(), ['Tomatoes']).ids).toEqual([tomato.id]);
  });

  it('falls back to prefix matching', () => {
    const f = factory();
    const plantain = f.ingredient('plantain');
    expect(resolveIngredients(f.build(), ['planta']).ids).toEqual([plantain.id]);
  });

  it('reports unresolved terms instead of dropping them', () => {
    const f = factory();
    f.ingredient('tomato');
    const result = resolveIngredients(f.build(), ['tomato', 'maggie cube xyz']);
    expect(result.ids).toHaveLength(1);
    expect(result.unresolved).toEqual(['maggie cube xyz']);
  });

  it('deduplicates terms resolving to the same ingredient', () => {
    const f = factory();
    const tomato = f.ingredient('tomato');
    f.alias(tomato, 'roma tomato');
    expect(resolveIngredients(f.build(), ['tomato', 'roma tomato']).ids).toEqual([tomato.id]);
  });

  it('handles empty and blank input', () => {
    expect(resolveIngredients(factory().build(), ['', '   '])).toEqual({ ids: [], unresolved: [] });
  });
});

describe('parseIngredientText (natural language, seed vocabulary)', () => {
  const { catalogue, byName } = seedCatalogue();
  const names = (ids: number[]) => ids.map((id) => catalogue.ingredients.get(id)!.name).sort();

  it('extracts ingredients from a conversational sentence', () => {
    const r = parseIngredientText(catalogue, 'I have 2 cups of leftover rice, some tomatoes and half an onion');
    expect(names(r.ids)).toEqual(['onion', 'rice', 'tomato']);
    expect(r.unresolved).toEqual([]);
  });

  it('handles lists without separators and keeps multi-word names', () => {
    const r = parseIngredientText(catalogue, 'smoked fish palm oil garden eggs');
    expect(names(r.ids)).toEqual(['garden egg', 'palm oil', 'smoked fish']);
  });

  it('skips cooking descriptors and quantities', () => {
    const r = parseIngredientText(catalogue, '3 ripe plantains, chopped onions; 500g boneless chicken');
    expect(names(r.ids)).toEqual(['chicken', 'onion', 'plantain']);
  });

  it('corrects small typos and local spellings', () => {
    const r = parseIngredientText(catalogue, 'tomatoe, plantian, okro, garri');
    expect(names(r.ids)).toEqual(['gari', 'okra', 'plantain', 'tomato']);
  });

  it('reports unknown words as unresolved', () => {
    const r = parseIngredientText(catalogue, 'rice and unicorn steak');
    expect(r.ids).toEqual([byName.get('rice')!.id]);
    expect(r.unresolved).toEqual(['unicorn steak']);
  });

  it('returns nothing for empty text', () => {
    expect(parseIngredientText(catalogue, '   ')).toEqual({ ids: [], unresolved: [] });
  });
});

import { router, useLocalSearchParams } from 'expo-router';

import { RecipeForm } from '@/components/recipe-form';
import { EmptyState, Screen } from '@/components/ui';
import { saveUserRecipe } from '@/services/library';
import { useCatalogue } from '@/stores/catalogue-store';

export default function EditRecipeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const catalogue = useCatalogue();
  const recipe = catalogue.recipes.get(catalogue.recipeIdBySlug.get(slug) ?? -1);

  if (!recipe || recipe.source !== 'user') {
    return (
      <Screen>
        <EmptyState icon="info" title="Can’t edit this recipe" hint="Only recipes you added yourself can be edited." />
      </Screen>
    );
  }

  return (
    <RecipeForm
      initial={recipe}
      onSave={async (draft) => {
        // Keep the slug stable so the detail screen underneath still resolves after a rename.
        await saveUserRecipe({ ...draft, slug: recipe.slug }, recipe.id);
        router.back();
      }}
    />
  );
}

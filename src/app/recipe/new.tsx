import { router } from 'expo-router';

import { RecipeForm } from '@/components/recipe-form';
import { saveUserRecipe } from '@/services/library';

export default function NewRecipeScreen() {
  return (
    <RecipeForm
      onSave={async (draft) => {
        const slug = await saveUserRecipe(draft);
        router.replace({ pathname: '/recipe/[slug]', params: { slug } });
      }}
    />
  );
}

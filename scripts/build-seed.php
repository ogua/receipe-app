<?php

/**
 * One-off exporter: turns the Laravel LeftoverChef seeders into assets/data/seed.json.
 *
 * Usage: php scripts/build-seed.php [path-to-laravel-project]
 *
 * Ingredient and recipe data are read straight from the seeders' private methods
 * via reflection so nothing is retyped. Tags, categories and substitution pairs live
 * inside the seeders' run() bodies and are copied verbatim below.
 */

use Database\Seeders\GhanaianRecipeSeeder;
use Database\Seeders\IngredientSeeder;
use Illuminate\Support\Str;

$laravel = $argv[1] ?? 'C:/xampp/htdocs/receipeApp';
require $laravel.'/vendor/autoload.php';

const SEED_VERSION = 2;

/**
 * Everyday words people type that the Laravel aliases didn't cover
 * (added for the mobile app's natural-language input).
 */
const EXTRA_ALIASES = [
    'vegetable oil' => ['oil', 'frying oil'],
    'stock cube' => ['stock', 'seasoning', 'knorr', 'maggi', 'bouillon'],
    'chilli pepper' => ['chillies', 'chili', 'peppers', 'pepe'],
    'egg' => ['egg yolk'],
    'chicken' => ['chicken wings', 'chicken legs', 'drumsticks'],
    'tomato paste' => ['tin tomato', 'tomato puree paste'],
    'rice' => ['jasmine rice', 'brown rice', 'cooked rice'],
];

function callPrivate(string $class, string $method): array
{
    $ref = new ReflectionMethod($class, $method);

    return $ref->invoke(new $class);
}

$dietaryTags = array_map(fn (array $t) => [...$t, 'slug' => Str::slug($t['name'])], [
    ['name' => 'Vegetarian', 'type' => 'diet'],
    ['name' => 'Vegan', 'type' => 'diet'],
    ['name' => 'Halal', 'type' => 'diet'],
    ['name' => 'Gluten-Free', 'type' => 'diet'],
    ['name' => 'Contains Peanuts', 'type' => 'allergen'],
    ['name' => 'Contains Shellfish', 'type' => 'allergen'],
    ['name' => 'Contains Dairy', 'type' => 'allergen'],
    ['name' => 'Contains Eggs', 'type' => 'allergen'],
]);

$categories = array_map(fn (string $name) => ['name' => $name, 'slug' => Str::slug($name)], [
    'Soup', 'Stew', 'Rice Dish', 'Swallow & Staple', 'Breakfast', 'Snack', 'Dessert', 'Salad',
]);

$ingredients = [];
foreach (callPrivate(IngredientSeeder::class, 'ingredients') as $name => [$group, $aliases]) {
    $ingredients[] = [
        'name' => $name,
        'group' => $group,
        'aliases' => array_values(array_unique(array_map('mb_strtolower', [...$aliases, ...(EXTRA_ALIASES[$name] ?? [])]))),
    ];
}

$substitutions = [
    ['groundnut paste', 'peanut butter'],
    ['peanut butter', 'groundnut paste'],
    ['kontomire', 'spinach'],
    ['spinach', 'kontomire'],
    ['goat meat', 'beef'],
    ['beef', 'goat meat'],
    ['beef', 'chicken'],
    ['chicken', 'beef'],
    ['koobi', 'smoked fish'],
    ['vegetable oil', 'sunflower oil'],
    ['sunflower oil', 'vegetable oil'],
    ['garden egg', 'eggplant'],
    ['eggplant', 'garden egg'],
    ['corn dough', 'corn flour'],
    ['corn flour', 'corn dough'],
    ['chilli pepper', 'scotch bonnet'],
    ['scotch bonnet', 'chilli pepper'],
    ['evaporated milk', 'milk'],
    ['milk', 'evaporated milk'],
];

$tagSlugByName = array_column($dietaryTags, 'slug', 'name');
$categorySlugByName = array_column($categories, 'slug', 'name');

$recipes = [];
foreach (callPrivate(GhanaianRecipeSeeder::class, 'recipes') as $r) {
    $steps = array_values(array_filter(array_map(
        fn (string $line) => trim(preg_replace('/^\s*\d+[.)]\s*/', '', $line)),
        explode("\n", $r['instructions']),
    )));

    $recipes[] = [
        'name' => $r['name'],
        'slug' => Str::slug($r['name']),
        'category' => $categorySlugByName[$r['category']],
        'description' => $r['description'],
        'steps' => $steps,
        'cuisine' => 'Ghanaian',
        'servings' => $r['servings'],
        'calories' => $r['calories'],
        'proteinG' => $r['protein_g'],
        'carbsG' => $r['carbs_g'],
        'fatG' => $r['fat_g'],
        'prepMinutes' => $r['prep_minutes'],
        'cookMinutes' => $r['cook_minutes'],
        'tags' => array_map(fn (string $t) => $tagSlugByName[$t], $r['tags']),
        'ingredients' => array_map(fn (array $i) => [
            'name' => $i[0],
            'quantity' => $i[1],
            'unit' => $i[2],
            'optional' => $i[3],
        ], $r['ingredients']),
    ];
}

$out = [
    'version' => SEED_VERSION,
    'dietaryTags' => $dietaryTags,
    'categories' => $categories,
    'ingredients' => $ingredients,
    'substitutions' => $substitutions,
    'recipes' => $recipes,
];

$target = __DIR__.'/../assets/data/seed.json';
@mkdir(dirname($target), 0777, true);
file_put_contents($target, json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)."\n");

printf("Wrote %d ingredients, %d recipes to %s\n", count($ingredients), count($recipes), realpath($target));

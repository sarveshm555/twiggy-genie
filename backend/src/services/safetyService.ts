import type { DietPreference } from '../models/User.js';
import type { DishDietType } from '../models/Dish.js';
import { AppError } from '../utils/errors.js';

/**
 * Normalized allergen synonym dictionary.
 * Checks BOTH explicit dish.allergens metadata AND dish.ingredients tokens
 * so hidden allergens (e.g. "groundnut chutney" for peanut allergy) are caught.
 */
const ALLERGEN_SYNONYMS: Record<string, string[]> = {
  peanuts: ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'peanut oil', 'peanut butter', 'moongphali'],
  tree_nuts: [
    'tree nut',
    'tree nuts',
    'cashew',
    'cashews',
    'kaju',
    'almond',
    'almonds',
    'badam',
    'walnut',
    'walnuts',
    'pistachio',
    'pistachios',
    'pista',
    'hazelnut',
    'pecan',
    'macadamia',
  ],
  dairy: [
    'dairy',
    'milk',
    'paneer',
    'ghee',
    'butter',
    'cream',
    'cheese',
    'curd',
    'yogurt',
    'yoghurt',
    'dahi',
    'malai',
    'khoya',
    'mawa',
    'buttermilk',
    'whey',
    'lactose',
  ],
  gluten: [
    'gluten',
    'wheat',
    'maida',
    'atta',
    'flour',
    'naan',
    'roti',
    'paratha',
    'bread',
    'noodle',
    'noodles',
    'pasta',
    'barley',
    'rye',
    'semolina',
    'rava',
    'sooji',
  ],
  soy: ['soy', 'soya', 'soybean', 'soya sauce', 'soy sauce', 'tofu', 'edamame', 'miso'],
  eggs: ['egg', 'eggs', 'anda', 'mayonnaise', 'mayo', 'meringue', 'omelette'],
  shellfish: ['shellfish', 'prawn', 'prawns', 'shrimp', 'crab', 'lobster', 'clam', 'mussel', 'oyster', 'squid', 'calamari'],
  fish: ['fish', 'salmon', 'tuna', 'pomfret', 'kingfish', 'anchovy', 'sardine', 'cod', 'tilapia', 'rohu', 'hilsa', 'fish sauce'],
  sesame: ['sesame', 'til', 'tahini', 'sesame oil', 'gingelly'],
  mustard: ['mustard', 'rai', 'sarson', 'kasundi', 'mustard oil'],
};

const JAIN_FORBIDDEN_INGREDIENTS = [
  'onion',
  'garlic',
  'potato',
  'aloo',
  'carrot',
  'gajar',
  'radish',
  'mooli',
  'beetroot',
  'turnip',
  'sweet potato',
  'ginger',
  'adrak',
  'shallot',
  'leek',
  'spring onion',
];

export function normalizeAllergenKey(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (ALLERGEN_SYNONYMS[cleaned]) return cleaned;
  for (const [canonical, synonyms] of Object.entries(ALLERGEN_SYNONYMS)) {
    if (synonyms.some((syn) => cleaned === syn.replace(/\s+/g, '_'))) {
      return canonical;
    }
  }
  return cleaned;
}

export function normalizeAllergenList(list: string[] | null | undefined): string[] {
  if (!Array.isArray(list)) return [];
  const unique = new Set<string>();
  for (const item of list) {
    if (item && String(item).trim()) {
      unique.add(normalizeAllergenKey(String(item)));
    }
  }
  return Array.from(unique);
}

export interface SafetyCheckInput {
  userDiet: DietPreference;
  userAllergens: string[];
  dish: {
    externalId: string;
    name: string;
    dietType: DishDietType;
    isJain: boolean | null;
    ingredients: string[];
    allergens: string[] | null;
    allergenInfoVerified: boolean;
    isAvailable: boolean;
  };
  restaurant?: {
    externalId: string;
    name: string;
    isOpen: boolean;
  };
}

export interface SafetyViolation {
  code:
    | 'RESTAURANT_CLOSED'
    | 'DISH_UNAVAILABLE'
    | 'DIETARY_VIOLATION'
    | 'ALLERGEN_VIOLATION'
    | 'ALLERGEN_INFO_MISSING';
  message: string;
  allergen?: string;
}

export interface SafetyEvaluation {
  safe: boolean;
  violations: SafetyViolation[];
  matchedAllergens: string[];
  allergenInfoVerified: boolean;
}

function textContainsToken(text: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

/**
 * Deterministic backend safety evaluation for a single dish against a user profile.
 * NEVER relies on LLM judgment.
 */
export function evaluateDishSafety(input: SafetyCheckInput): SafetyEvaluation {
  const violations: SafetyViolation[] = [];
  const matchedAllergens: string[] = [];
  const { userDiet, dish, restaurant } = input;
  const userAllergens = normalizeAllergenList(input.userAllergens);

  // 1. Closed restaurant check
  if (restaurant && !restaurant.isOpen) {
    violations.push({
      code: 'RESTAURANT_CLOSED',
      message: `${restaurant.name} is currently closed and cannot accept orders.`,
    });
  }

  // 2. Dish availability check
  if (!dish.isAvailable) {
    violations.push({
      code: 'DISH_UNAVAILABLE',
      message: `${dish.name} is currently unavailable.`,
    });
  }

  // 3. Dietary restriction matrix (Veg / Jain / Eggetarian / Non-Veg)
  const ingredientBlob = [dish.name, ...(dish.ingredients ?? [])].join(' ').toLowerCase();

  if (userDiet === 'veg') {
    if (dish.dietType !== 'veg') {
      violations.push({
        code: 'DIETARY_VIOLATION',
        message: `${dish.name} is ${dish.dietType === 'egg' ? 'eggetarian' : 'non-vegetarian'} and is blocked for your vegetarian profile.`,
      });
    }
  } else if (userDiet === 'jain') {
    if (dish.dietType !== 'veg') {
      violations.push({
        code: 'DIETARY_VIOLATION',
        message: `${dish.name} is not vegetarian and is blocked for your Jain profile.`,
      });
    } else if (dish.isJain === false) {
      violations.push({
        code: 'DIETARY_VIOLATION',
        message: `${dish.name} is not Jain-compatible.`,
      });
    } else if (dish.isJain === null) {
      // Missing Jain verification fails closed if any forbidden ingredient appears or status is unconfirmed
      const forbidden = JAIN_FORBIDDEN_INGREDIENTS.find((tok) => textContainsToken(ingredientBlob, tok));
      violations.push({
        code: 'DIETARY_VIOLATION',
        message: forbidden
          ? `${dish.name} contains ${forbidden}, which is not permitted for Jain diets.`
          : `${dish.name} does not have verified Jain compatibility and cannot be ordered safely.`,
      });
    } else {
      // Even when marked Jain, double-check explicit ingredient list
      const forbidden = JAIN_FORBIDDEN_INGREDIENTS.find((tok) => textContainsToken(ingredientBlob, tok));
      if (forbidden) {
        violations.push({
          code: 'DIETARY_VIOLATION',
          message: `${dish.name} lists ${forbidden} in ingredients, violating Jain dietary rules.`,
        });
      }
    }
  } else if (userDiet === 'eggetarian') {
    if (dish.dietType === 'non_veg') {
      violations.push({
        code: 'DIETARY_VIOLATION',
        message: `${dish.name} is non-vegetarian and is blocked for your eggetarian profile.`,
      });
    }
  }
  // non_veg may order veg, egg, or non_veg dishes (still subject to allergen checks below).

  // 4. Allergen checks — FAIL CLOSED on missing or unverified allergen metadata!
  const allergenVerified = dish.allergenInfoVerified === true && Array.isArray(dish.allergens);
  if (userAllergens.length > 0) {
    if (!allergenVerified) {
      violations.push({
        code: 'ALLERGEN_INFO_MISSING',
        message: `Allergen information for ${dish.name} is missing or unverified. Cannot guarantee safety for your allergen profile (${userAllergens.join(', ')}).`,
      });
    } else {
      const declaredAllergens = normalizeAllergenList(dish.allergens);
      for (const userAllergen of userAllergens) {
        const synonyms = ALLERGEN_SYNONYMS[userAllergen] ?? [userAllergen.replace(/_/g, ' ')];
        const declaredHit =
          declaredAllergens.includes(userAllergen) ||
          declaredAllergens.some((d) => synonyms.some((s) => textContainsToken(d.replace(/_/g, ' '), s)));
        const ingredientHit = synonyms.some((s) => textContainsToken(ingredientBlob, s));

        if (declaredHit || ingredientHit) {
          matchedAllergens.push(userAllergen);
          violations.push({
            code: 'ALLERGEN_VIOLATION',
            allergen: userAllergen,
            message: `${dish.name} contains or may contain ${userAllergen.replace(/_/g, ' ')} (${declaredHit ? 'declared allergen' : 'matched ingredient'}), which conflicts with your allergy profile.`,
          });
        }
      }
    }
  }

  return {
    safe: violations.length === 0,
    violations,
    matchedAllergens,
    allergenInfoVerified: allergenVerified,
  };
}

/**
 * Throws a structured AppError for the highest-priority safety violation.
 */
export function assertDishSafe(input: SafetyCheckInput): void {
  const result = evaluateDishSafety(input);
  if (result.safe) return;

  const first = result.violations[0];
  const statusMap: Record<SafetyViolation['code'], number> = {
    RESTAURANT_CLOSED: 409,
    DISH_UNAVAILABLE: 409,
    DIETARY_VIOLATION: 422,
    ALLERGEN_VIOLATION: 422,
    ALLERGEN_INFO_MISSING: 422,
  };

  throw new AppError(statusMap[first.code], first.code, first.message, {
    dishId: input.dish.externalId,
    dishName: input.dish.name,
    violations: result.violations,
    matchedAllergens: result.matchedAllergens,
    allergenInfoVerified: result.allergenInfoVerified,
  });
}

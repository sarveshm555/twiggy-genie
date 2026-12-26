import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { parse } from 'csv-parse/sync';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../db/connect.js';
import { Restaurant } from '../models/Restaurant.js';
import { Dish, type DishDietType } from '../models/Dish.js';
import { normalizeAllergenList } from '../services/safetyService.js';
import { sanitizeUntrustedText } from '../utils/sanitize.js';

type RawRow = Record<string, unknown>;

interface CliArgs {
  dir: string;
  restaurantsFile?: string;
  dishesFile?: string;
  inspectOnly: boolean;
  replace: boolean;
}

function parseCliArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    dir: path.resolve(process.cwd(), 'data'),
    inspectOnly: false,
    replace: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--inspect') args.inspectOnly = true;
    else if (a === '--replace') args.replace = true;
    else if (a === '--dir' && argv[i + 1]) args.dir = path.resolve(argv[++i]);
    else if (a === '--restaurants' && argv[i + 1]) args.restaurantsFile = path.resolve(argv[++i]);
    else if (a === '--dishes' && argv[i + 1]) args.dishesFile = path.resolve(argv[++i]);
  }
  return args;
}

function pick(row: RawRow, keys: string[]): unknown {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
      return row[key];
    }
  }
  return undefined;
}

function parseList(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
      } catch {
        // Fallback to delimiter split
      }
    }
    return trimmed
      .split(/[,;|]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function parseBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'open', 'available'].includes(s)) return true;
    if (['false', '0', 'no', 'n', 'closed', 'unavailable'].includes(s)) return false;
  }
  return fallback;
}

function parseNullableBool(val: unknown): boolean | null {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    if (['true', '1', 'yes', 'y'].includes(s)) return true;
    if (['false', '0', 'no', 'n'].includes(s)) return false;
  }
  return null;
}

function parseNumber(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function parseSpiceLevel(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(0, Math.min(5, Math.round(val)));
  }
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return 1;
  const num = Number(s);
  if (Number.isFinite(num)) return Math.max(0, Math.min(5, Math.round(num)));
  if (s.includes('extra') || s.includes('fiery') || s.includes('very')) return 5;
  if (s.includes('spicy') || s.includes('hot')) return 4;
  if (s.includes('warm') || s.includes('medium')) return 2;
  if (s.includes('gentle')) return 1;
  if (s.includes('mild') || s.includes('none') || s.includes('sweet')) return 0;
  return 1;
}

function parseDietType(row: RawRow): DishDietType {
  const dietRaw = pick(row, ['veg_type', 'vegType', 'dietType', 'diet_type', 'diet', 'category_diet', 'food_type']);
  if (dietRaw !== undefined) {
    const s = String(dietRaw).trim().toLowerCase();
    if (s.includes('non')) return 'non_veg';
    if (s.includes('egg')) return 'egg';
    if (s.includes('veg') || s.includes('jain') || s.includes('vegan')) return 'veg';
  }
  const isEgg = parseNullableBool(pick(row, ['is_egg', 'isEgg', 'contains_egg']));
  if (isEgg === true) return 'egg';
  const isVeg = parseNullableBool(pick(row, ['is_veg', 'isVeg', 'veg', 'vegetarian']));
  if (isVeg === true) return 'veg';
  if (isVeg === false) return 'non_veg';
  return 'veg';
}

/**
 * STRICT FAIL-CLOSED allergen parsing:
 * Preserves null + allergenInfoVerified=false whenever allergen info is missing,
 * ambiguous, marked unknown, or explicitly unverified in the official dataset.
 */
function parseAllergens(row: RawRow): { allergens: string[] | null; verified: boolean } {
  const explicitVerified = parseNullableBool(
    pick(row, ['allergenInfoVerified', 'allergen_info_verified', 'allergens_verified', 'allergen_verified'])
  );
  const raw = row.allergens ?? row.allergen ?? row.allergen_list ?? row.known_allergens ?? row.contains_allergens;

  if (explicitVerified === false) {
    return { allergens: null, verified: false };
  }
  if (raw === undefined || raw === null) {
    return { allergens: null, verified: false };
  }
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase();
    if (
      !lower ||
      ['unknown', 'unverified', 'missing', 'n/a', 'na', 'unspecified', 'tbd', 'null', '?'].includes(lower)
    ) {
      return { allergens: null, verified: false };
    }
    if (['none', 'allergen-free', 'allergen_free', 'no allergens', '[]'].includes(lower)) {
      return { allergens: [], verified: true };
    }
    return { allergens: normalizeAllergenList(parseList(raw)), verified: true };
  }
  if (Array.isArray(raw)) {
    const hasUnknown = raw.some((v) =>
      ['unknown', 'unverified', 'missing', '?'].includes(String(v).trim().toLowerCase())
    );
    if (hasUnknown) return { allergens: null, verified: false };
    return { allergens: normalizeAllergenList(raw.map(String)), verified: true };
  }
  return { allergens: null, verified: false };
}

function parseLocation(row: RawRow): { lat: number; lng: number } | null {
  if (row.location && typeof row.location === 'object') {
    const loc = row.location as Record<string, unknown>;
    const lat = Number(loc.lat ?? loc.latitude);
    const lng = Number(loc.lng ?? loc.lon ?? loc.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  const lat = Number(pick(row, ['lat', 'latitude', 'restaurant_lat']));
  const lng = Number(pick(row, ['lng', 'lon', 'longitude', 'restaurant_lng']));
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  return null;
}

function loadRowsFromFile(filePath: string, arrayKeys: string[]): RawRow[] {
  const ext = path.extname(filePath).toLowerCase();
  const content = fs.readFileSync(filePath, 'utf-8');

  if (ext === '.csv') {
    return parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as RawRow[];
  }

  if (ext === '.json') {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) return parsed as RawRow[];
    if (parsed && typeof parsed === 'object') {
      for (const k of arrayKeys) {
        if (Array.isArray(parsed[k])) return parsed[k] as RawRow[];
      }
      if (Array.isArray(parsed.data)) return parsed.data as RawRow[];
    }
    throw new Error(`Could not locate an array of records inside ${filePath}`);
  }

  throw new Error(`Unsupported dataset format '${ext}' in ${filePath}. Expected .json or .csv.`);
}

function findDatasetFiles(dir: string): { restaurants?: string; dishes?: string } {
  const searchDirs = [
    dir,
    path.join(dir, 'official', 'twiggy_genie_v1'),
    path.join(dir, 'twiggy_genie_v1'),
  ];

  for (const candidate of searchDirs) {
    if (!fs.existsSync(candidate)) continue;
    const entries = fs.readdirSync(candidate).filter((f) => /\.(json|csv)$/i.test(f));
    // Prefer JSON over CSV to preserve explicit [] vs null allergen metadata fidelity
    const restaurants =
      entries.find((f) => /restaurant/i.test(f) && /\.json$/i.test(f)) ??
      entries.find((f) => /restaurant/i.test(f));
    const dishes =
      entries.find((f) => /(dish|menu|item)/i.test(f) && /\.json$/i.test(f)) ??
      entries.find((f) => /(dish|menu|item)/i.test(f));
    if (restaurants && dishes) {
      return {
        restaurants: path.join(candidate, restaurants),
        dishes: path.join(candidate, dishes),
      };
    }
  }
  return {};
}

function priceBandToEstimate(band: number): number {
  switch (Math.max(1, Math.min(4, Math.round(band)))) {
    case 1:
      return 250;
    case 2:
      return 450;
    case 3:
      return 750;
    default:
      return 1200;
  }
}

function normalizeRestaurantRow(row: RawRow) {
  const externalId = String(
    pick(row, ['externalId', 'restaurant_id', 'restaurantId', 'id', 'code']) ?? ''
  ).trim();
  if (!externalId) {
    throw new Error(`Restaurant record missing original ID: ${JSON.stringify(row).slice(0, 140)}`);
  }

  const name = String(pick(row, ['name', 'restaurant_name', 'title']) ?? externalId).trim();
  const city = String(pick(row, ['city', 'location_city']) ?? '').trim();
  if (!city) {
    throw new Error(`Restaurant '${externalId}' is missing city.`);
  }

  const priceBand = Math.max(
    1,
    Math.min(4, Math.round(parseNumber(pick(row, ['priceBand', 'price_band']), 2)))
  );
  const explicitPriceForTwo = pick(row, ['priceForTwo', 'price_for_two', 'cost_for_two', 'avg_cost']);

  return {
    externalId,
    name,
    city,
    area: String(pick(row, ['area', 'locality', 'neighborhood', 'neighbourhood', 'address']) ?? '').trim(),
    cuisines: parseList(pick(row, ['cuisines', 'cuisine', 'cuisine_type'])),
    description: String(pick(row, ['description', 'bio', 'about', 'summary']) ?? ''),
    rating: Math.max(0, Math.min(5, parseNumber(pick(row, ['rating', 'avg_rating', 'stars']), 4.0))),
    ratingCount: Math.max(0, Math.round(parseNumber(pick(row, ['ratingCount', 'rating_count', 'reviews_count', 'votes']), 0))),
    priceBand,
    priceForTwo:
      explicitPriceForTwo !== undefined
        ? Math.max(0, parseNumber(explicitPriceForTwo, priceBandToEstimate(priceBand)))
        : priceBandToEstimate(priceBand),
    isOpen: parseBool(pick(row, ['isOpen', 'is_open', 'open', 'status']), true),
    openingHours: String(pick(row, ['open_hours', 'openingHours', 'opening_hours', 'hours', 'timings']) ?? '10:00-23:00'),
    isPureVeg: parseBool(pick(row, ['isPureVeg', 'is_pure_veg', 'pure_veg', 'veg_only']), false),
    hasJainOptions: parseBool(pick(row, ['hasJainOptions', 'has_jain_options', 'jain_friendly', 'jain']), false),
    basePrepTimeMin: Math.max(1, Math.round(parseNumber(pick(row, ['basePrepTimeMin', 'prep_time_min', 'prep_time', 'base_prep_time', 'avg_prep_time']), 18))),
    location: parseLocation(row),
    imageUrl: String(pick(row, ['imageUrl', 'image_url', 'image', 'photo', 'cover_image']) ?? ''),
    tags: parseList(pick(row, ['tags', 'highlights'])),
    rawMetadata: row,
  };
}

function normalizeDishRow(row: RawRow) {
  const externalId = String(
    pick(row, ['externalId', 'dish_id', 'dishId', 'item_id', 'itemId', 'id', 'code']) ?? ''
  ).trim();
  const restaurantExternalId = String(
    pick(row, ['restaurantExternalId', 'restaurant_id', 'restaurantId', 'restaurant_external_id', 'restaurant']) ?? ''
  ).trim();
  if (!externalId || !restaurantExternalId) {
    throw new Error(
      `Dish record missing original ID or restaurant link: ${JSON.stringify(row).slice(0, 160)}`
    );
  }

  const { allergens, verified } = parseAllergens(row);
  const dietType = parseDietType(row);
  const isJain = parseNullableBool(pick(row, ['jain_friendly', 'jainFriendly', 'isJain', 'is_jain', 'jain', 'jain_compatible']));

  return {
    externalId,
    restaurantExternalId,
    name: String(pick(row, ['name', 'dish_name', 'item_name', 'title']) ?? externalId).trim(),
    category: String(pick(row, ['category', 'course', 'section', 'menu_category']) ?? 'Signature Dishes').trim(),
    description: String(pick(row, ['description', 'details', 'summary']) ?? ''),
    price: Math.max(0, parseNumber(pick(row, ['price', 'cost', 'amount', 'price_inr']), 0)),
    rating: Math.max(0, Math.min(5, parseNumber(pick(row, ['rating', 'stars']), 4.0))),
    dietType,
    isJain: dietType !== 'veg' ? false : isJain,
    spiceLevel: parseSpiceLevel(pick(row, ['spiceLevel', 'spice_level', 'spice', 'heat'])),
    ingredients: parseList(pick(row, ['ingredients', 'ingredient_list'])),
    allergens,
    allergenInfoVerified: verified,
    prepTimeMin: Math.max(1, Math.round(parseNumber(pick(row, ['prep_minutes', 'prepMinutes', 'prepTimeMin', 'prep_time_min', 'prep_time']), 15))),
    isAvailable: parseBool(pick(row, ['isAvailable', 'is_available', 'available', 'in_stock']), true),
    tags: parseList(pick(row, ['tags', 'labels'])),
    imageUrl: String(pick(row, ['imageUrl', 'image_url', 'image', 'photo']) ?? ''),
    rawMetadata: row,
  };
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const discovered = findDatasetFiles(args.dir);
  const restFile = args.restaurantsFile ?? discovered.restaurants;
  const dishFile = args.dishesFile ?? discovered.dishes;

  if (!restFile || !dishFile) {
    console.error('Official dataset files not found.');
    console.error(`Checked directory: ${args.dir}`);
    console.error('Place restaurants.json/csv and dishes.json/csv (or menu.json/csv) inside backend/data/');
    console.error('Or run with explicit paths:');
    console.error('  npm run dataset:inspect -- --restaurants path/to/restaurants.json --dishes path/to/dishes.json');
    process.exit(1);
  }

  console.log(`Reading restaurants from: ${restFile}`);
  console.log(`Reading dishes from:      ${dishFile}`);

  const restRaw = loadRowsFromFile(restFile, ['restaurants', 'items']);
  const dishRaw = loadRowsFromFile(dishFile, ['dishes', 'menu', 'menu_items', 'items']);

  const restaurants = restRaw.map(normalizeRestaurantRow);
  const dishes = dishRaw.map(normalizeDishRow);

  // Derive accurate restaurant flags & average prep time from actual dishes
  const dishesByRest = new Map<string, typeof dishes>();
  for (const d of dishes) {
    const arr = dishesByRest.get(d.restaurantExternalId) ?? [];
    arr.push(d);
    dishesByRest.set(d.restaurantExternalId, arr);
  }
  for (const r of restaurants) {
    const list = dishesByRest.get(r.externalId) ?? [];
    if (list.length > 0) {
      r.isPureVeg = list.every((d) => d.dietType === 'veg');
      r.hasJainOptions = list.some((d) => d.isJain === true);
      r.basePrepTimeMin = Math.round(
        list.reduce((sum, d) => sum + d.prepTimeMin, 0) / list.length
      );
    }
  }

  // Inspect summary & data safety audit
  const cities = Array.from(new Set(restaurants.map((r) => r.city))).sort();
  const closedCount = restaurants.filter((r) => !r.isOpen).length;
  const missingAllergenCount = dishes.filter((d) => !d.allergenInfoVerified).length;
  const jainCount = dishes.filter((d) => d.isJain === true).length;
  const eggCount = dishes.filter((d) => d.dietType === 'egg').length;
  const nonVegCount = dishes.filter((d) => d.dietType === 'non_veg').length;
  const vegCount = dishes.filter((d) => d.dietType === 'veg').length;
  const injectionFlags =
    restaurants.filter((r) => sanitizeUntrustedText(r.description).flaggedInjection).length +
    dishes.filter((d) => sanitizeUntrustedText(d.description).flaggedInjection).length;

  console.log('\n=== OFFICIAL DATASET INSPECTION REPORT ===');
  console.log(`Restaurants:              ${restaurants.length} (${closedCount} closed)`);
  console.log(`Cities (${cities.length}):             ${cities.join(', ')}`);
  console.log(`Dishes:                   ${dishes.length}`);
  console.log(`  Veg / Egg / Non-Veg:    ${vegCount} / ${eggCount} / ${nonVegCount}`);
  console.log(`  Jain-verified dishes:   ${jainCount}`);
  console.log(`  Unverified allergens:   ${missingAllergenCount} (will fail-closed for allergen-restricted users)`);
  console.log(`  Prompt-injection flags: ${injectionFlags} (sanitized before LLM context)`);
  console.log(`Sample restaurant keys:   ${Object.keys(restRaw[0] ?? {}).join(', ')}`);
  console.log(`Sample dish keys:         ${Object.keys(dishRaw[0] ?? {}).join(', ')}`);
  console.log(`Preserved ID examples:    Restaurant=${restaurants[0]?.externalId ?? 'N/A'}, Dish=${dishes[0]?.externalId ?? 'N/A'}`);

  if (args.inspectOnly) {
    console.log('\nInspection complete (--inspect mode: database untouched).');
    return;
  }

  await connectDatabase(env.MONGODB_URI);

  if (args.replace) {
    console.log('\n--replace specified: clearing existing Restaurant and Dish collections...');
    await Dish.deleteMany({});
    await Restaurant.deleteMany({});
  }

  const restIdMap = new Map<string, mongoose.Types.ObjectId>();
  for (const r of restaurants) {
    const doc = await Restaurant.findOneAndUpdate(
      { externalId: r.externalId },
      { $set: r },
      { upsert: true, new: true }
    );
    restIdMap.set(r.externalId, doc._id as mongoose.Types.ObjectId);
  }

  let importedDishes = 0;
  let skippedOrphanDishes = 0;
  const ops = [];
  for (const d of dishes) {
    const restaurantId = restIdMap.get(d.restaurantExternalId);
    if (!restaurantId) {
      skippedOrphanDishes++;
      continue;
    }
    ops.push({
      updateOne: {
        filter: { externalId: d.externalId },
        update: { $set: { ...d, restaurantId } },
        upsert: true,
      },
    });
  }

  if (ops.length > 0) {
    await Dish.bulkWrite(ops, { ordered: false });
    importedDishes = ops.length;
  }

  console.log(`\nImport complete!`);
  console.log(`  Upserted restaurants: ${restaurants.length}`);
  console.log(`  Upserted dishes:      ${importedDishes}`);
  if (skippedOrphanDishes > 0) {
    console.warn(`  Skipped dishes with unknown restaurant_id: ${skippedOrphanDishes}`);
  }

  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Dataset import failed:', err);
  process.exit(1);
});

import type { DataSource, Food, FoodCategory, MealType } from "@/lib/types";

/**
 * Seed food database — Indian vegetarian with a South Indian focus.
 *
 * SOURCES (government / official)
 *  - IFCT 2017: Indian Food Composition Tables, ICMR–National Institute of Nutrition, Hyderabad
 *    (Longvah, Ananthan, Bhaskarachary & Venkaiah). Official PDF: https://nin.res.in/ebooks/IFCT2017.pdf
 *    Values are "Table 1 — Proximate principles and dietary fibre", per 100 g edible portion.
 *    Energy is converted from kJ to kcal (÷ 4.184). "Carbohydrate" is IFCT's available carbohydrate
 *    (by difference, excludes fibre) — so IFCT carbs look lower than USDA "carbohydrate by difference".
 *  - USDA FDC: U.S. Department of Agriculture FoodData Central, SR Legacy — https://fdc.nal.usda.gov
 *    Used where IFCT has no entry (oats, tofu, kabuli chana, cooked rice/legumes, seeds, Greek yogurt).
 *  - LABEL: typical Indian product labels (soya chunks, whey, toned milk). Varies by brand — check your pack.
 *  - ESTIMATE: cooked dishes computed from a typical home recipe using the raw IFCT/USDA values above and
 *    standard cooking yields. Actual values depend on oil, portion and preparation.
 *    Every value can be edited from Nutrition → Food database.
 *
 * ICMR-NIN 2020 RDA context: adult protein RDA 0.83 g/kg/day (1 g/kg for cereal-based diets with lower
 * protein quality). Tanren's default 1.8 g/kg is a fat-loss/resistance-training target, not the RDA.
 */

const SEED_TS = "2025-06-01T00:00:00.000Z";

type Row = [
  slug: string,
  name: string,
  category: FoodCategory,
  mealTypes: MealType[],
  isRaw: boolean,
  servingLabel: string,
  servingGrams: number,
  macros: [kcal: number, protein: number, carbs: number, fat: number, fibre: number],
  costPerServing: number,
  source: DataSource,
  sourceRef: string,
  extra?: Partial<Pick<Food, "ingredients" | "preparation" | "tags" | "nameLocal" | "groceryKey">>,
];

function build(rows: Row[]): Food[] {
  return rows.map(([slug, name, category, mealTypes, isRaw, servingLabel, servingGrams, m, cost, source, sourceRef, extra]) => ({
    id: `food_${slug}`,
    name,
    category,
    mealTypes,
    isRaw,
    servingLabel,
    servingGrams,
    per100: { kcal: m[0], protein: m[1], carbs: m[2], fat: m[3], fibre: m[4] },
    costPerServing: cost,
    source,
    sourceRef,
    isCustom: false,
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
    groceryKey: extra?.groceryKey ?? (isRaw ? slug : undefined),
    ...extra,
  }));
}

const ALL: MealType[] = ["pre_workout", "breakfast", "post_workout", "lunch", "snack", "dinner"];
const LD: MealType[] = ["lunch", "dinner"];

/* ------------------------------------------------------------------ RAW INGREDIENTS (per 100 g) */
const RAW: Row[] = [
  // Cereals & millets — IFCT 2017 Table 1
  ["rice_white_raw", "Rice, raw, milled (white)", "grain", LD, true, "1 cup (dry)", 150, [356, 7.94, 78.24, 0.52, 2.81], 9, "verified", "IFCT 2017 A015 Rice, raw, milled"],
  ["idli_rice", "Rice, parboiled, milled (idli rice)", "grain", ["breakfast", "dinner"], true, "1 cup (dry)", 200, [352, 7.81, 77.16, 0.55, 3.74], 12, "verified", "IFCT 2017 A014 Rice, parboiled, milled"],
  ["rice_brown_raw", "Rice, raw, brown", "grain", LD, true, "1 cup (dry)", 150, [354, 9.16, 74.8, 1.24, 4.43], 15, "verified", "IFCT 2017 A013 Rice, raw, brown"],
  ["poha_raw", "Rice flakes (poha / aval), raw", "grain", ["breakfast", "snack"], true, "1 cup", 80, [354, 7.44, 76.75, 1.14, 3.46], 6, "verified", "IFCT 2017 A011 Rice flakes"],
  ["ragi_flour", "Ragi (finger millet) flour", "grain", ALL, true, "1 cup", 120, [321, 7.16, 66.82, 1.92, 11.18], 9, "verified", "IFCT 2017 A010 Ragi", { nameLocal: "Kezhvaragu / Ragi" }],
  ["bajra", "Bajra (pearl millet), whole", "grain", LD, true, "1 cup", 150, [348, 10.96, 61.78, 5.43, 11.49], 10, "verified", "IFCT 2017 A003 Bajra", { nameLocal: "Kambu / Sajje" }],
  ["jowar", "Jowar (sorghum), whole", "grain", LD, true, "1 cup", 150, [334, 9.97, 67.68, 1.73, 10.22], 10, "verified", "IFCT 2017 A005 Jowar", { nameLocal: "Cholam / Jola" }],
  ["wheat_atta", "Whole wheat flour (atta)", "grain", ALL, true, "1 cup", 120, [320, 10.57, 64.17, 1.53, 11.36], 6, "verified", "IFCT 2017 A019 Wheat flour, atta"],
  ["semolina", "Semolina (rava / suji)", "grain", ["breakfast"], true, "1 cup", 160, [334, 11.38, 68.43, 0.74, 9.72], 10, "verified", "IFCT 2017 A022 Wheat, semolina"],
  ["oats_rolled", "Oats, rolled, raw", "grain", ["breakfast", "snack"], true, "½ cup", 40, [379, 13.2, 67.7, 6.52, 10.1], 8, "verified", "USDA FDC 173904 Oats, regular and quick, dry"],
  ["foxtail_millet", "Foxtail millet, raw", "grain", ALL, true, "1 cup", 150, [378, 11.0, 72.8, 4.22, 8.5], 14, "verified", "USDA FDC 169702 Millet, raw (generic millet; IFCT 2017 has no foxtail entry)", { nameLocal: "Thinai / Navane" }],
  // Pulses & legumes — IFCT 2017 Table 1
  ["urad_dal", "Urad dal (black gram, dehusked)", "legume", ALL, true, "½ cup", 100, [324, 23.06, 51.0, 1.69, 11.93], 15, "verified", "IFCT 2017 B003 Black gram, dal"],
  ["moong_whole", "Green moong (whole green gram)", "legume", ALL, true, "½ cup", 100, [294, 22.53, 46.13, 1.14, 17.04], 13, "verified", "IFCT 2017 B011 Green gram, whole"],
  ["moong_dal", "Moong dal (split, dehusked)", "legume", ALL, true, "½ cup", 100, [326, 23.88, 52.59, 1.35, 9.37], 14, "verified", "IFCT 2017 B010 Green gram, dal"],
  ["masoor_dal", "Masoor dal (red lentil)", "legume", LD, true, "½ cup", 100, [322, 24.35, 52.53, 0.75, 10.43], 11, "verified", "IFCT 2017 B013 Lentil dal"],
  ["toor_dal", "Toor dal (red gram / arhar)", "legume", LD, true, "½ cup", 100, [331, 21.7, 55.23, 1.56, 9.06], 14, "verified", "IFCT 2017 B021 Red gram, dal"],
  ["chana_dal", "Chana dal (Bengal gram, split)", "legume", ALL, true, "½ cup", 100, [329, 21.55, 46.72, 5.31, 15.15], 10, "verified", "IFCT 2017 B001 Bengal gram, dal"],
  ["besan", "Besan (Bengal gram flour)", "legume", ALL, true, "¼ cup", 30, [329, 21.55, 46.72, 5.31, 15.15], 4, "verified", "IFCT 2017 B001 Bengal gram, dal (flour has the same composition)"],
  ["black_chana", "Kala chana (Bengal gram, whole), raw", "legume", ALL, true, "½ cup", 100, [287, 18.77, 39.56, 5.11, 25.22], 9, "verified", "IFCT 2017 B002 Bengal gram, whole"],
  ["kabuli_chana", "Kabuli chana (white chickpea), raw", "legume", ALL, true, "½ cup", 100, [378, 20.5, 63.0, 6.04, 12.2], 12, "verified", "USDA FDC 173756 Chickpeas, mature seeds, raw"],
  ["rajma", "Rajma (red kidney beans), raw", "legume", LD, true, "½ cup", 100, [299, 19.91, 48.61, 1.77, 16.57], 14, "verified", "IFCT 2017 B020 Rajmah, red"],
  ["soybean_whole", "Soybean, whole (brown), raw", "protein", LD, true, "¼ cup", 50, [381, 35.58, 12.79, 19.82, 21.55], 6, "verified", "IFCT 2017 B024 Soybean, brown"],
  ["soya_chunks_dry", "Soya chunks (textured soy protein), dry", "protein", LD, true, "50 g", 50, [345, 52.0, 33.0, 0.5, 13.0], 7, "label", "Typical Indian pack label (e.g. Nutrela) — check your brand", { nameLocal: "Meal maker" }],
  ["soya_flour", "Soya flour (defatted)", "protein", ALL, true, "¼ cup", 30, [330, 47.0, 38.4, 1.2, 17.5], 4, "verified", "USDA SR Legacy: Soy flour, defatted"],
  ["peanuts_raw", "Peanuts (groundnut), raw", "nuts_seeds", ["snack"], true, "30 g", 30, [520, 23.65, 17.27, 39.63, 10.38], 4, "verified", "IFCT 2017 H012 Ground nut"],
  // Dairy & soy
  ["paneer", "Paneer (full-fat)", "dairy", ALL, true, "100 g", 100, [305, 18.86, 2.41, 24.78, 0], 36, "verified", "IFCT 2017 L003 Paneer", { groceryKey: "paneer" }],
  ["paneer_low_fat", "Paneer (low-fat / skimmed milk)", "dairy", ALL, true, "100 g", 100, [160, 20.0, 3.5, 7.0, 0], 40, "label", "Typical low-fat paneer label (e.g. Milky Mist / Amul) — check your brand"],
  ["tofu_firm", "Tofu, firm", "protein", ALL, true, "100 g", 100, [144, 17.3, 2.78, 8.72, 2.3], 28, "verified", "USDA FDC 172475 Tofu, raw, firm, prepared with calcium sulfate"],
  ["curd", "Curd (dahi), whole milk", "dairy", ALL, true, "1 cup", 150, [61, 3.47, 4.66, 3.25, 0], 12, "verified", "USDA FDC 171284 Yogurt, plain, whole milk (IFCT 2017 has no curd entry)"],
  ["curd_low_fat", "Curd, low-fat (toned milk)", "dairy", ALL, true, "1 cup", 150, [45, 3.2, 4.5, 1.5, 0], 12, "label", "Typical toned-milk curd label — check your brand"],
  ["greek_yogurt", "Greek yogurt, plain, low-fat", "dairy", ALL, true, "1 cup", 170, [73, 9.95, 3.94, 1.92, 0], 50, "verified", "USDA FDC 170903 Yogurt, Greek, plain, lowfat"],
  ["hung_curd", "Hung curd / high-protein curd", "dairy", ALL, true, "100 g", 100, [100, 9.0, 4.0, 5.0, 0], 20, "estimate", "Whole-milk curd strained to ~55% weight (USDA 171284 ÷ 0.55, lactose partly drained)"],
  ["milk_whole", "Milk, whole (cow)", "dairy", ALL, true, "1 glass", 250, [73, 3.26, 4.94, 4.48, 0], 16, "verified", "IFCT 2017 L002 Milk, whole, Cow"],
  ["milk_toned", "Milk, toned (3% fat)", "dairy", ALL, true, "1 glass", 250, [58, 3.1, 4.7, 3.0, 0], 16, "label", "Typical toned milk label (FSSAI standard: 3.0% fat, 8.5% SNF) — check your brand"],
  ["milk_skimmed", "Milk, skimmed", "dairy", ALL, true, "1 glass", 250, [35, 3.4, 5.0, 0.1, 0], 16, "label", "Typical skimmed milk label (FSSAI: ≤0.5% fat) — check your brand"],
  ["soy_milk", "Soy milk, unsweetened", "beverage", ALL, true, "1 glass", 250, [33, 2.9, 1.7, 1.6, 0.3], 30, "verified", "USDA FDC 1097542 Soy milk, unsweetened"],
  ["whey_protein", "Whey protein powder", "supplement", ALL, true, "1 scoop", 30, [400, 80.0, 10.0, 5.0, 0], 60, "label", "Typical 30 g scoop: 120 kcal / 24 g protein — check your brand"],
  ["ghee", "Ghee", "fat_oil", ALL, true, "1 tsp", 5, [900, 0, 0, 100, 0], 3.5, "verified", "IFCT 2017 (ghee, ~99.9% fat)"],
  ["oil", "Cooking oil (groundnut / sunflower)", "fat_oil", ALL, true, "1 tsp", 5, [884, 0, 0, 100, 0], 1, "verified", "USDA FDC 171028 Oil, peanut"],
  ["coconut_oil", "Coconut oil", "fat_oil", ALL, true, "1 tsp", 5, [892, 0, 0, 99.1, 0], 1.5, "verified", "USDA FDC 171412 Oil, coconut"],
  ["butter", "Butter", "fat_oil", ALL, true, "1 tsp", 5, [717, 0.85, 0.06, 81.1, 0], 3, "verified", "USDA FDC 173430 Butter, salted"],
  ["coconut_fresh", "Coconut, kernel, fresh (grated)", "nuts_seeds", ALL, true, "¼ cup", 25, [409, 3.84, 6.3, 41.38, 10.42], 4, "verified", "IFCT 2017 H007 Coconut, kernel, fresh"],
  ["coconut_dry", "Coconut, kernel, dry (copra)", "nuts_seeds", ALL, true, "2 tbsp", 15, [624, 7.27, 8.01, 63.26, 15.88], 4, "verified", "IFCT 2017 H006 Coconut, kernel, dry"],
  ["peanut_butter", "Peanut butter, natural", "nuts_seeds", ["breakfast", "snack"], true, "1 tbsp", 16, [588, 25.1, 20.0, 50.4, 6.0], 6, "verified", "USDA FDC 172470 Peanut butter, smooth"],
  // Nuts & seeds — IFCT 2017 where available
  ["almonds", "Almonds", "nuts_seeds", ["snack", "breakfast"], true, "10 almonds", 12, [609, 18.41, 3.04, 58.49, 13.06], 10, "verified", "IFCT 2017 H001 Almond"],
  ["walnuts", "Walnuts", "nuts_seeds", ["snack", "breakfast"], true, "4 halves", 15, [671, 14.92, 10.14, 64.27, 5.39], 15, "verified", "IFCT 2017 H021 Walnut"],
  ["cashew", "Cashew nuts", "nuts_seeds", ["snack"], true, "10 nuts", 15, [583, 18.78, 25.46, 45.2, 3.86], 15, "verified", "IFCT 2017 H005 Cashew nut"],
  ["pumpkin_seeds", "Pumpkin seeds", "nuts_seeds", ["snack", "breakfast"], true, "1 tbsp", 10, [559, 30.2, 10.7, 49.0, 6.0], 7, "verified", "USDA FDC 170556 Seeds, pumpkin and squash seed kernels, dried"],
  ["sunflower_seeds", "Sunflower seeds", "nuts_seeds", ["snack", "breakfast"], true, "1 tbsp", 10, [586, 23.53, 6.85, 51.85, 10.8], 4, "verified", "IFCT 2017 H020 Sunflower seeds"],
  ["chia_seeds", "Chia seeds", "nuts_seeds", ["breakfast", "snack"], true, "1 tbsp", 12, [486, 16.5, 42.1, 30.7, 34.4], 8, "verified", "USDA FDC 170554 Seeds, chia seeds, dried"],
  ["flax_seeds", "Flax seeds (linseed / alsi)", "nuts_seeds", ["breakfast", "snack"], true, "1 tbsp", 10, [444, 18.55, 10.99, 35.67, 26.17], 3, "verified", "IFCT 2017 H014 Linseeds"],
  ["sesame_seeds", "Sesame seeds (til / ellu), white", "nuts_seeds", ALL, true, "1 tbsp", 9, [520, 21.7, 10.83, 43.05, 16.99], 3, "verified", "IFCT 2017 H011 Gingelly seeds, white"],
  // Vegetables — IFCT 2017 Table 1
  ["onion", "Onion, big, raw", "vegetable", ALL, true, "1 medium", 100, [48, 1.5, 9.56, 0.24, 2.45], 4, "verified", "IFCT 2017 G017 Onion, big"],
  ["tomato", "Tomato, ripe, raw", "vegetable", ALL, true, "1 medium", 100, [19, 0.76, 3.2, 0.25, 1.58], 4, "verified", "IFCT 2017 D075 Tomato, ripe, hybrid"],
  ["potato", "Potato, raw", "vegetable", LD, true, "1 medium", 150, [70, 1.54, 14.89, 0.23, 1.71], 5, "verified", "IFCT 2017 F006 Potato, brown skin, big"],
  ["carrot", "Carrot, orange, raw", "vegetable", ALL, true, "1 medium", 70, [33, 0.95, 5.55, 0.47, 4.18], 4, "verified", "IFCT 2017 F002 Carrot, orange"],
  ["french_beans", "French beans, raw", "vegetable", LD, true, "1 cup", 100, [24, 2.49, 2.68, 0.26, 4.38], 8, "verified", "IFCT 2017 D049 French beans, country"],
  ["cabbage", "Cabbage, green, raw", "vegetable", LD, true, "1 cup", 100, [22, 1.36, 3.25, 0.12, 2.76], 3, "verified", "IFCT 2017 C015 Cabbage, green"],
  ["cauliflower", "Cauliflower, raw", "vegetable", LD, true, "1 cup", 100, [23, 2.15, 2.03, 0.44, 3.71], 5, "verified", "IFCT 2017 D036 Cauliflower"],
  ["spinach", "Spinach (palak), raw", "vegetable", ALL, true, "1 bunch", 100, [24, 2.14, 2.05, 0.64, 2.38], 6, "verified", "IFCT 2017 C033 Spinach"],
  ["drumstick_leaves", "Drumstick (moringa) leaves", "vegetable", LD, true, "1 cup", 50, [67, 6.41, 5.62, 1.64, 8.21], 5, "verified", "IFCT 2017 C019 Drumstick leaves", { nameLocal: "Murungai keerai / Nugge soppu" }],
  ["capsicum", "Capsicum (bell pepper), green, raw", "vegetable", ALL, true, "1 medium", 100, [16, 1.11, 1.84, 0.34, 2.06], 8, "verified", "IFCT 2017 D033 Capsicum, green"],
  ["brinjal", "Brinjal (eggplant), raw", "vegetable", LD, true, "1 cup", 100, [25, 1.48, 3.52, 0.32, 3.98], 4, "verified", "IFCT 2017 D031 Brinjal, all varieties"],
  ["bottle_gourd", "Bottle gourd (sorakaya / sorekai), raw", "vegetable", LD, true, "1 cup", 100, [11, 0.53, 1.68, 0.13, 2.12], 3, "verified", "IFCT 2017 D007 Bottle gourd, elongate, pale green"],
  ["drumstick", "Drumstick (moringa pods), raw", "vegetable", LD, true, "2 pieces", 60, [29, 2.62, 3.76, 0.12, 6.83], 5, "verified", "IFCT 2017 D046 Drumstick"],
  ["pumpkin", "Pumpkin (orange), raw", "vegetable", LD, true, "1 cup", 100, [23, 0.84, 4.0, 0.16, 2.56], 3, "verified", "IFCT 2017 D066 Pumpkin, orange, round"],
  ["okra", "Okra (bhindi / vendakkai), raw", "vegetable", LD, true, "1 cup", 100, [27, 2.08, 3.62, 0.22, 4.08], 6, "verified", "IFCT 2017 D056 Ladies finger"],
  ["cucumber", "Cucumber, raw", "vegetable", ALL, true, "1 medium", 150, [20, 0.71, 3.48, 0.16, 2.14], 5, "verified", "IFCT 2017 D043 Cucumber, green, elongate"],
  ["green_peas", "Green peas, fresh", "vegetable", LD, true, "½ cup", 75, [81, 7.25, 11.88, 0.13, 6.32], 8, "verified", "IFCT 2017 D061 Peas, fresh"],
  ["beetroot", "Beetroot, raw", "vegetable", LD, true, "1 medium", 100, [36, 1.95, 6.18, 0.14, 3.31], 4, "verified", "IFCT 2017 F001 Beet root"],
  ["green_chilli", "Green chilli", "spice_other", ALL, true, "1 chilli", 5, [42, 2.36, 5.86, 0.72, 4.77], 0.3, "verified", "IFCT 2017 G008 Chillies, green, all varieties"],
  ["ginger", "Ginger, fresh", "spice_other", ALL, true, "1 inch", 10, [55, 2.22, 8.97, 0.85, 5.36], 1, "verified", "IFCT 2017 G014 Ginger, fresh"],
  ["garlic", "Garlic, raw", "spice_other", ALL, true, "3 cloves", 9, [124, 6.92, 21.93, 0.16, 5.22], 1, "verified", "IFCT 2017 G011 Garlic, big clove"],
  ["curry_leaves", "Curry leaves", "spice_other", ALL, true, "1 sprig", 2, [64, 7.41, 4.51, 1.06, 16.83], 0.5, "verified", "IFCT 2017 G010 Curry leaves"],
  ["coriander_leaves", "Coriander leaves", "spice_other", ALL, true, "handful", 10, [31, 3.52, 1.93, 0.7, 4.66], 1, "verified", "IFCT 2017 G009 Coriander leaves"],
  ["tamarind", "Tamarind pulp", "spice_other", LD, true, "small ball", 10, [288, 2.92, 67.35, 0.15, 5.31], 1, "verified", "IFCT 2017 E064 Tamarind, pulp"],
  ["sambar_powder", "Sambar powder", "spice_other", LD, true, "1 tbsp", 8, [300, 12.0, 45.0, 8.0, 20.0], 3, "estimate", "Blend of roasted dals, coriander & chilli; brand dependent"],
  ["spices_mixed", "Mixed spices (turmeric, mustard, cumin, chilli)", "spice_other", ALL, true, "1 tsp", 3, [300, 10.0, 45.0, 10.0, 25.0], 1, "estimate", "Negligible contribution per serving"],
  ["salt", "Salt", "spice_other", ALL, true, "1 tsp", 5, [0, 0, 0, 0, 0], 0.1, "verified", "USDA FDC 173468 Salt, table"],
  ["lemon", "Lemon juice", "fruit", ALL, true, "½ lemon", 25, [37, 0.41, 6.97, 0.75, 0], 2, "verified", "IFCT 2017 E033 Lemon, juice"],
  ["jaggery", "Jaggery (cane)", "spice_other", ALL, true, "1 tbsp", 15, [354, 1.85, 84.87, 0.16, 0], 2, "verified", "IFCT 2017 I001 Jaggery, cane"],
  ["honey", "Honey", "spice_other", ["breakfast", "snack"], true, "1 tsp", 7, [304, 0.3, 82.4, 0, 0.2], 3, "verified", "USDA FDC 169640 Honey"],
  // Fruits — IFCT 2017 where available
  ["banana", "Banana, ripe (robusta)", "fruit", ALL, true, "1 medium", 118, [105, 1.23, 23.63, 0.33, 1.94], 6, "verified", "IFCT 2017 E012 Banana, ripe, robusta"],
  ["apple", "Apple", "fruit", ALL, true, "1 medium", 180, [62, 0.29, 13.11, 0.64, 2.59], 25, "verified", "IFCT 2017 E001 Apple, big"],
  ["papaya", "Papaya, ripe", "fruit", ALL, true, "1 cup", 150, [24, 0.42, 4.61, 0.16, 2.83], 10, "verified", "IFCT 2017 E049 Papaya, ripe"],
  ["guava", "Guava, white flesh", "fruit", ALL, true, "1 medium", 100, [32, 1.44, 5.13, 0.32, 8.59], 8, "verified", "IFCT 2017 E028 Guava, white flesh"],
  ["orange", "Orange", "fruit", ALL, true, "1 medium", 130, [47, 0.94, 11.75, 0.12, 2.4], 12, "verified", "USDA FDC 169097 Oranges, raw, all commercial varieties"],
  ["watermelon", "Watermelon", "fruit", ALL, true, "1 cup", 150, [30, 0.61, 7.55, 0.15, 0.4], 8, "verified", "USDA FDC 167765 Watermelon, raw"],
  ["pomegranate", "Pomegranate arils", "fruit", ALL, true, "½ cup", 85, [83, 1.67, 18.7, 1.17, 4.0], 25, "verified", "USDA FDC 169134 Pomegranates, raw"],
  ["mango", "Mango", "fruit", ALL, true, "1 cup", 165, [60, 0.82, 14.98, 0.38, 1.6], 25, "verified", "USDA FDC 169910 Mangos, raw"],
  ["dates", "Dates", "fruit", ["snack", "breakfast"], true, "2 dates", 16, [277, 1.81, 74.97, 0.15, 6.7], 6, "verified", "USDA FDC 171726 Dates, medjool"],
  ["berries_mixed", "Mixed berries (frozen)", "fruit", ["breakfast", "snack"], true, "½ cup", 70, [50, 0.7, 12.0, 0.3, 3.0], 35, "estimate", "Average of USDA strawberry/blueberry values"],
  // Sprouted
  ["sprouts_moong", "Moong sprouts (home-sprouted)", "legume", ALL, true, "1 cup", 100, [98, 7.5, 15.4, 0.38, 5.7], 8, "estimate", "IFCT 2017 B011 Green gram, whole ÷ 3 (whole moong roughly triples in weight when soaked & sprouted)"],
];

/* ------------------------------------------------------------------ COOKED / PREPARED DISHES (per 100 g)
 * Each estimate lists the recipe assumption used, built from the raw values above. */
const COOKED: Row[] = [
  // Breakfast
  ["idli", "Idli", "breakfast", ["breakfast", "dinner"], false, "1 idli", 40, [138, 4.6, 28.2, 0.3, 2.3], 5, "estimate", "Steamed batter: parboiled rice (A014) : urad dal (B003) = 3 : 1; 40 g dry mix per 100 g idli", { ingredients: ["Idli rice", "Urad dal", "Fenugreek", "Salt"], preparation: "Soak rice and dal separately 4–6 h, grind to smooth batter, ferment 8–12 h, steam 10–12 min.", nameLocal: "இட்லி" }],
  ["dosa_plain", "Dosa, plain", "breakfast", ["breakfast", "dinner"], false, "1 dosa", 80, [190, 5.2, 31.8, 4.4, 2.6], 8, "estimate", "45 g dry rice:urad (3:1) mix + 4 g oil per 100 g", { ingredients: ["Rice", "Urad dal", "Fenugreek", "Salt", "Oil"] }],
  ["pesarattu", "Pesarattu (green moong dosa)", "breakfast", ["breakfast", "dinner"], false, "1 pesarattu", 100, [156, 8.4, 19.7, 4.4, 6.2], 12, "estimate", "36 g whole moong (B011) + 4 g rice + 4 g oil per 100 g", { ingredients: ["Green moong", "Rice (small qty)", "Ginger", "Green chilli", "Cumin", "Oil"], preparation: "Soak moong 6 h, grind with ginger & chilli to pouring batter; spread thin on hot tawa, drizzle oil, cook till crisp." }],
  ["ragi_dosa", "Ragi dosa", "breakfast", ["breakfast", "dinner"], false, "1 dosa", 80, [164, 3.9, 27.0, 4.3, 4.7], 7, "estimate", "35 g ragi flour (A010) + 5 g urad + onion + 3.5 g oil per 100 g", { ingredients: ["Ragi flour", "Urad dal", "Onion", "Curry leaves", "Oil"] }],
  ["millet_dosa", "Millet dosa (foxtail)", "breakfast", ["breakfast", "dinner"], false, "1 dosa", 80, [195, 6.2, 30.6, 5.2, 4.2], 10, "estimate", "35 g millet + 10 g urad dal + 3.5 g oil per 100 g", { ingredients: ["Foxtail millet", "Urad dal", "Fenugreek", "Oil"] }],
  ["ragi_mudde", "Ragi mudde (ragi ball)", "lunch", ["breakfast", "lunch", "dinner"], false, "1 ball", 150, [128, 2.9, 26.7, 0.8, 4.5], 6, "estimate", "40 g ragi flour (A010) cooked with water per 100 g", { ingredients: ["Ragi flour", "Water", "Salt"], preparation: "Boil water, add ragi flour, cook stirring 5–7 min, shape into balls while hot.", nameLocal: "Ragi sangati / Kali" }],
  ["veg_upma", "Vegetable upma", "breakfast", ["breakfast"], false, "1 cup", 200, [139, 3.8, 21.9, 3.7, 3.6], 12, "estimate", "30 g semolina (A022) + 20 g vegetables + 3.5 g oil per 100 g", { ingredients: ["Semolina", "Onion", "Carrot", "Green peas", "Green chilli", "Oil", "Mustard, urad, curry leaves"] }],
  ["veg_poha", "Vegetable poha", "breakfast", ["breakfast"], false, "1 cup", 200, [160, 3.2, 26.0, 4.5, 1.7], 10, "estimate", "30 g poha (A011) + 20 g potato/onion + 3 g peanuts + 3 g oil per 100 g", { ingredients: ["Poha", "Onion", "Potato", "Peanuts", "Turmeric", "Lemon", "Oil"] }],
  ["oats_porridge", "Oats porridge (with toned milk)", "breakfast", ["breakfast", "snack"], false, "1 bowl", 240, [111, 4.8, 15.2, 3.6, 1.7], 18, "estimate", "40 g oats + 200 ml toned milk = 240 g", { ingredients: ["Oats", "Milk (toned)", "Cinnamon"], preparation: "Simmer oats in milk 5 min; top with fruit or nuts." }],
  ["overnight_oats", "Overnight oats (curd + chia + banana)", "breakfast", ["breakfast", "snack"], false, "1 jar", 300, [135, 4.5, 20.7, 3.8, 3.3], 25, "estimate", "40 g oats, 150 g curd, 12 g chia, 100 g banana = 302 g", { ingredients: ["Oats", "Curd", "Chia seeds", "Banana"], preparation: "Mix, refrigerate overnight. Eat within 2 days." }],
  ["moong_dal_chilla", "Moong dal chilla", "breakfast", ["breakfast", "dinner", "snack"], false, "1 chilla", 80, [171, 9.9, 22.0, 4.5, 4.1], 10, "estimate", "40 g moong dal (B010) + 15 g vegetables + 4 g oil per 100 g", { ingredients: ["Moong dal", "Onion", "Coriander", "Green chilli", "Oil"] }],
  ["besan_chilla", "Besan chilla", "breakfast", ["breakfast", "dinner", "snack"], false, "1 chilla", 80, [173, 8.9, 19.7, 6.1, 6.5], 8, "estimate", "40 g besan (B001) + 15 g vegetables + 4 g oil per 100 g", { ingredients: ["Besan", "Onion", "Tomato", "Coriander", "Oil"] }],
  ["adai", "Adai (mixed lentil dosa)", "breakfast", ["breakfast", "dinner"], false, "1 adai", 100, [189, 6.8, 29.0, 4.7, 3.3], 12, "estimate", "45 g dry mix (50% rice, 50% chana/toor/urad dal) + 4 g oil per 100 g", { ingredients: ["Rice", "Chana dal", "Toor dal", "Urad dal", "Red chilli", "Curry leaves", "Oil"] }],
  ["ven_pongal", "Ven pongal", "breakfast", ["breakfast"], false, "1 cup", 200, [163, 4.3, 24.3, 5.1, 1.5], 14, "estimate", "25 g rice + 8 g moong dal + 4 g ghee + pepper/cashew per 100 g", { ingredients: ["Rice", "Moong dal", "Ghee", "Pepper", "Cumin", "Ginger", "Cashew"] }],
  ["chapati", "Chapati (no oil)", "dinner", ["lunch", "dinner"], false, "1 chapati", 40, [280, 9.2, 56.1, 1.3, 9.9], 4, "estimate", "35 g atta (A019) per 40 g chapati (87.5 g atta per 100 g)", { ingredients: ["Whole wheat flour", "Water", "Salt"] }],
  ["chapati_ghee", "Chapati with ½ tsp ghee", "dinner", ["lunch", "dinner"], false, "1 chapati", 43, [310, 8.6, 52.2, 6.4, 9.2], 6, "estimate", "35 g atta + 2.5 g ghee per 43 g chapati"],
  // Lunch staples
  ["rice_white_cooked", "Rice, white, cooked", "grain", LD, false, "1 cup", 150, [130, 2.69, 28.2, 0.28, 0.4], 6, "verified", "USDA FDC 168878 Rice, white, long-grain, regular, enriched, cooked"],
  ["rice_brown_cooked", "Rice, brown, cooked", "grain", LD, false, "1 cup", 150, [131, 3.4, 27.7, 0.46, 1.6], 10, "estimate", "IFCT 2017 A013 Rice, raw, brown ÷ 2.7 cooking yield"],
  ["sambar", "Sambar", "lunch", ALL, false, "1 cup", 200, [65, 2.8, 8.5, 1.8, 2.2], 12, "estimate", "Per 100 g: 10 g toor dal (B021), 25 g vegetables, 2 g tamarind, 2 g sambar powder, 1.5 g oil", { ingredients: ["Toor dal", "Drumstick", "Pumpkin", "Onion", "Tomato", "Tamarind", "Sambar powder", "Oil", "Mustard, curry leaves"], preparation: "Pressure-cook dal; boil vegetables in tamarind water with sambar powder; combine, temper and simmer 5 min." }],
  ["rasam", "Rasam", "lunch", LD, false, "1 cup", 200, [20, 0.8, 3.5, 0.5, 0.5], 5, "estimate", "Tamarind–tomato broth with a little dal, pepper and ghee", { ingredients: ["Tomato", "Tamarind", "Toor dal (little)", "Pepper", "Cumin", "Garlic", "Ghee"] }],
  ["moong_dal_cooked", "Green moong dal (cooked, tadka)", "legume", LD, false, "1 cup", 200, [87, 4.8, 10.5, 2.7, 3.9], 10, "estimate", "Per 100 g: 20 g whole moong (B011) + 20 g onion/tomato + 2.5 g oil", { ingredients: ["Green moong", "Onion", "Tomato", "Garlic", "Turmeric", "Cumin", "Oil"] }],
  ["masoor_dal_cooked", "Masoor dal (cooked, tadka)", "legume", LD, false, "1 cup", 200, [92, 5.2, 11.8, 2.7, 2.6], 9, "estimate", "Per 100 g: 20 g masoor dal (B013) + 20 g onion/tomato + 2.5 g oil"],
  ["toor_dal_cooked", "Toor dal (cooked, tadka)", "legume", LD, false, "1 cup", 200, [94, 4.6, 12.3, 2.8, 2.3], 10, "estimate", "Per 100 g: 20 g toor dal (B021) + 20 g onion/tomato + 2.5 g oil"],
  ["rajma_masala", "Rajma masala", "legume", LD, false, "1 cup", 200, [107, 5.3, 14.2, 3.0, 4.7], 14, "estimate", "Per 100 g: 25 g dry rajma (B020) + 30 g onion/tomato gravy + 2.5 g oil"],
  ["black_chana_curry", "Kala chana curry", "legume", LD, false, "1 cup", 200, [104, 5.0, 11.9, 4.0, 6.9], 12, "estimate", "Per 100 g: 25 g dry kala chana (B002) + 30 g gravy + 2.5 g oil"],
  ["kabuli_chana_curry", "Chana masala (kabuli)", "legume", LD, false, "1 cup", 200, [127, 5.4, 17.8, 4.2, 3.7], 14, "estimate", "Per 100 g: 25 g dry kabuli chana (USDA 173756) + 30 g gravy + 2.5 g oil"],
  ["veg_poriyal", "Vegetable poriyal (beans–carrot)", "vegetable", LD, false, "1 cup", 100, [90, 2.2, 7.6, 4.5, 4.3], 10, "estimate", "Per 100 g: 85 g beans/carrot + 8 g fresh coconut + 4 g oil"],
  ["beans_palya", "Beans palya", "vegetable", LD, false, "1 cup", 100, [90, 2.5, 3.3, 7.6, 4.6], 10, "estimate", "Per 100 g: 85 g French beans (D049) + 8 g fresh coconut + 4 g oil"],
  ["cabbage_palya", "Cabbage palya", "vegetable", LD, false, "1 cup", 100, [88, 1.5, 3.4, 7.5, 3.2], 7, "estimate", "Per 100 g: 85 g cabbage (C015) + 8 g fresh coconut + 4 g oil"],
  ["keerai_poriyal", "Keerai (greens) poriyal", "vegetable", LD, false, "1 cup", 100, [78, 3.5, 3.2, 5.9, 3.9], 8, "estimate", "Per 100 g: 85 g spinach/moringa leaves + 6 g coconut + 3.5 g oil"],
  ["veg_kurma", "Vegetable kurma", "vegetable", LD, false, "1 cup", 200, [111, 2.0, 7.1, 8.1, 3.3], 16, "estimate", "Per 100 g: 55 g mixed veg + 8 g coconut + 2.5 g cashew + 20 g onion/tomato + 3.5 g oil"],
  ["paneer_curry", "Paneer curry (gravy)", "protein", LD, false, "1 cup", 200, [163, 8.0, 4.0, 13.0, 1.0], 40, "estimate", "Per 100 g: 40 g paneer (L003) + 50 g onion–tomato gravy + 3 g oil"],
  ["soya_chunks_curry", "Soya chunks curry", "protein", LD, false, "1 cup", 200, [125, 13.6, 10.9, 2.9, 4.1], 15, "estimate", "Per 100 g: 25 g dry soya chunks + 40 g gravy + 10 g curd + 2.5 g oil"],
  ["tofu_curry", "Tofu curry", "protein", LD, false, "1 cup", 200, [119, 10.8, 3.9, 7.7, 2.1], 35, "estimate", "Per 100 g: 60 g firm tofu (USDA 172475) + 35 g gravy + 2.5 g oil"],
  ["paruppu_usili", "Paruppu usili (lentil crumble with beans)", "protein", LD, false, "1 cup", 120, [148, 8.1, 14.7, 5.6, 7.2], 12, "estimate", "Per 100 g: 30 g toor+chana dal + 45 g French beans + 5 g oil + tempering"],
  // Dinner
  ["paneer_bhurji", "Paneer bhurji", "protein", LD, false, "1 cup", 150, [238, 12.9, 3.1, 19.6, 0.6], 45, "estimate", "Per 100 g: 67 g paneer (L003) + 30 g onion/tomato/capsicum + 3 g oil"],
  ["tofu_bhurji", "Tofu bhurji", "protein", LD, false, "1 cup", 150, [130, 11.9, 3.4, 8.8, 2.1], 38, "estimate", "Per 100 g: 67 g firm tofu + 30 g vegetables + 3 g oil"],
  ["soya_chunks_dry_fry", "Soya chunks dry fry / sukka", "protein", LD, false, "1 cup", 150, [155, 17.5, 12.8, 3.7, 4.8], 15, "estimate", "Per 100 g: 33 g dry soya chunks + 20 g onion + 3.5 g oil"],
  ["soya_keema", "Soya keema (minced soya with peas)", "protein", LD, false, "1 cup", 150, [142, 14.9, 12.5, 3.9, 5.1], 14, "estimate", "Per 100 g: 25 g dry soya chunks (minced) + 15 g green peas + 30 g onion/tomato + 3 g oil"],
  ["mixed_veg_curry", "Mixed vegetable curry", "vegetable", LD, false, "1 cup", 200, [64, 1.3, 6.3, 3.7, 2.8], 14, "estimate", "Per 100 g: 60 g seasonal vegetables + 25 g onion/tomato + 3.5 g oil"],
  ["veg_khichdi", "Vegetable khichdi", "lunch", LD, false, "1 bowl", 250, [113, 3.7, 18.2, 2.7, 2.0], 15, "estimate", "Per 100 g: 16 g rice + 8 g moong dal + 25 g vegetables + 2.5 g ghee"],
  ["palak_dal", "Palak dal (spinach dal)", "legume", LD, false, "1 cup", 200, [88, 5.0, 10.2, 2.7, 3.1], 10, "estimate", "Per 100 g: 18 g toor/moong dal + 30 g spinach + 15 g onion/tomato + 2.5 g oil"],
  // Snacks
  ["roasted_chana", "Roasted kala chana", "snack", ["snack"], false, "handful", 30, [299, 19.5, 41.1, 5.3, 26.2], 4, "estimate", "IFCT 2017 B002 Bengal gram, whole ×1.04 (moisture loss on roasting)"],
  ["sundal", "Chana sundal", "snack", ["snack", "lunch"], false, "1 cup", 100, [202, 8.5, 25.7, 7.7, 5.7], 10, "estimate", "Per 100 g: 40 g dry kabuli chana + 8 g coconut + 2 g oil"],
  ["sprouts_salad", "Sprouts salad", "snack", ["snack", "breakfast"], false, "1 cup", 120, [85, 5.5, 12.0, 0.7, 4.5], 10, "estimate", "Per 100 g: 70 g moong sprouts + 30 g onion/tomato/cucumber + lemon"],
  ["buttermilk", "Buttermilk (spiced chaas)", "beverage", ALL, false, "1 glass", 250, [15, 0.9, 1.2, 0.8, 0], 6, "estimate", "Curd (USDA 171284) : water = 1 : 3 + salt, cumin, coriander"],
  ["fruit_bowl", "Fruit bowl (mixed seasonal)", "fruit", ALL, false, "1 bowl", 200, [55, 0.8, 12.0, 0.4, 3.5], 20, "estimate", "Equal parts papaya, apple, banana, guava (IFCT values)"],
  ["whey_shake", "Whey shake (1 scoop + water)", "supplement", ALL, false, "1 shake", 330, [36, 7.3, 0.9, 0.5, 0], 60, "label", "30 g whey in 300 ml water — check your brand label"],
  ["whey_milk_shake", "Whey shake (1 scoop + toned milk)", "supplement", ALL, false, "1 shake", 280, [95, 11.3, 5.3, 3.2, 0], 76, "label", "30 g whey in 250 ml toned milk"],
  ["peanut_chutney", "Peanut chutney", "spice_other", ["breakfast", "dinner"], false, "2 tbsp", 30, [275, 12.0, 10.0, 20.5, 5.8], 3, "estimate", "Per 100 g: 50 g roasted peanuts (H012) + garlic, tamarind, chilli, water"],
  ["coconut_chutney", "Coconut chutney", "spice_other", ["breakfast", "dinner"], false, "2 tbsp", 30, [228, 3.4, 6.5, 21.0, 5.9], 3, "estimate", "Per 100 g: 45 g fresh coconut (H007) + 8 g roasted chana dal + 2 g oil + water"],
  ["tomato_chutney", "Tomato–onion chutney", "spice_other", ["breakfast", "dinner"], false, "2 tbsp", 30, [75, 1.3, 6.5, 5.0, 1.8], 2, "estimate", "Per 100 g: 60 g tomato + 30 g onion + 5 g oil + red chilli"],
  ["paruppu_podi", "Paruppu podi (dal powder)", "spice_other", LD, false, "1 tbsp", 10, [360, 21.0, 46.0, 9.0, 12.0], 2, "estimate", "Roasted toor + chana dal (IFCT B021/B001) with chilli, pepper and 2 g oil per 100 g"],
  ["boiled_chana", "Boiled kabuli chana (plain)", "legume", ALL, false, "1 cup", 160, [164, 8.86, 27.4, 2.59, 7.6], 10, "verified", "USDA FDC 173757 Chickpeas, mature seeds, cooked, boiled, without salt"],
  ["boiled_rajma", "Boiled rajma (plain)", "legume", LD, false, "1 cup", 170, [127, 8.67, 22.8, 0.5, 7.4], 10, "verified", "USDA FDC 175194 Beans, kidney, red, mature seeds, cooked, boiled, without salt"],
  ["boiled_soybean", "Boiled soybean (plain)", "protein", LD, false, "½ cup", 90, [172, 18.2, 8.36, 8.97, 6.0], 8, "verified", "USDA FDC 174299 Soybeans, mature seeds, cooked, boiled"],
];

export const SEED_FOODS: Food[] = build([...RAW, ...COOKED]);

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  breakfast: "Breakfast dishes",
  lunch: "Lunch dishes",
  dinner: "Dinner dishes",
  snack: "Snacks",
  grain: "Grains & millets",
  legume: "Dals & legumes",
  dairy: "Dairy",
  protein: "Protein foods",
  vegetable: "Vegetables",
  fruit: "Fruits",
  nuts_seeds: "Nuts & seeds",
  fat_oil: "Fats & oils",
  spice_other: "Spices & condiments",
  beverage: "Beverages",
  supplement: "Supplements",
};

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  pre_workout: "Pre-workout",
  breakfast: "Breakfast",
  post_workout: "Post-workout",
  lunch: "Lunch",
  snack: "Snacks",
  dinner: "Dinner",
};

export const SOURCE_LABELS: Record<DataSource, { label: string; hint: string }> = {
  verified: { label: "Verified", hint: "ICMR-NIN IFCT 2017 or USDA FoodData Central (code shown)" },
  label: { label: "Label", hint: "Typical product label — varies by brand" },
  estimate: { label: "Estimate", hint: "Computed from a typical home recipe using IFCT/USDA raw values" },
  user: { label: "Custom", hint: "Entered or edited by you" },
};

export const DATA_SOURCES = [
  { name: "Indian Food Composition Tables 2017 (ICMR–NIN)", url: "https://nin.res.in/ebooks/IFCT2017.pdf" },
  { name: "USDA FoodData Central", url: "https://fdc.nal.usda.gov" },
  { name: "ICMR–NIN Nutrient Requirements for Indians (RDA 2020)", url: "https://www.nin.res.in/rdabook/brief_note.pdf" },
];

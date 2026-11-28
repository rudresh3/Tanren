import type { MealPlan, MealType } from "@/lib/types";

const SEED_TS = "2025-06-01T00:00:00.000Z";

/** Quick plates — complete South Indian meals as one-tap favourites (nutrition computed live). */
const PLATES: Array<{ slug: string; name: string; mealType: MealType; items: Array<[foodSlug: string, grams: number]> }> = [
  { slug: "idli_sambar_breakfast", name: "Idli · sambar · peanut chutney (3 idli)", mealType: "breakfast", items: [["idli", 120], ["sambar", 200], ["peanut_chutney", 30]] },
  { slug: "pesarattu_breakfast", name: "Pesarattu ×2 · curd", mealType: "breakfast", items: [["pesarattu", 200], ["curd_low_fat", 150]] },
  { slug: "oats_whey_breakfast", name: "Oats porridge · whey shake", mealType: "breakfast", items: [["oats_porridge", 240], ["whey_shake", 330]] },
  { slug: "chilla_breakfast", name: "Moong dal chilla ×2 · tomato chutney", mealType: "breakfast", items: [["moong_dal_chilla", 160], ["tomato_chutney", 30]] },
  { slug: "south_lunch_soya", name: "Brown rice · sambar · soya curry · poriyal · curd", mealType: "lunch", items: [["rice_brown_cooked", 150], ["sambar", 150], ["soya_chunks_curry", 200], ["veg_poriyal", 100], ["curd_low_fat", 150]] },
  { slug: "ragi_lunch", name: "Ragi mudde · moong dal · beans palya · buttermilk", mealType: "lunch", items: [["ragi_mudde", 150], ["moong_dal_cooked", 200], ["beans_palya", 100], ["buttermilk", 250]] },
  { slug: "rajma_rice_lunch", name: "Rice · rajma masala · cabbage palya · curd", mealType: "lunch", items: [["rice_white_cooked", 150], ["rajma_masala", 200], ["cabbage_palya", 100], ["curd_low_fat", 150]] },
  { slug: "usili_lunch", name: "Rice · paruppu usili · rasam · curd", mealType: "lunch", items: [["rice_white_cooked", 150], ["paruppu_usili", 120], ["rasam", 200], ["curd_low_fat", 150]] },
  { slug: "sundal_snack", name: "Chana sundal · buttermilk", mealType: "snack", items: [["sundal", 100], ["buttermilk", 250]] },
  { slug: "curd_fruit_snack", name: "Greek yogurt · almonds · banana", mealType: "snack", items: [["greek_yogurt", 170], ["almonds", 12], ["banana", 118]] },
  { slug: "sprouts_snack", name: "Sprouts salad · roasted chana", mealType: "snack", items: [["sprouts_salad", 120], ["roasted_chana", 30]] },
  { slug: "chapati_paneer_dinner", name: "Chapati ×2 · paneer bhurji · mixed veg", mealType: "dinner", items: [["chapati", 80], ["paneer_bhurji", 150], ["mixed_veg_curry", 150]] },
  { slug: "ragi_dosa_tofu_dinner", name: "Ragi dosa ×2 · tofu bhurji · coconut chutney", mealType: "dinner", items: [["ragi_dosa", 160], ["tofu_bhurji", 150], ["coconut_chutney", 30]] },
  { slug: "khichdi_dinner", name: "Vegetable khichdi · curd", mealType: "dinner", items: [["veg_khichdi", 250], ["curd_low_fat", 150]] },
  { slug: "soya_keema_dinner", name: "Chapati ×2 · soya keema · keerai poriyal", mealType: "dinner", items: [["chapati", 80], ["soya_keema", 150], ["keerai_poriyal", 100]] },
];

export const SEED_PLATES: MealPlan[] = PLATES.map((p) => ({
  id: `plate_${p.slug}`,
  name: p.name,
  kind: "favourite_meal",
  mealType: p.mealType,
  days: [],
  items: p.items.map(([slug, grams]) => ({ foodId: `food_${slug}`, grams })),
  createdAt: SEED_TS,
  updatedAt: SEED_TS,
}));

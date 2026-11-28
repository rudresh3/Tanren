import type { Food } from "@/lib/types";
import { put } from "@/lib/db/repo";
import { db } from "@/lib/db";
import { round } from "@/lib/utils";

/**
 * Packaged-food lookup via Open Food Facts (https://world.openfoodfacts.org) — a free, open
 * database. Values come from the product label as entered by contributors, so they're marked
 * "label" and shown with the barcode for traceability. Needs a connection; cached in IndexedDB
 * once added so it works offline afterwards.
 */
export interface ScannedProduct {
  code: string;
  name: string;
  brand?: string;
  servingGrams: number;
  per100: { kcal: number; protein: number; carbs: number; fat: number; fibre: number };
  imageUrl?: string;
  quantity?: string;
  isVegetarian: boolean | null;
}

interface OFFResponse {
  status: number;
  product?: {
    product_name?: string;
    product_name_en?: string;
    brands?: string;
    quantity?: string;
    serving_size?: string;
    serving_quantity?: number | string;
    image_small_url?: string;
    ingredients_analysis_tags?: string[];
    nutriments?: Record<string, number | string | undefined>;
  };
}

const num = (v: number | string | undefined): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
};

export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<ScannedProduct | null> {
  const clean = code.replace(/\D/g, "");
  if (!clean) return null;
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=product_name,product_name_en,brands,quantity,serving_size,serving_quantity,image_small_url,ingredients_analysis_tags,nutriments`,
    { signal, headers: { "User-Agent": "Tanren personal fitness app" } }
  );
  if (!res.ok) throw new Error(`Open Food Facts ${res.status}`);
  const json = (await res.json()) as OFFResponse;
  if (json.status !== 1 || !json.product) return null;
  const p = json.product;
  const n = p.nutriments ?? {};
  let kcal = num(n["energy-kcal_100g"]);
  if (kcal === null) {
    const kj = num(n["energy-kj_100g"]) ?? num(n["energy_100g"]);
    kcal = kj !== null ? round(kj / 4.184) : null;
  }
  const protein = num(n["proteins_100g"]);
  const carbs = num(n["carbohydrates_100g"]);
  const fat = num(n["fat_100g"]);
  const fibre = num(n["fiber_100g"]) ?? 0;
  if (kcal === null && protein === null && carbs === null && fat === null) return null;

  let servingGrams = num(p.serving_quantity) ?? 0;
  if (!servingGrams && p.serving_size) {
    const m = p.serving_size.match(/([\d.]+)\s*(g|ml)/i);
    if (m) servingGrams = parseFloat(m[1]);
  }
  if (!servingGrams) servingGrams = 100;

  const tags = p.ingredients_analysis_tags ?? [];
  const isVegetarian = tags.includes("en:vegetarian") || tags.includes("en:vegan") ? true : tags.includes("en:non-vegetarian") ? false : null;

  return {
    code: clean,
    name: (p.product_name_en || p.product_name || "Unnamed product").trim(),
    brand: p.brands?.split(",")[0]?.trim() || undefined,
    servingGrams: round(servingGrams),
    per100: { kcal: round(kcal ?? 0), protein: round(protein ?? 0, 1), carbs: round(carbs ?? 0, 1), fat: round(fat ?? 0, 1), fibre: round(fibre, 1) },
    imageUrl: p.image_small_url,
    quantity: p.quantity,
    isVegetarian,
  };
}

/** Find a food previously added from this barcode (so re-scans don't duplicate). */
export async function findFoodByBarcode(code: string): Promise<Food | undefined> {
  const tag = `barcode:${code}`;
  return db.foods.filter((f) => !!f.tags?.includes(tag)).first();
}

export async function saveScannedFood(p: ScannedProduct, servingGrams: number, costPerServing = 0): Promise<Food> {
  const existing = await findFoodByBarcode(p.code);
  return put<Food>("foods", {
    id: existing?.id,
    createdAt: existing?.createdAt,
    name: p.brand ? `${p.name} (${p.brand})` : p.name,
    category: "snack",
    mealTypes: ["pre_workout", "breakfast", "post_workout", "lunch", "snack", "dinner"],
    isRaw: false,
    servingLabel: "1 serving",
    servingGrams,
    per100: p.per100,
    costPerServing,
    source: "label",
    sourceRef: `Open Food Facts · barcode ${p.code}${p.quantity ? ` · pack ${p.quantity}` : ""}`,
    isCustom: true,
    isFavourite: existing?.isFavourite ?? false,
    tags: [`barcode:${p.code}`, "packaged"],
    preparation: existing?.preparation,
  });
}

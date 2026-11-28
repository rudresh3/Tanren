import { db } from "@/lib/db";
import { put, remove } from "@/lib/db/repo";
import type { Food, GroceryItem, GroceryPurchase } from "@/lib/types";
import type { GroceryPurchaseForm } from "@/lib/schemas";
import { round } from "@/lib/utils";

export function groceryKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Try to find a grocery item matching a food (by explicit key, then by fuzzy name). */
export async function findItemForFood(food: Food): Promise<GroceryItem | undefined> {
  if (food.groceryKey) {
    const byKey = await db.grocery_items.where("key").equals(food.groceryKey).first();
    if (byKey) return byKey;
  }
  const k = groceryKey(food.name);
  return db.grocery_items.where("key").equals(k).first();
}

/**
 * Record a purchase. Creates/updates the inventory item, recomputes cost-per-unit as the
 * latest purchase price and links any food whose groceryKey matches.
 */
export async function addPurchase(form: GroceryPurchaseForm, linkFoodId?: string): Promise<GroceryItem> {
  const key = groceryKey(form.name);
  const existing = await db.grocery_items.where("key").equals(key).first();
  const costPerUnit = form.quantity > 0 ? form.price / form.quantity : 0;
  const linked = new Set(existing?.linkedFoodIds ?? []);
  if (linkFoodId) linked.add(linkFoodId);
  // auto-link seed/custom foods that declare this groceryKey
  const foods = await db.foods.filter((f) => f.groceryKey === key).toArray();
  foods.forEach((f) => linked.add(f.id));

  const item = await put<GroceryItem>("grocery_items", {
    id: existing?.id,
    createdAt: existing?.createdAt,
    name: form.name.trim(),
    key,
    unit: form.unit,
    quantity: form.quantity,
    remaining: (existing?.remaining ?? 0) + form.quantity,
    costPerUnit: round(costPerUnit, 4),
    lowStockThreshold: form.lowStockThreshold ?? existing?.lowStockThreshold ?? round(form.quantity * 0.2),
    expiryDate: form.expiryDate || existing?.expiryDate || null,
    linkedFoodIds: [...linked],
    onShoppingList: false,
    shoppingQty: null,
  });
  await put<GroceryPurchase>("grocery_purchases", {
    itemId: item.id,
    itemName: item.name,
    quantity: form.quantity,
    unit: form.unit,
    price: form.price,
    store: form.store,
    date: form.date,
    expiryDate: form.expiryDate || null,
  });
  // Link food's groceryKey if we were given one without a key
  if (linkFoodId) {
    const f = await db.foods.get(linkFoodId);
    if (f && f.groceryKey !== key) await put<Food>("foods", { ...f, groceryKey: key });
  }
  return item;
}

export async function adjustRemaining(item: GroceryItem, delta: number) {
  await put<GroceryItem>("grocery_items", { ...item, remaining: Math.max(0, round(item.remaining + delta, 1)) });
}

export async function setShoppingList(item: GroceryItem, on: boolean, qty?: number | null) {
  await put<GroceryItem>("grocery_items", { ...item, onShoppingList: on, shoppingQty: on ? (qty ?? item.shoppingQty ?? item.quantity) : null });
}

/** Add aggregated ingredient needs (from meal prep) to the shopping list, net of inventory. */
export async function addNeedsToShoppingList(needs: Array<{ name: string; key: string; grams: number; unit: "g" | "ml" | "pcs"; foodId?: string }>): Promise<{ added: number; skipped: number }> {
  let added = 0;
  let skipped = 0;
  for (const n of needs) {
    const existing = await db.grocery_items.where("key").equals(n.key).first();
    const need = Math.max(0, n.grams - (existing?.remaining ?? 0));
    if (need <= 0) {
      skipped++;
      continue;
    }
    const qty = Math.ceil(need / 50) * 50;
    await put<GroceryItem>("grocery_items", {
      id: existing?.id,
      createdAt: existing?.createdAt,
      name: existing?.name ?? n.name,
      key: n.key,
      unit: existing?.unit ?? n.unit,
      quantity: existing?.quantity ?? 0,
      remaining: existing?.remaining ?? 0,
      costPerUnit: existing?.costPerUnit ?? 0,
      lowStockThreshold: existing?.lowStockThreshold ?? 100,
      expiryDate: existing?.expiryDate ?? null,
      linkedFoodIds: Array.from(new Set([...(existing?.linkedFoodIds ?? []), ...(n.foodId ? [n.foodId] : [])])),
      onShoppingList: true,
      shoppingQty: (existing?.onShoppingList ? existing.shoppingQty ?? 0 : 0) + qty,
    });
    added++;
  }
  return { added, skipped };
}

/** Deduct recipe ingredients from inventory when a batch is cooked. */
export async function consumeIngredients(ings: Array<{ foodId: string; grams: number }>): Promise<number> {
  let n = 0;
  for (const ing of ings) {
    const f = await db.foods.get(ing.foodId);
    if (!f) continue;
    const item = await findItemForFood(f);
    if (!item || item.unit === "pcs") continue;
    await adjustRemaining(item, -ing.grams);
    n++;
  }
  return n;
}

export async function deleteItem(item: GroceryItem) {
  const purchases = await db.grocery_purchases.where("itemId").equals(item.id).toArray();
  for (const p of purchases) await remove("grocery_purchases", p.id);
  await remove("grocery_items", item.id);
}

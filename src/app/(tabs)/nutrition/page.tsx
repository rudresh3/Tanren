import { Suspense } from "react";
import { Diary } from "@/components/nutrition/diary";

export const metadata = { title: "Nutrition" };

export default function NutritionPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Diary />
    </Suspense>
  );
}

import { Suspense } from "react";
import { Grocery } from "@/components/grocery/grocery";

export const metadata = { title: "Grocery & expenses" };

export default function GroceryPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Grocery />
    </Suspense>
  );
}

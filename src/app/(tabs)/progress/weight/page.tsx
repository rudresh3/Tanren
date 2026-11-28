import { Suspense } from "react";
import { WeightLog } from "@/components/progress/weight-log";

export const metadata = { title: "Weight log" };

export default function WeightPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <WeightLog />
    </Suspense>
  );
}

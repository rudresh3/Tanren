import { Page } from "@/components/ui/page";
import { Card } from "@/components/ui/card";
import { DATA_SOURCES } from "@/lib/data/foods";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <Page title="About Tanren" subtitle="鍛錬 · forge the body" back="/more">
      <div className="grid gap-3 text-[13.5px] leading-relaxed text-muted">
        <Card className="p-4">
          <p className="font-semibold text-fg">What it is</p>
          <p>Tanren (鍛錬) is the Japanese word for forging the body through disciplined training. The app is a personal fat-loss and muscle-gain companion built for an Indian vegetarian lifestyle. Everything is stored on your device first and optionally synced to your own Supabase project.</p>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-fg">Nutrition data</p>
          <p>
            Raw ingredient values come from the Government of India&apos;s <span className="text-fg">Indian Food Composition Tables 2017</span> (ICMR–National Institute of Nutrition) and <span className="text-fg">USDA FoodData Central</span>, and are marked <em>Verified</em> with the table code (e.g. IFCT L003 Paneer). IFCT &ldquo;carbohydrate&rdquo; is available carbohydrate and excludes fibre. Cooked dishes are <em>Estimates</em> built from those raw values with the recipe assumption shown — oil, portion and preparation change the real numbers. Product values are marked <em>Label</em> and vary by brand. You can edit any value.
          </p>
          <ul className="mt-2 grid gap-1 text-[12.5px]">
            {DATA_SOURCES.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="text-accent underline-offset-2">
                  {s.name}
                </a>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-fg">Calculations</p>
          <p>BMR uses the Mifflin–St Jeor equation; TDEE applies standard activity multipliers; the calorie deficit is capped at 500 kcal/day and never set below BMR or 1,400 kcal. Protein defaults to 1.8 g/kg, fat to 25% of calories, fibre to 14 g per 1,000 kcal. BMI categories use Asian-Indian cut-offs. All of these are editable in Targets.</p>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-fg">Food safety</p>
          <p>Storage guidance follows FSSAI and USDA FSIS recommendations: refrigerate at ≤4 °C within an hour, keep cooked leftovers 3–4 days, cooked rice 24 hours, never reheat twice.</p>
        </Card>
        <Card className="p-4">
          <p className="font-semibold text-fg">Disclaimer</p>
          <p>Tanren is a tracking tool, not medical advice. It does not prescribe supplements or guarantee outcomes. Consult a qualified professional before changing your diet or training, especially with any medical condition.</p>
        </Card>
        <p className="px-1 text-center text-[12px] text-muted-2">Tanren v1.0 · Built with Next.js, Dexie, Supabase & Recharts</p>
      </div>
    </Page>
  );
}

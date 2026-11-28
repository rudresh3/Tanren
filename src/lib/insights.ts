import type { FitnessGoals, Profile, WeightEntry } from "@/lib/types";
import type { DayAgg } from "@/lib/hooks/use-analytics";
import { average, round } from "@/lib/utils";

/**
 * Insights engine — turns logged data into plain-language weekly feedback and a transparent,
 * conservative calorie-adjustment suggestion. Deterministic and explainable.
 */

export interface Streaks {
  logging: number;
  protein: number;
  workouts: number;
  weighIns: number;
}

function streak(days: DayAgg[], pred: (d: DayAgg) => boolean | null): number {
  // Walk back from the most recent day. `null` = day doesn't count (skip); today never breaks a streak.
  let n = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const v = pred(days[i]);
    if (v === null) continue;
    if (v) n++;
    else if (i === days.length - 1) continue;
    else break;
  }
  return n;
}

export function computeStreaks(days: DayAgg[], goals: FitnessGoals): Streaks {
  return {
    logging: streak(days, (d) => d.logged),
    protein: streak(days, (d) => (d.logged ? d.protein >= goals.proteinG * 0.9 : false)),
    workouts: streak(days, (d) => (d.restDay ? null : d.workout)),
    weighIns: streak(days, (d) => d.weight !== null),
  };
}

export interface WeeklyReview {
  weightChange7d: number | null;
  expectedChange: number;
  avgKcal: number | null;
  avgProtein: number | null;
  loggedDays: number;
  workoutsDone: number;
  workoutsPlanned: number;
  /** Completed sessions this week that were meant to end with a cardio finisher. */
  finisherSessions: number;
  finishersMissed: number;
  messages: string[];
}

function fmtDelta(n: number) {
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}`;
}

export function weeklyReview(days: DayAgg[], _weights: WeightEntry[], goals: FitnessGoals, _profile: Profile): WeeklyReview {
  const last7 = days.slice(-7);
  const prev7 = days.slice(-14, -7);
  const w7 = last7.map((d) => d.weight).filter((w): w is number => w !== null);
  const wPrev = prev7.map((d) => d.weight).filter((w): w is number => w !== null);
  const weightChange7d = w7.length >= 3 && wPrev.length >= 3 ? round(average(w7) - average(wPrev), 2) : null;
  const expectedChange = -round((goals.deficitKcal * 7) / 7700, 2);
  const logged = last7.filter((d) => d.logged);
  const avgKcal = logged.length ? round(average(logged.map((d) => d.kcal))) : null;
  const avgProtein = logged.length ? round(average(logged.map((d) => d.protein))) : null;
  const workoutsPlanned = last7.filter((d) => !d.restDay).length;
  const workoutsDone = last7.filter((d) => d.workout).length;
  const finisherDays = last7.filter((d) => d.workout && d.cardioPlanned);
  const finishersMissed = finisherDays.filter((d) => d.cardioMin === 0).length;

  const messages: string[] = [];
  if (logged.length < 4) messages.push(`Only ${logged.length} of the last 7 days have food logged — insights get sharper with 5+ logged days.`);
  if (avgProtein !== null) {
    const gap = goals.proteinG - avgProtein;
    if (gap > 15) messages.push(`Protein averaged ${avgProtein} g, about ${Math.round(gap)} g short. A 150 g curd or 50 g soya chunks a day closes that.`);
    else if (gap <= 0) messages.push(`Protein target hit on average (${avgProtein} g). Muscle is well protected.`);
  }
  if (avgKcal !== null) {
    if (avgKcal > goals.calorieTarget * 1.1) messages.push(`Calories averaged ${avgKcal} kcal, ${Math.round(avgKcal - goals.calorieTarget)} above target. Check oil, nuts and chutneys — the easy leaks.`);
    else if (avgKcal < goals.calorieTarget * 0.8) messages.push(`Calories averaged ${avgKcal} kcal, well under target. Too low for too long costs muscle and energy — eat up to target.`);
  }
  if (workoutsPlanned > 0) {
    if (workoutsDone >= workoutsPlanned) messages.push(`All ${workoutsPlanned} planned sessions done this week.`);
    else if (workoutsDone === 0) messages.push("No workouts logged this week. Even one short session keeps the habit alive.");
  }
  if (finisherDays.length) {
    if (finishersMissed === 0) messages.push(`Cardio finisher done after all ${finisherDays.length} session${finisherDays.length === 1 ? "" : "s"} this week.`);
    else if (finishersMissed === finisherDays.length) messages.push(`You skipped the cardio finisher after all ${finisherDays.length} sessions this week. Those 10–15 minutes are already inside your calorie target — skipping them quietly shrinks the deficit.`);
    else messages.push(`You missed the cardio finisher after ${finishersMissed} of ${finisherDays.length} sessions this week. Start the treadmill before you pick up your phone — it's the easiest 12 minutes to lose.`);
  }
  if (weightChange7d !== null) {
    if (weightChange7d <= expectedChange + 0.1 && weightChange7d >= expectedChange - 0.4) messages.push(`Weight trend ${fmtDelta(weightChange7d)} kg/week — right in the expected range.`);
    else if (weightChange7d < expectedChange - 0.4) messages.push(`Losing faster than planned (${fmtDelta(weightChange7d)} kg/week). Fine for a week or two; if it continues, add 100–150 kcal to protect muscle.`);
    else if (weightChange7d - expectedChange > 0.3 && logged.length >= 5) messages.push(`Weight trend ${fmtDelta(weightChange7d)} kg/week vs expected ${fmtDelta(expectedChange)}. Water and salt swing the scale; judge over 2–3 weeks before changing anything.`);
  }
  return { weightChange7d, expectedChange, avgKcal, avgProtein, loggedDays: logged.length, workoutsDone, workoutsPlanned, finisherSessions: finisherDays.length, finishersMissed, messages };
}

/* ------------------------------------------------------------------ correlations */

export interface Correlation {
  id: string;
  title: string;
  sentence: string;
  r: number;
  n: number;
  strength: "weak" | "moderate" | "strong";
}

function pearson(pairs: Array<[number, number]>): number | null {
  const n = pairs.length;
  if (n < 10) return null;
  const mx = average(pairs.map((p) => p[0]));
  const my = average(pairs.map((p) => p[1]));
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (const [x, y] of pairs) {
    num += (x - mx) * (y - my);
    dx += (x - mx) ** 2;
    dy += (y - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

function strength(r: number): Correlation["strength"] {
  const a = Math.abs(r);
  return a >= 0.6 ? "strong" : a >= 0.4 ? "moderate" : "weak";
}

/**
 * Plain-language relationships in your own data. Pearson r over logged days; only shown when
 * n ≥ 10 and |r| ≥ 0.3. Correlation isn't causation — the wording stays descriptive.
 */
export function correlations(days: DayAgg[], goals: FitnessGoals): Correlation[] {
  const out: Correlation[] = [];
  const push = (id: string, title: string, pairs: Array<[number, number]>, phrase: (r: number, n: number) => string) => {
    const r = pearson(pairs);
    if (r === null || Math.abs(r) < 0.3) return;
    out.push({ id, title, r: round(r, 2), n: pairs.length, strength: strength(r), sentence: phrase(r, pairs.length) });
  };

  // Sleep the night before → next-day calories
  const sleepKcal: Array<[number, number]> = [];
  for (let i = 1; i < days.length; i++) {
    const s = days[i - 1].sleepHours;
    if (s !== null && days[i].logged) sleepKcal.push([s, days[i].kcal]);
  }
  push("sleep_kcal", "Sleep → next-day calories", sleepKcal, (r, n) => (r < 0 ? `On the ${n} days after you logged sleep, shorter nights went with higher calorie intake the next day. Protecting sleep may make the deficit easier.` : `Across ${n} days, longer sleep went with eating a little more the next day — no sign that short sleep drives overeating for you.`));

  // Workout day → steps
  const gymSteps: Array<[number, number]> = days.filter((d) => d.steps !== null && !d.restDay).map((d) => [d.workout ? 1 : 0, d.steps as number]);
  push("gym_steps", "Workout days → steps", gymSteps, (r, n) => (r > 0 ? `Over ${n} training days, you walked noticeably more on days you trained. Gym days are also your most active days.` : `Over ${n} training days, you walked less on days you trained. A 10-minute walk after sessions would even that out.`));

  // Steps → calories
  const stepsKcal: Array<[number, number]> = days.filter((d) => d.steps !== null && d.logged).map((d) => [d.steps as number, d.kcal]);
  push("steps_kcal", "Steps → calories", stepsKcal, (r, n) => (r > 0 ? `On ${n} logged days, higher step counts went with eating more. Appetite tracks activity for you — keep protein high on busy days.` : `On ${n} logged days, your busiest days were also your lowest-calorie days. Watch for under-eating after long walks.`));

  // Water → calories
  const waterKcal: Array<[number, number]> = days.filter((d) => d.waterMl !== null && d.waterMl > 0 && d.logged).map((d) => [d.waterMl as number, d.kcal]);
  push("water_kcal", "Water → calories", waterKcal, (r, n) => (r < 0 ? `Across ${n} days, drinking more water went with eating less. Worth keeping the bottle close.` : `Across ${n} days, water and calories rose together — probably both track how long and active the day was.`));

  // Protein hit → calories within target
  const protKcal: Array<[number, number]> = days.filter((d) => d.logged).map((d) => [d.protein >= goals.proteinG * 0.9 ? 1 : 0, d.kcal >= goals.calorieTarget * 0.75 && d.kcal <= goals.calorieTarget * 1.1 ? 1 : 0]);
  push("protein_target", "Protein target → calories on target", protKcal, (r, n) => (r > 0 ? `On ${n} logged days, hitting protein made it much more likely that calories landed on target too. Protein first is working.` : `On ${n} logged days, hitting protein didn't line up with calories on target — check what else comes with your protein foods (oil, nuts, chutney).`));

  return out.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 4);
}

export interface TargetSuggestion {
  action: "hold" | "decrease" | "increase";
  deltaKcal: number;
  reason: string;
  confidence: "low" | "medium" | "high";
  observedPerWeek: number | null;
  expectedPerWeek: number;
}

/**
 * Adaptive target suggestion based on the 14-day weight regression vs the deficit's implied rate.
 * Needs ≥14 days, ≥8 weigh-ins and ≥8 logged days. Never suggests going below max(BMR, 1400).
 */
export function suggestTargetAdjustment(days: DayAgg[], goals: FitnessGoals, bmr: number): TargetSuggestion {
  const expectedPerWeek = round(-(goals.deficitKcal * 7) / 7700, 2);
  const last14 = days.slice(-14);
  const weighIns = last14.filter((d) => d.weight !== null);
  const logged = last14.filter((d) => d.logged);
  if (days.length < 14 || weighIns.length < 8 || logged.length < 8) {
    return { action: "hold", deltaKcal: 0, reason: `Need 14 days with at least 8 weigh-ins and 8 logged days (have ${weighIns.length} / ${logged.length}).`, confidence: "low", observedPerWeek: null, expectedPerWeek };
  }
  const pts = weighIns.map((d) => ({ x: d.dayNumber, y: d.weight as number }));
  const mx = average(pts.map((p) => p.x));
  const my = average(pts.map((p) => p.y));
  const slope = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / Math.max(1e-6, pts.reduce((a, p) => a + (p.x - mx) ** 2, 0));
  const observedPerWeek = round(slope * 7, 2);
  const avgKcal = average(logged.map((d) => d.kcal));
  const onTarget = Math.abs(avgKcal - goals.calorieTarget) <= goals.calorieTarget * 0.1;
  const diff = observedPerWeek - expectedPerWeek;

  if (!onTarget) {
    return { action: "hold", deltaKcal: 0, reason: `Average intake was ${Math.round(avgKcal)} kcal vs a ${goals.calorieTarget} kcal target, so the deficit itself wasn't tested. Tighten logging first.`, confidence: "medium", observedPerWeek, expectedPerWeek };
  }
  if (diff > 0.25) {
    const delta = diff > 0.5 ? -150 : -100;
    const floor = Math.max(1400, bmr);
    if (goals.calorieTarget + delta < floor) return { action: "hold", deltaKcal: 0, reason: `Loss is slower than expected but the target is already at the safe floor (${floor} kcal). Add steps or a session instead.`, confidence: "medium", observedPerWeek, expectedPerWeek };
    return { action: "decrease", deltaKcal: delta, reason: `Trend ${fmtDelta(observedPerWeek)} kg/week vs expected ${fmtDelta(expectedPerWeek)} with intake on target for 14 days.`, confidence: weighIns.length >= 11 ? "high" : "medium", observedPerWeek, expectedPerWeek };
  }
  if (diff < -0.3) {
    return { action: "increase", deltaKcal: 100, reason: `Losing ${fmtDelta(observedPerWeek)} kg/week — faster than the ${fmtDelta(expectedPerWeek)} planned. A small increase protects muscle and energy.`, confidence: "medium", observedPerWeek, expectedPerWeek };
  }
  return { action: "hold", deltaKcal: 0, reason: `Trend ${fmtDelta(observedPerWeek)} kg/week matches the plan. Keep going.`, confidence: "high", observedPerWeek, expectedPerWeek };
}

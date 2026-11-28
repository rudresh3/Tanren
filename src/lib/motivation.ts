/**
 * Supportive, non-toxic daily messages. Chosen deterministically from the date and the
 * day's status so the message is stable through the day but changes tomorrow.
 */
export interface DayStatus {
  dayNumber: number;
  totalDays: number;
  proteinPct: number;
  caloriePct: number;
  workoutDone: boolean;
  isRestDay: boolean;
  weightLogged: boolean;
  hour: number;
}

const MORNING = [
  "A fresh day. Log your weight, drink some water, and let the plan do the work.",
  "Consistency beats intensity. One good day at a time.",
  "You don't need a perfect day — you need a mostly-good one. Start with breakfast.",
  "Protein at every meal keeps hunger quiet. Plan it now.",
];
const MIDDAY = [
  "Halfway through the day. Check your protein — a dal or curd portion closes gaps easily.",
  "Hydration check: sip, don't gulp. Your water ring will thank you.",
  "Lunch is a chance to bank protein and fibre. Rice + dal + sabzi + curd is a complete plate.",
];
const EVENING = [
  "Evenings are where plans wobble. A light, protein-forward dinner keeps today a win.",
  "Whatever today looked like, logging it honestly is already a success.",
  "Rest well tonight — sleep is when the body actually changes.",
];
const WORKOUT_DONE = [
  "Workout logged. That's the hardest part of today handled.",
  "Session complete. Your future self just got a little stronger.",
];
const REST_DAY = [
  "Rest day. Walk, stretch, eat well — growth happens between sessions.",
  "Recovery is training too. Enjoy the day off.",
];
const PROTEIN_HIT = ["Protein target reached. Muscle is protected; now just keep calories steady."];
const MILESTONE: Record<number, string> = {
  1: "Day 1. The only goal today is to show up and log something.",
  7: "One week in. Trends matter from here — ignore single-day scale noise.",
  14: "Two weeks. Habits are forming; this is where it starts to feel normal.",
  30: "30 days. Look at your 7-day average, not today's number — that's your real progress.",
  50: "Halfway. Whatever the scale says, you've built a month and a half of discipline.",
  75: "75 days. Three quarters done. Finish the way you started: steady.",
  100: "Day 100. Read your transformation report — and be fair to yourself.",
};

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function dailyMessage(date: string, s: DayStatus): string {
  if (MILESTONE[s.dayNumber]) return MILESTONE[s.dayNumber];
  if (s.dayNumber > s.totalDays) return "Challenge complete. Open Progress for your final report, or start a new cycle from More → Challenge.";
  const h = hash(date);
  if (s.proteinPct >= 100 && s.hour >= 17) return PROTEIN_HIT[0];
  if (s.workoutDone) return WORKOUT_DONE[h % WORKOUT_DONE.length];
  if (s.isRestDay && s.hour >= 10) return REST_DAY[h % REST_DAY.length];
  if (s.hour < 11) return MORNING[h % MORNING.length];
  if (s.hour < 17) return MIDDAY[h % MIDDAY.length];
  return EVENING[h % EVENING.length];
}

/** Daily activity score (0–100) blending the day's key behaviours. Transparent weights. */
export function activityScore(input: {
  proteinPct: number;
  caloriesWithin: boolean;
  caloriesLogged: boolean;
  waterPct: number;
  stepsPct: number;
  workoutDone: boolean;
  isRestDay: boolean;
  weightLogged: boolean;
}): { score: number; parts: Array<{ label: string; earned: number; max: number }> } {
  const parts = [
    { label: "Protein", earned: Math.round(Math.min(1, input.proteinPct / 100) * 25), max: 25 },
    { label: "Calories", earned: input.caloriesLogged ? (input.caloriesWithin ? 20 : 8) : 0, max: 20 },
    { label: "Workout", earned: input.isRestDay ? 20 : input.workoutDone ? 20 : 0, max: 20 },
    { label: "Water", earned: Math.round(Math.min(1, input.waterPct / 100) * 15), max: 15 },
    { label: "Steps", earned: Math.round(Math.min(1, input.stepsPct / 100) * 15), max: 15 },
    { label: "Weigh-in", earned: input.weightLogged ? 5 : 0, max: 5 },
  ];
  return { score: parts.reduce((a, p) => a + p.earned, 0), parts };
}

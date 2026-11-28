import type { Exercise, MuscleGroup, SplitDay, WorkoutSplit } from "@/lib/types";

const SEED_TS = "2025-01-01T00:00:00.000Z";

type Row = [slug: string, name: string, muscle: MuscleGroup, equipment: string, sets: number, reps: number, rest: number, extra?: Partial<Exercise>];

const ROWS: Row[] = [
  // Chest
  ["bench_press", "Barbell bench press", "chest", "Barbell", 4, 8, 120, { secondary: ["triceps", "shoulders"] }],
  ["incline_db_press", "Incline dumbbell press", "chest", "Dumbbells", 3, 10, 90, { secondary: ["shoulders"] }],
  ["chest_fly", "Dumbbell chest fly", "chest", "Dumbbells", 3, 12, 60],
  ["cable_crossover", "Cable crossover", "chest", "Cable", 3, 12, 60],
  ["push_ups", "Push-ups", "chest", "Bodyweight", 3, 15, 60, { isBodyweight: true }],
  ["machine_chest_press", "Machine chest press", "chest", "Machine", 3, 10, 90],
  // Back
  ["lat_pulldown", "Lat pulldown", "back", "Cable", 4, 10, 90, { secondary: ["biceps"] }],
  ["seated_cable_row", "Seated cable row", "back", "Cable", 3, 10, 90],
  ["barbell_row", "Barbell row", "back", "Barbell", 4, 8, 120],
  ["single_arm_db_row", "Single-arm dumbbell row", "back", "Dumbbells", 3, 10, 60],
  ["face_pulls", "Face pulls", "back", "Cable", 3, 15, 60, { secondary: ["shoulders"] }],
  ["pull_ups", "Pull-ups / assisted pull-ups", "back", "Bodyweight", 3, 8, 90, { isBodyweight: true }],
  // Shoulders
  ["shoulder_press", "Seated dumbbell shoulder press", "shoulders", "Dumbbells", 4, 8, 90],
  ["lateral_raises", "Lateral raises", "shoulders", "Dumbbells", 4, 15, 60],
  ["rear_delt_fly", "Rear delt fly", "shoulders", "Dumbbells", 3, 15, 60],
  ["front_raises", "Front raises", "shoulders", "Dumbbells", 3, 12, 60],
  ["arnold_press", "Arnold press", "shoulders", "Dumbbells", 3, 10, 90],
  // Quads / Hamstrings / Calves
  ["squats", "Barbell back squat", "quads", "Barbell", 4, 8, 150, { secondary: ["glutes", "hamstrings"] }],
  ["leg_press", "Leg press", "quads", "Machine", 4, 12, 120, { secondary: ["glutes"] }],
  ["leg_extensions", "Leg extensions", "quads", "Machine", 3, 15, 60],
  ["leg_curls", "Lying / seated leg curls", "hamstrings", "Machine", 3, 12, 60],
  ["romanian_deadlift", "Romanian deadlift", "hamstrings", "Barbell", 3, 10, 120, { secondary: ["glutes", "back"] }],
  ["calf_raises", "Standing calf raises", "calves", "Machine", 4, 15, 45],
  ["walking_lunges", "Walking lunges", "quads", "Dumbbells", 3, 12, 60, { secondary: ["glutes"] }],
  ["hip_thrust", "Hip thrust", "glutes", "Barbell", 3, 12, 90],
  // Biceps / Triceps
  ["bicep_curls", "Barbell / dumbbell bicep curls", "biceps", "Dumbbells", 3, 12, 60],
  ["hammer_curls", "Hammer curls", "biceps", "Dumbbells", 3, 12, 60],
  ["incline_curls", "Incline dumbbell curls", "biceps", "Dumbbells", 3, 12, 60],
  ["triceps_pushdown", "Triceps rope pushdown", "triceps", "Cable", 3, 12, 60],
  ["overhead_triceps_ext", "Overhead triceps extension", "triceps", "Dumbbells", 3, 12, 60],
  ["skull_crushers", "Skull crushers", "triceps", "Barbell", 3, 10, 60],
  ["dips", "Dips / bench dips", "triceps", "Bodyweight", 3, 10, 60, { isBodyweight: true }],
  // Abs
  ["crunches", "Crunches", "abs", "Bodyweight", 3, 20, 45, { isBodyweight: true }],
  ["reverse_crunches", "Reverse crunches", "abs", "Bodyweight", 3, 15, 45, { isBodyweight: true }],
  ["planks", "Plank", "abs", "Bodyweight", 3, 45, 45, { isBodyweight: true, isTimed: true }],
  ["leg_raises", "Hanging / lying leg raises", "abs", "Bodyweight", 3, 12, 45, { isBodyweight: true }],
  ["cable_crunch", "Cable crunch", "abs", "Cable", 3, 15, 45],
  // Cardio
  ["treadmill_walk", "Incline treadmill walk", "cardio", "Treadmill", 1, 20, 0, { isTimed: true }],
  ["cycling", "Stationary cycling", "cardio", "Bike", 1, 20, 0, { isTimed: true }],
  // Added set — compounds, machines & accessories
  ["deadlift", "Conventional deadlift", "hamstrings", "Barbell", 3, 5, 180, { secondary: ["glutes", "back"] }],
  ["incline_bb_press", "Incline barbell bench press", "chest", "Barbell", 4, 8, 120, { secondary: ["shoulders", "triceps"] }],
  ["pec_deck", "Pec deck / machine fly", "chest", "Machine", 3, 12, 60],
  ["db_pullover", "Dumbbell pullover", "chest", "Dumbbells", 3, 12, 60, { secondary: ["back"] }],
  ["close_grip_bench", "Close-grip bench press", "triceps", "Barbell", 3, 8, 120, { secondary: ["chest"] }],
  ["tbar_row", "T-bar row", "back", "Machine", 4, 10, 90, { secondary: ["biceps"] }],
  ["chest_supported_row", "Chest-supported machine row", "back", "Machine", 3, 12, 90],
  ["shrugs", "Dumbbell shrugs", "back", "Dumbbells", 3, 15, 60],
  ["upright_row", "Barbell upright row", "shoulders", "Barbell", 3, 12, 60, { secondary: ["back"] }],
  ["bulgarian_split_squat", "Bulgarian split squat", "quads", "Dumbbells", 3, 10, 90, { secondary: ["glutes"] }],
  ["goblet_squat", "Goblet squat", "quads", "Dumbbells", 3, 12, 90, { secondary: ["glutes"] }],
  ["kettlebell_swing", "Kettlebell swing", "glutes", "Kettlebell", 4, 15, 60, { secondary: ["hamstrings", "back"] }],
  ["seated_calf_raise", "Seated calf raise", "calves", "Machine", 4, 15, 45],
  ["preacher_curl", "Preacher curl", "biceps", "Barbell", 3, 10, 60],
  ["concentration_curl", "Concentration curl", "biceps", "Dumbbells", 3, 12, 60],
  ["triceps_kickback", "Triceps kickback", "triceps", "Dumbbells", 3, 12, 60],
  ["russian_twist", "Russian twist", "abs", "Bodyweight", 3, 20, 45, { isBodyweight: true }],
  ["bicycle_crunch", "Bicycle crunch", "abs", "Bodyweight", 3, 20, 45, { isBodyweight: true }],
  ["mountain_climbers", "Mountain climbers", "cardio", "Bodyweight", 3, 40, 45, { isBodyweight: true, isTimed: true, secondary: ["abs"] }],
  ["burpees", "Burpees", "cardio", "Bodyweight", 3, 12, 60, { isBodyweight: true, secondary: ["full_body"] }],
  ["jump_rope", "Jump rope", "cardio", "Rope", 1, 300, 0, { isTimed: true }],
  ["elliptical", "Elliptical / cross-trainer", "cardio", "Elliptical", 1, 20, 0, { isTimed: true }],
];

export const SEED_EXERCISES: Exercise[] = ROWS.map(([slug, name, muscleGroup, equipment, sets, reps, rest, extra]) => ({
  id: `ex_${slug}`,
  name,
  muscleGroup,
  equipment,
  defaultSets: sets,
  defaultReps: reps,
  defaultRestSec: rest,
  isCustom: false,
  createdAt: SEED_TS,
  updatedAt: SEED_TS,
  ...extra,
}));

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  quads: "Quads",
  hamstrings: "Hamstrings",
  calves: "Calves",
  biceps: "Biceps",
  triceps: "Triceps",
  abs: "Abs",
  glutes: "Glutes",
  full_body: "Full body",
  cardio: "Cardio",
};

const ex = (...slugs: string[]) => slugs.map((s) => `ex_${s}`);

/** Default weekly split exactly as requested (Mon → Sun). */
export const DEFAULT_SPLIT_DAYS: SplitDay[] = [
  { day: 1, title: "Chest + Triceps", muscleGroups: ["chest", "triceps"], isRest: false, exerciseIds: ex("bench_press", "incline_db_press", "chest_fly", "cable_crossover", "triceps_pushdown", "overhead_triceps_ext") },
  { day: 2, title: "Back + Biceps + Abs", muscleGroups: ["back", "biceps", "abs"], isRest: false, exerciseIds: ex("lat_pulldown", "seated_cable_row", "single_arm_db_row", "face_pulls", "bicep_curls", "hammer_curls", "planks", "leg_raises") },
  { day: 3, title: "Quads + Hamstrings + Calves", muscleGroups: ["quads", "hamstrings", "calves"], isRest: false, exerciseIds: ex("squats", "leg_press", "leg_extensions", "leg_curls", "romanian_deadlift", "calf_raises") },
  { day: 4, title: "Shoulders + Arms + Abs", muscleGroups: ["shoulders", "biceps", "triceps", "abs"], isRest: false, exerciseIds: ex("shoulder_press", "lateral_raises", "rear_delt_fly", "front_raises", "incline_curls", "skull_crushers", "crunches", "reverse_crunches") },
  { day: 5, title: "Complete Rest", muscleGroups: [], isRest: true, exerciseIds: [] },
  { day: 6, title: "Chest + Back + Shoulders", muscleGroups: ["chest", "back", "shoulders"], isRest: false, exerciseIds: ex("machine_chest_press", "push_ups", "barbell_row", "pull_ups", "arnold_press", "lateral_raises") },
  { day: 0, title: "Legs + Arms", muscleGroups: ["quads", "hamstrings", "glutes", "biceps", "triceps"], isRest: false, exerciseIds: ex("leg_press", "walking_lunges", "hip_thrust", "leg_curls", "bicep_curls", "triceps_pushdown") },
];

export const DEFAULT_SPLIT: WorkoutSplit = {
  id: "split_default",
  name: "Tanren default split",
  days: DEFAULT_SPLIT_DAYS,
  isActive: true,
  createdAt: SEED_TS,
  updatedAt: SEED_TS,
};

export const WARMUP_GUIDE = [
  "5 min easy cardio (brisk walk, bike) to raise core temperature.",
  "Dynamic mobility for the day's joints: arm circles, band pull-aparts (upper), leg swings, bodyweight squats (lower).",
  "Ramp-up sets: 2 light sets of your first exercise at ~40% and ~70% of working weight.",
];

export const RECOVERY_GUIDE = [
  "Aim for 7–9 hours of sleep — recovery and fat loss both suffer when you're short.",
  "Hit your protein target and spread it across 3–5 meals.",
  "Rest day = active recovery: a 20–40 min walk, light stretching or yoga.",
  "Sharp joint pain is a stop signal; muscle soreness (DOMS) is normal for 24–72 h.",
  "Deload every 6–8 weeks (reduce volume ~40%) if strength stalls or fatigue builds.",
];

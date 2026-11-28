/**
 * Exercise demo GIFs — stored locally in /public/exercises/<exercise-id>.gif and served by the
 * app itself. No API or CDN is used at runtime.
 *
 * Originally from ExerciseGymGifsDB (https://github.com/JahelCuadrado/ExerciseGymGifsDB, v1.1.0);
 * `path` below is the source file, used only by `npm run gifs` to (re)download them.
 * That repo states the GIFs "belong to their respective authors" — personal use only; don't
 * publish this app or its repo publicly with these files inside.
 */

export const GIF_DIR = "/exercises";
export const MEDIA_CACHE = "cut100-media-v1";

/** Tanren exercise id → source GIF path. `approx` = closest available movement. */
export const EXERCISE_GIFS: Record<string, { path: string; approx?: boolean }> = {
  ex_bench_press: { path: "pectorals/barbell-bench-press" },
  ex_incline_db_press: { path: "pectorals/dumbbell-incline-bench-press" },
  ex_chest_fly: { path: "pectorals/dumbbell-fly" },
  ex_cable_crossover: { path: "pectorals/cable-standing-up-straight-crossovers", approx: true },
  ex_push_ups: { path: "pectorals/push-up" },
  ex_machine_chest_press: { path: "pectorals/lever-chest-press" },
  ex_lat_pulldown: { path: "lats/cable-lat-pulldown-full-range-of-motion", approx: true },
  ex_seated_cable_row: { path: "upper-back/cable-seated-row" },
  ex_barbell_row: { path: "upper-back/barbell-bent-over-row" },
  ex_single_arm_db_row: { path: "upper-back/dumbbell-one-arm-bent-over-row" },
  ex_face_pulls: { path: "delts/cable-standing-cross-over-high-reverse-fly", approx: true },
  ex_pull_ups: { path: "lats/pull-up" },
  ex_shoulder_press: { path: "delts/dumbbell-seated-shoulder-press" },
  ex_lateral_raises: { path: "delts/dumbbell-lateral-raise" },
  ex_rear_delt_fly: { path: "delts/dumbbell-rear-fly" },
  ex_front_raises: { path: "delts/dumbbell-front-raise" },
  ex_arnold_press: { path: "delts/dumbbell-arnold-press" },
  ex_squats: { path: "glutes/barbell-full-squat" },
  ex_leg_press: { path: "glutes/sled-45-leg-press" },
  ex_leg_extensions: { path: "quads/lever-leg-extension" },
  ex_leg_curls: { path: "hamstrings/lever-lying-leg-curl" },
  ex_romanian_deadlift: { path: "glutes/barbell-romanian-deadlift" },
  ex_calf_raises: { path: "calves/lever-standing-calf-raise" },
  ex_walking_lunges: { path: "glutes/dumbbell-lunge" },
  ex_hip_thrust: { path: "glutes/barbell-glute-bridge", approx: true },
  ex_bicep_curls: { path: "biceps/dumbbell-biceps-curl" },
  ex_hammer_curls: { path: "biceps/dumbbell-hammer-curl" },
  ex_incline_curls: { path: "biceps/dumbbell-incline-curl" },
  ex_triceps_pushdown: { path: "triceps/cable-pushdown-with-rope-attachment" },
  ex_overhead_triceps_ext: { path: "triceps/dumbbell-seated-triceps-extension" },
  ex_skull_crushers: { path: "triceps/barbell-lying-triceps-extension" },
  ex_dips: { path: "triceps/triceps-dip" },
  ex_crunches: { path: "abs/crunch-floor" },
  ex_reverse_crunches: { path: "abs/reverse-crunch" },
  ex_planks: { path: "abs/weighted-front-plank" },
  ex_leg_raises: { path: "abs/hanging-leg-raise" },
  ex_cable_crunch: { path: "abs/cable-kneeling-crunch" },
  ex_treadmill_walk: { path: "cardio/walking-on-incline-treadmill" },
  ex_cycling: { path: "cardio/stationary-bike-walk" },
  ex_deadlift: { path: "glutes/barbell-deadlift" },
  ex_incline_bb_press: { path: "pectorals/barbell-incline-bench-press" },
  ex_pec_deck: { path: "pectorals/lever-seated-fly" },
  ex_db_pullover: { path: "pectorals/dumbbell-pullover" },
  ex_close_grip_bench: { path: "triceps/barbell-close-grip-bench-press" },
  ex_tbar_row: { path: "upper-back/lever-t-bar-row" },
  ex_chest_supported_row: { path: "upper-back/lever-seated-row" },
  ex_shrugs: { path: "traps/dumbbell-shrug" },
  ex_upright_row: { path: "delts/barbell-upright-row" },
  ex_bulgarian_split_squat: { path: "quads/dumbbell-single-leg-split-squat" },
  ex_goblet_squat: { path: "quads/dumbbell-goblet-squat" },
  ex_kettlebell_swing: { path: "glutes/kettlebell-swing" },
  ex_seated_calf_raise: { path: "calves/lever-seated-calf-raise" },
  ex_preacher_curl: { path: "biceps/barbell-preacher-curl" },
  ex_concentration_curl: { path: "biceps/dumbbell-concentration-curl" },
  ex_triceps_kickback: { path: "triceps/dumbbell-kickback" },
  ex_russian_twist: { path: "abs/russian-twist" },
  ex_bicycle_crunch: { path: "abs/air-bike", approx: true },
  ex_mountain_climbers: { path: "cardio/mountain-climber" },
  ex_burpees: { path: "cardio/burpee" },
  ex_jump_rope: { path: "cardio/jump-rope" },
  ex_elliptical: { path: "cardio/walk-elliptical-cross-trainer" },
};

export function gifUrl(exerciseId: string): string | null {
  return EXERCISE_GIFS[exerciseId] ? `${GIF_DIR}/${exerciseId}.gif` : null;
}

export function allGifUrls(): string[] {
  return Object.keys(EXERCISE_GIFS).map((id) => `${GIF_DIR}/${id}.gif`);
}

/** How the white-background GIFs are presented on the dark UI. */
export type GifStyle = "spotlight" | "studio" | "dark";

export const GIF_STYLES: Array<{ key: GifStyle; name: string; desc: string }> = [
  { key: "spotlight", name: "Spotlight", desc: "Soft light-grey stage with a vignette; the white background melts into it. Premium, Apple Fitness-like." },
  { key: "studio", name: "Studio", desc: "Clean bright tile, exactly as the GIF was made. Highest clarity in a bright gym." },
  { key: "dark", name: "Dark mode", desc: "Colours inverted so the background turns black and blends with the app. Most immersive, figure tones shift slightly." },
];

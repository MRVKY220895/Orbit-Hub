import type { CatalogExercise, WorkoutPlan } from './types';

export const FREE_EXERCISE_DB_RAW_URL =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
export const FREE_EXERCISE_IMG_BASE =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';
const FULL_CATALOG_CACHE_KEY = 'orbit_free_exercise_db_v1';

const RAW_CORE: Array<{
  id: string;
  n: string;
  f: string;
  lv: string;
  m: string;
  eq: string;
  pm: string[];
  sm: string[];
  cat: string;
  inst: string[];
}> = [
  { id: 'Barbell_Bench_Press_-_Medium_Grip', n: 'Barbell Bench Press - Medium Grip', f: 'push', lv: 'beginner', m: 'compound', eq: 'barbell', pm: ['chest'], sm: ['shoulders', 'triceps'], cat: 'strength', inst: ['Lie back on a flat bench using a medium grip and hold the bar straight over chest with arms locked.', 'Breathe in and lower slowly until the bar touches middle chest.', 'Press back up squeezing your chest at the top.'] },
  { id: 'Incline_Dumbbell_Press', n: 'Incline Dumbbell Press', f: 'push', lv: 'beginner', m: 'compound', eq: 'dumbbell', pm: ['chest'], sm: ['shoulders', 'triceps'], cat: 'strength', inst: ['Lie back on an incline bench holding dumbbells at shoulder width with palms forward.', 'Lower dumbbells smoothly to upper chest.', 'Press upward to full extension focusing on upper chest.'] },
  { id: 'Dumbbell_Flyes', n: 'Dumbbell Flyes', f: 'push', lv: 'beginner', m: 'isolation', eq: 'dumbbell', pm: ['chest'], sm: [], cat: 'strength', inst: ['Hold dumbbells over chest with a slight bend in elbows.', 'Open arms out in a wide arc until chest stretches.', 'Bring dumbbells back together in the same arc.'] },
  { id: 'Pushups', n: 'Pushups', f: 'push', lv: 'beginner', m: 'compound', eq: 'body only', pm: ['chest'], sm: ['shoulders', 'triceps'], cat: 'strength', inst: ['Place hands slightly wider than shoulders holding a rigid plank.', 'Lower chest close to the floor.', 'Press powerfully back up squeezing chest.'] },
  { id: 'Cable_Crossover', n: 'Cable Crossover', f: 'push', lv: 'beginner', m: 'isolation', eq: 'cable', pm: ['chest'], sm: ['shoulders'], cat: 'strength', inst: ['Set high pulleys, step forward with slight torso lean.', 'Pull handles together in front of chest in a wide arc.', 'Return slowly keeping elbows softly bent.'] },
  { id: 'Dips_-_Chest_Version', n: 'Dips - Chest Version', f: 'push', lv: 'intermediate', m: 'compound', eq: 'other', pm: ['chest'], sm: ['shoulders', 'triceps'], cat: 'strength', inst: ['Support body above parallel bars leaning torso ~30 degrees forward.', 'Lower until mild stretch in chest.', 'Press back up locking arms.'] },
  { id: 'Barbell_Shoulder_Press', n: 'Barbell Shoulder Press', f: 'push', lv: 'intermediate', m: 'compound', eq: 'barbell', pm: ['shoulders'], sm: ['chest', 'triceps'], cat: 'strength', inst: ['Grip barbell slightly wider than shoulders at clavicle height.', 'Brace core and press straight overhead.', 'Lower smoothly back to upper shoulders.'] },
  { id: 'Side_Lateral_Raise', n: 'Side Lateral Raise', f: 'push', lv: 'beginner', m: 'isolation', eq: 'dumbbell', pm: ['shoulders'], sm: [], cat: 'strength', inst: ['Stand holding dumbbells at sides with palms inward.', 'Raise arms out sideways to shoulder height without swinging torso.', 'Lower slowly under control.'] },
  { id: 'Arnold_Dumbbell_Press', n: 'Arnold Dumbbell Press', f: 'push', lv: 'intermediate', m: 'compound', eq: 'dumbbell', pm: ['shoulders'], sm: ['triceps'], cat: 'strength', inst: ['Hold dumbbells in front of shoulders with palms facing you.', 'Press overhead while rotating palms forward.', 'Reverse the rotation smoothly on the way down.'] },
  { id: 'Face_Pull', n: 'Face Pull', f: 'pull', lv: 'intermediate', m: 'compound', eq: 'cable', pm: ['shoulders'], sm: ['middle back'], cat: 'strength', inst: ['Pull rope attachment toward your forehead separating hands at end range.', 'Keep upper arms parallel to floor and squeeze rear delts.'] },
  { id: 'Reverse_Flyes', n: 'Reverse Flyes', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'dumbbell', pm: ['shoulders'], sm: [], cat: 'strength', inst: ['Lie chest-down on incline bench gripping light dumbbells.', 'Sweep arms outward squeezing shoulder blades together.', 'Lower slowly.'] },
  { id: 'Triceps_Pushdown', n: 'Triceps Pushdown', f: 'push', lv: 'beginner', m: 'isolation', eq: 'cable', pm: ['triceps'], sm: [], cat: 'strength', inst: ['Pin upper arms beside your torso gripping high cable attachment.', 'Extend forearms down to thighs squeezing triceps.', 'Return smoothly stopping at ~90 degrees.'] },
  { id: 'Dips_-_Triceps_Version', n: 'Dips - Triceps Version', f: 'push', lv: 'beginner', m: 'compound', eq: 'body only', pm: ['triceps'], sm: ['chest', 'shoulders'], cat: 'strength', inst: ['Keep torso upright between parallel bars with elbows tucked.', 'Lower until 90 degrees at elbows.', 'Drive back up through triceps.'] },
  { id: 'EZ-Bar_Skullcrusher', n: 'EZ-Bar Skullcrusher', f: 'push', lv: 'beginner', m: 'isolation', eq: 'e-z curl bar', pm: ['triceps'], sm: ['forearms'], cat: 'strength', inst: ['Lie on flat bench holding EZ bar overhead.', 'Keep elbows fixed pointing up as bar lowers toward forehead.', 'Extend triceps back to lockout.'] },
  { id: 'Cable_Rope_Overhead_Triceps_Extension', n: 'Cable Rope Overhead Triceps Extension', f: 'push', lv: 'beginner', m: 'isolation', eq: 'cable', pm: ['triceps'], sm: [], cat: 'strength', inst: ['Hold rope overhead with elbows narrow.', 'Lower rope behind head for a deep triceps stretch.', 'Extend forearms upward.'] },
  { id: 'Wide-Grip_Lat_Pulldown', n: 'Wide-Grip Lat Pulldown', f: 'pull', lv: 'beginner', m: 'compound', eq: 'cable', pm: ['lats'], sm: ['biceps', 'middle back', 'shoulders'], cat: 'strength', inst: ['Grab wide bar overhand and lock knees under pad.', 'Pull bar toward upper chest driving elbows down.', 'Control back up to full lat stretch.'] },
  { id: 'Pullups', n: 'Pullups', f: 'pull', lv: 'beginner', m: 'compound', eq: 'body only', pm: ['lats'], sm: ['biceps', 'middle back'], cat: 'strength', inst: ['Hang from bar wider than shoulder width.', 'Pull upper chest toward bar driving elbows down and back.', 'Lower smoothly to full hang.'] },
  { id: 'Seated_Cable_Rows', n: 'Seated Cable Rows', f: 'pull', lv: 'beginner', m: 'compound', eq: 'cable', pm: ['middle back'], sm: ['biceps', 'lats', 'shoulders'], cat: 'strength', inst: ['Sit tall with knees softly bent gripping V-bar.', 'Row handles to abdomen squeezing shoulder blades together.', 'Extend arms forward smoothly.'] },
  { id: 'Bent_Over_Barbell_Row', n: 'Bent Over Barbell Row', f: 'pull', lv: 'beginner', m: 'compound', eq: 'barbell', pm: ['middle back'], sm: ['biceps', 'lats', 'shoulders'], cat: 'strength', inst: ['Hinge torso forward ~45 degrees with flat back.', 'Row barbell into lower ribs squeezing lats.', 'Lower slowly to full arm hang.'] },
  { id: 'One-Arm_Dumbbell_Row', n: 'One-Arm Dumbbell Row', f: 'pull', lv: 'beginner', m: 'compound', eq: 'dumbbell', pm: ['middle back'], sm: ['biceps', 'lats', 'shoulders'], cat: 'strength', inst: ['Brace one knee and hand on bench with flat back.', 'Pull dumbbell toward hip with elbow close to body.', 'Lower slowly.'] },
  { id: 'Dumbbell_Bicep_Curl', n: 'Dumbbell Bicep Curl', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'dumbbell', pm: ['biceps'], sm: ['forearms'], cat: 'strength', inst: ['Stand upright holding dumbbells palms forward.', 'Keep elbows fixed at sides and curl to shoulder height.', 'Lower slowly.'] },
  { id: 'Hammer_Curls', n: 'Hammer Curls', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'dumbbell', pm: ['biceps'], sm: [], cat: 'strength', inst: ['Hold dumbbells with neutral palms-in grip.', 'Curl upward keeping elbows pinned.', 'Lower under control.'] },
  { id: 'Barbell_Curl', n: 'Barbell Curl', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'barbell', pm: ['biceps'], sm: ['forearms'], cat: 'strength', inst: ['Grip barbell underhand shoulder-width.', 'Curl bar up without swinging hips.', 'Lower smoothly.'] },
  { id: 'Preacher_Curl', n: 'Preacher Curl', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'barbell', pm: ['biceps'], sm: [], cat: 'strength', inst: ['Rest upper arms flush on preacher pad.', 'Lower bar carefully to near-extension.', 'Curl upward squeezing biceps.'] },
  { id: 'Barbell_Squat', n: 'Barbell Squat', f: 'push', lv: 'beginner', m: 'compound', eq: 'barbell', pm: ['quadriceps'], sm: ['calves', 'glutes', 'hamstrings', 'lower back'], cat: 'strength', inst: ['Set bar across upper back, brace core and step into shoulder-width stance.', 'Squat smoothly until thighs reach parallel.', 'Drive through mid-foot back to standing.'] },
  { id: 'Romanian_Deadlift', n: 'Romanian Deadlift', f: 'pull', lv: 'intermediate', m: 'compound', eq: 'barbell', pm: ['hamstrings'], sm: ['calves', 'glutes', 'lower back'], cat: 'strength', inst: ['Keep knees softly unlocked and bar hugging thighs.', 'Push hips backward until strong hamstring stretch.', 'Drive hips forward powerfully.'] },
  { id: 'Barbell_Deadlift', n: 'Barbell Deadlift', f: 'pull', lv: 'intermediate', m: 'compound', eq: 'barbell', pm: ['glutes', 'hamstrings', 'quadriceps'], sm: ['calves', 'forearms', 'lats', 'lower back', 'middle back', 'traps'], cat: 'strength', inst: ['Stand mid-foot under bar, grip outside legs, flatten back.', 'Push floor away while keeping bar close.', 'Lock hips and shoulders upright.'] },
  { id: 'Leg_Press', n: 'Leg Press', f: 'push', lv: 'beginner', m: 'compound', eq: 'machine', pm: ['quadriceps'], sm: ['calves', 'glutes', 'hamstrings'], cat: 'strength', inst: ['Place feet shoulder-width on sled.', 'Lower sled smoothly to 90 degrees knee bend.', 'Press upward leaving knees softly unlocked.'] },
  { id: 'Leg_Extensions', n: 'Leg Extensions', f: 'push', lv: 'beginner', m: 'isolation', eq: 'machine', pm: ['quadriceps'], sm: [], cat: 'strength', inst: ['Align knees with machine pivot pad over lower shins.', 'Extend legs fully squeezing quads.', 'Lower under control.'] },
  { id: 'Lying_Leg_Curls', n: 'Lying Leg Curls', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'machine', pm: ['hamstrings'], sm: [], cat: 'strength', inst: ['Lie prone with pad just above heels.', 'Curl legs smoothly toward glutes keeping hips down.', 'Lower slowly.'] },
  { id: 'Barbell_Walking_Lunge', n: 'Barbell Walking Lunge', f: 'push', lv: 'beginner', m: 'compound', eq: 'barbell', pm: ['quadriceps'], sm: ['calves', 'glutes', 'hamstrings'], cat: 'strength', inst: ['Support bar on upper back, step forward lowering back knee near floor.', 'Drive through front heel into next stride.'] },
  { id: 'Barbell_Hip_Thrust', n: 'Barbell Hip Thrust', f: 'push', lv: 'intermediate', m: 'compound', eq: 'barbell', pm: ['glutes'], sm: ['calves', 'hamstrings'], cat: 'powerlifting', inst: ['Rest upper back on bench with barbell padded over hips.', 'Drive through heels to full hip lockout squeezing glutes.', 'Lower smoothly.'] },
  { id: 'Standing_Calf_Raises', n: 'Standing Calf Raises', f: 'push', lv: 'beginner', m: 'isolation', eq: 'machine', pm: ['calves'], sm: [], cat: 'strength', inst: ['Stand on balls of feet under pads.', 'Raise heels as high as possible holding 1s.', 'Lower heels into deep bottom stretch.'] },
  { id: 'Hanging_Leg_Raise', n: 'Hanging Leg Raise', f: 'pull', lv: 'expert', m: 'isolation', eq: 'body only', pm: ['abdominals'], sm: [], cat: 'strength', inst: ['Hang straight from pull-up bar.', 'Raise straight legs to 90+ degrees without swinging.', 'Lower slowly.'] },
  { id: 'Plank', n: 'Plank', f: 'static', lv: 'beginner', m: 'isolation', eq: 'body only', pm: ['abdominals'], sm: [], cat: 'strength', inst: ['Support weight on forearms and toes keeping straight rigid torso alignment.', 'Brace abs and glutes steadily.'] },
  { id: 'Cable_Crunch', n: 'Cable Crunch', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'cable', pm: ['abdominals'], sm: [], cat: 'strength', inst: ['Kneel below pulley holding rope beside head.', 'Curl ribs toward pelvis squeezing abs.', 'Return smoothly.'] },
  { id: 'Ab_Roller', n: 'Ab Roller', f: 'pull', lv: 'intermediate', m: 'compound', eq: 'other', pm: ['abdominals'], sm: ['shoulders'], cat: 'strength', inst: ['Kneel gripping ab wheel handles.', 'Roll forward keeping spine braced neutral.', 'Pull back using abdominals.'] },
  { id: 'Hyperextensions_Back_Extensions', n: 'Hyperextensions (Back Extensions)', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'other', pm: ['lower back'], sm: ['glutes', 'hamstrings'], cat: 'strength', inst: ['Secure ankles on bench and hinge cleanly at waist.', 'Extend torso back inline using glutes and spinal erectors.'] },
  { id: 'Farmers_Walk', n: "Farmer's Walk", f: 'static', lv: 'intermediate', m: 'compound', eq: 'other', pm: ['forearms'], sm: ['abdominals', 'glutes', 'hamstrings', 'lower back', 'quadriceps', 'traps'], cat: 'strongman', inst: ['Grip heavy implements tall, pull shoulders back and walk briskly with tight core.'] },
  { id: 'Barbell_Shrug', n: 'Barbell Shrug', f: 'pull', lv: 'beginner', m: 'isolation', eq: 'barbell', pm: ['traps'], sm: [], cat: 'strength', inst: ['Hold barbell in front of thighs.', 'Elevate shoulders straight toward ears, pause 1s, lower cleanly.'] },
  { id: 'Running_Treadmill', n: 'Running, Treadmill', f: 'push', lv: 'beginner', m: 'compound', eq: 'machine', pm: ['quadriceps'], sm: ['calves', 'glutes', 'hamstrings'], cat: 'cardio', inst: ['Maintain tall posture with relaxed midfoot stride on treadmill.'] },
  { id: '90_90_Hamstring', n: '90/90 Hamstring', f: 'push', lv: 'beginner', m: 'isolation', eq: 'body only', pm: ['hamstrings'], sm: ['calves'], cat: 'stretching', inst: ['Lie supine holding hip/knee at 90 degrees and extend leg upward smoothly.'] },
];

export const CORE_EXERCISES: CatalogExercise[] = RAW_CORE.map((r) => ({
  id: r.id,
  name: r.n,
  force: r.f,
  level: r.lv,
  mechanic: r.m,
  equipment: r.eq,
  primaryMuscles: r.pm,
  secondaryMuscles: r.sm,
  category: r.cat,
  instructions: r.inst,
}));

export const DEFAULT_EXERCISE_URLS: Record<string, string> = {
  'Barbell_Bench_Press_-_Medium_Grip': 'https://youtube.com/watch?v=rT7DgCr-3pg',
  Barbell_Squat: 'https://youtube.com/watch?v=ultWZbUMPL8',
  'Wide-Grip_Lat_Pulldown': 'https://youtube.com/watch?v=CAwf7n6Luuc',
};

const NAME_ALIASES: Record<string, string> = {
  'bench press': 'Barbell_Bench_Press_-_Medium_Grip',
  'incline dumbbell press': 'Incline_Dumbbell_Press',
  'overhead shoulder press': 'Barbell_Shoulder_Press',
  'shoulder press': 'Barbell_Shoulder_Press',
  'lateral raises': 'Side_Lateral_Raise',
  'tricep rope pushdown': 'Triceps_Pushdown',
  'tricep pushdown': 'Triceps_Pushdown',
  'lat pulldown / pull-ups': 'Wide-Grip_Lat_Pulldown',
  'lat pulldown': 'Wide-Grip_Lat_Pulldown',
  'pull-ups': 'Pullups',
  'seated cable row': 'Seated_Cable_Rows',
  'face pulls': 'Face_Pull',
  'dumbbell bicep curls': 'Dumbbell_Bicep_Curl',
  'bicep curls': 'Dumbbell_Bicep_Curl',
  'barbell / goblet squats': 'Barbell_Squat',
  squats: 'Barbell_Squat',
  squat: 'Barbell_Squat',
  'romanian deadlift': 'Romanian_Deadlift',
  deadlift: 'Barbell_Deadlift',
  'walking lunges': 'Barbell_Walking_Lunge',
  'plank hold': 'Plank',
  plank: 'Plank',
};

export function getCatalogImageUrl(catalogId: string, frame: 0 | 1): string {
  return `${FREE_EXERCISE_IMG_BASE}/${catalogId}/${frame}.jpg`;
}

export function getCachedFullCatalog(): CatalogExercise[] | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(FULL_CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length < 50) return null;
    return parsed as CatalogExercise[];
  } catch {
    return null;
  }
}

export async function fetchAndCacheFullExerciseCatalog(): Promise<CatalogExercise[]> {
  const res = await fetch(FREE_EXERCISE_DB_RAW_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const raw = (await res.json()) as Array<{
    id: string;
    name: string;
    force?: string | null;
    level?: string;
    mechanic?: string | null;
    equipment?: string | null;
    primaryMuscles?: string[];
    secondaryMuscles?: string[];
    category?: string;
    instructions?: string[];
  }>;
  if (!Array.isArray(raw)) throw new Error('Invalid exercise JSON');
  const normalized: CatalogExercise[] = raw
    .filter((item) => item && item.id && item.name)
    .map((item) => ({
      id: item.id,
      name: item.name,
      force: item.force || 'static',
      level: item.level || 'beginner',
      mechanic: item.mechanic || 'compound',
      equipment: item.equipment || 'other',
      primaryMuscles: Array.isArray(item.primaryMuscles) ? item.primaryMuscles : [],
      secondaryMuscles: Array.isArray(item.secondaryMuscles) ? item.secondaryMuscles : [],
      category: item.category || 'strength',
      instructions: Array.isArray(item.instructions) ? item.instructions : [],
    }));
  try {
    // Strip verbose instructions only if quota fails; try full first
    localStorage.setItem(FULL_CATALOG_CACHE_KEY, JSON.stringify(normalized));
  } catch {
    try {
      const compact = normalized.map((x) => ({
        ...x,
        instructions: x.instructions.slice(0, 2),
      }));
      localStorage.setItem(FULL_CATALOG_CACHE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota error; still return live fetched array
    }
  }
  return normalized;
}

export function matchCatalogExercise(
  catalog: CatalogExercise[],
  name: string,
  catalogId?: string
): CatalogExercise | undefined {
  if (catalogId) {
    const exact = catalog.find((e) => e.id === catalogId);
    if (exact) return exact;
  }
  const clean = (name || '').trim().toLowerCase();
  if (!clean) return undefined;
  const aliasId = NAME_ALIASES[clean];
  if (aliasId) {
    const aliased = catalog.find((e) => e.id === aliasId);
    if (aliased) return aliased;
  }
  const exactName = catalog.find((e) => e.name.toLowerCase() === clean);
  if (exactName) return exactName;
  const token = clean.split(/[/(-]/)[0].trim();
  if (token.length >= 4) {
    const partial = catalog.find((e) => e.name.toLowerCase().includes(token));
    if (partial) return partial;
  }
  return undefined;
}

export function getMotionKind(
  ex: Pick<CatalogExercise, 'id' | 'name'>
): 'bench' | 'squat' | 'pull' | 'curl' | 'legraise' | 'lateral' {
  const s = `${ex.id} ${ex.name}`.toLowerCase();
  if (/(bench|fly|pushup|crossover|dip)/.test(s)) return 'bench';
  if (/(squat|lunge|leg_press|leg press|calf|hip_thrust|hip thrust|deadlift|leg_ext|leg curl)/.test(s)) {
    return 'squat';
  }
  if (/(pulldown|pullup|pull-up|row|face_pull|face pull|shrug)/.test(s)) return 'pull';
  if (/(curl|tricep|skullcrusher|pushdown)/.test(s)) return 'curl';
  if (/(leg_raise|leg raise|crunch|plank|roller)/.test(s)) return 'legraise';
  return 'lateral';
}

export function toMuscleDisplayName(raw: string): string {
  const s = (raw || 'General').trim().toLowerCase();
  if (s === 'lats' || s === 'middle back' || s === 'lower back') return 'Back';
  if (s === 'quadriceps' || s === 'legs') return 'Quads';
  if (s === 'abdominals') return 'Core';
  if (s === 'shoulders' || s === 'rear delts') return 'Shoulders';
  if (s === 'traps') return 'Back';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function encodeSplitShareCode(plan: WorkoutPlan): string {
  const compact = {
    v: 1,
    n: plan.name,
    s: plan.shortName || plan.name.split(/[\s(]/)[0],
    d: plan.dayLabel,
    u: plan.refUrl || '',
    e: plan.exercises.map((ex) => ({
      n: ex.name,
      m: ex.muscleGroup,
      st: ex.targetSets,
      rp: ex.targetReps,
      rs: ex.restSec,
      cid: ex.catalogId || '',
      u: ex.refUrl || '',
    })),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `ORBIT-SPLIT:${btoa(bin)}`;
}

export function decodeSplitShareCode(raw: string): WorkoutPlan | null {
  const match = raw.match(/ORBIT-SPLIT:([A-Za-z0-9+/=]+)/);
  if (!match) return null;
  try {
    const bin = atob(match[1]);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      n?: string;
      s?: string;
      d?: string;
      u?: string;
      e?: Array<{
        n?: string;
        m?: string;
        st?: number;
        rp?: string;
        rs?: number;
        cid?: string;
        u?: string;
      }>;
    };
    if (!parsed?.n || !Array.isArray(parsed.e) || parsed.e.length === 0) return null;
    const nowId = `plan_${Date.now().toString(36)}`;
    return {
      id: nowId,
      name: String(parsed.n).slice(0, 80),
      shortName: parsed.s ? String(parsed.s).slice(0, 18) : undefined,
      dayLabel: parsed.d ? String(parsed.d).slice(0, 40) : 'Custom',
      refUrl: parsed.u || undefined,
      exercises: parsed.e.slice(0, 30).map((ex, idx) => ({
        id: `ex_${Date.now().toString(36)}_${idx}`,
        name: String(ex.n || 'Exercise').slice(0, 80),
        muscleGroup: String(ex.m || 'General').slice(0, 30),
        targetSets: Math.min(12, Math.max(1, Number(ex.st) || 3)),
        targetReps: String(ex.rp || '10').slice(0, 20),
        restSec: Math.min(300, Math.max(15, Number(ex.rs) || 90)),
        catalogId: ex.cid || undefined,
        refUrl: ex.u || undefined,
      })),
    };
  } catch {
    return null;
  }
}

export const COMMUNITY_SPLIT_PRESETS: Array<{
  id: string;
  author: string;
  title: string;
  shortName: string;
  refUrl?: string;
  plan: Omit<WorkoutPlan, 'id'>;
}> = [
  {
    id: 'preset_ppl',
    author: 'CoachArjun',
    title: 'PPL Hypertrophy (Scientific)',
    shortName: 'PPL',
    refUrl: 'https://youtube.com/watch?v=rT7DgCr-3pg',
    plan: {
      name: 'PPL Push Hypertrophy',
      shortName: 'Push+',
      dayLabel: 'Mon / Thu',
      exercises: [
        { id: 'cp1', name: 'Barbell Bench Press - Medium Grip', muscleGroup: 'Chest', targetSets: 4, targetReps: '6-8', restSec: 120, catalogId: 'Barbell_Bench_Press_-_Medium_Grip' },
        { id: 'cp2', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', targetSets: 3, targetReps: '10-12', restSec: 90, catalogId: 'Incline_Dumbbell_Press' },
        { id: 'cp3', name: 'Side Lateral Raise', muscleGroup: 'Shoulders', targetSets: 4, targetReps: '12-15', restSec: 60, catalogId: 'Side_Lateral_Raise' },
        { id: 'cp4', name: 'Triceps Pushdown', muscleGroup: 'Triceps', targetSets: 3, targetReps: '12-15', restSec: 60, catalogId: 'Triceps_Pushdown' },
      ],
    },
  },
  {
    id: 'preset_upper',
    author: 'OrbitCoach',
    title: 'Upper Body Strength Express (40m)',
    shortName: 'Upper',
    plan: {
      name: 'Upper Body Express',
      shortName: 'Upper',
      dayLabel: 'Tue / Fri',
      exercises: [
        { id: 'cu1', name: 'Wide-Grip Lat Pulldown', muscleGroup: 'Back', targetSets: 3, targetReps: '8-12', restSec: 90, catalogId: 'Wide-Grip_Lat_Pulldown' },
        { id: 'cu2', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', targetSets: 3, targetReps: '8-12', restSec: 90, catalogId: 'Incline_Dumbbell_Press' },
        { id: 'cu3', name: 'Seated Cable Rows', muscleGroup: 'Back', targetSets: 3, targetReps: '10-12', restSec: 75, catalogId: 'Seated_Cable_Rows' },
        { id: 'cu4', name: 'Face Pull', muscleGroup: 'Shoulders', targetSets: 3, targetReps: '15', restSec: 60, catalogId: 'Face_Pull' },
        { id: 'cu5', name: 'Dumbbell Bicep Curl', muscleGroup: 'Biceps', targetSets: 3, targetReps: '10-12', restSec: 60, catalogId: 'Dumbbell_Bicep_Curl' },
      ],
    },
  },
];

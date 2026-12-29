import type { EncryptedVaultBlob } from '../../core/vaultCrypto';
import type { ReminderToneId } from '../../core/types';

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskWorkspace = 'personal' | 'work';
export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface TaskSubItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  workspace: TaskWorkspace;
  status: TaskStatus;
  priority: TaskPriority;
  /** YYYY-MM-DD */
  dueDate?: string;
  /** HH:mm */
  dueTime?: string;
  tags: string[];
  subtasks: TaskSubItem[];
  recurring?: TaskRecurrence;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  deletedAt?: string;
}

export type VaultCategory = 'passwords' | 'banking' | 'identity' | 'address' | 'work' | 'other';

export interface VaultAttachment {
  id: string;
  name: string;
  mimeType: string;
  /** Data URL encrypted inside the AES-256-GCM vault blob */
  dataUrl: string;
  sizeBytes: number;
}

export interface VaultField {
  id: string;
  label: string;
  value: string;
  /** Masked with dots until user clicks Reveal (still 1-click copyable!) */
  sensitive?: boolean;
}

export interface VaultCard {
  id: string;
  title: string;
  category: VaultCategory;
  fields: VaultField[];
  attachments?: VaultAttachment[];
  notes?: string;
  pinned?: boolean;
  updatedAt: string;
}

export interface VaultPlaintextData {
  version: number;
  cards: VaultCard[];
  updatedAt: string;
}

export interface NotePage {
  id: string;
  sectionId: string;
  title: string;
  /** Rich HTML content edited inside the OneNote-style canvas */
  contentHtml: string;
  tags: string[];
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteSection {
  id: string;
  name: string;
  color: string;
}

export interface FocusSessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  taskId?: string;
  taskTitle?: string;
  completedAt: string;
}

export type ReminderRepeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type ReminderCategory = 'personal' | 'work' | 'birthday' | 'bill' | 'health' | 'festival' | 'other';
export type ReminderIconType =
  | 'vacation'
  | 'dumbbell'
  | 'event'
  | 'goal'
  | 'birthday'
  | 'bill'
  | 'work'
  | 'festival'
  | 'shield'
  | 'bell';

export interface CalendarReminder {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** Optional YYYY-MM-DD end date for multi-day highlights (e.g., trips) */
  endDate?: string;
  /** Optional HH:mm */
  time?: string;
  repeat: ReminderRepeat;
  category: ReminderCategory;
  icon?: ReminderIconType;
  sourceType?:
    | 'trip'
    | 'event'
    | 'gym'
    | 'goal'
    | 'insurance'
    | 'bill'
    | 'sip'
    | 'loan'
    | 'festival'
    | 'manual';
  sourceId?: string;
  /** Alert tone to play when this reminder fires */
  tone?: ReminderToneId;
  /** Optional Scheduled WhatsApp message */
  whatsappPhone?: string;
  whatsappMessage?: string;
  whatsappAutoOpen?: boolean;
  /** Optional compressed photo/invite image attached to this agenda item */
  photoDataUrl?: string;
  notes?: string;
  done?: boolean;
  /** Tracks which YYYY-MM-DD occurrences were checked off for repeating reminders */
  completedDates?: string[];
  createdAt: string;
}

export type GoalHorizon = 'short' | 'long';
export type GoalCategory = 'career' | 'finance' | 'health' | 'travel' | 'personal' | 'learning';

export interface GoalMilestone {
  id: string;
  text: string;
  done: boolean;
}

export interface LifeGoal {
  id: string;
  title: string;
  horizon: GoalHorizon;
  category: GoalCategory;
  targetDate?: string;
  /** Optional measurable target (e.g., 15 / 50 km, 4 / 12 books) */
  currentValue?: number;
  targetValue?: number;
  unit?: string;
  progressPct: number; // 0..100
  milestones: GoalMilestone[];
  notes?: string;
  completed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PantryStockStatus =
  | 'need_to_check'
  | 'in_pantry'
  | 'out_of_stock'
  | 'running_low'
  | 'not_required';

export type GroceryCategory =
  | 'Food'
  | 'Non Food'
  | 'Produce'
  | 'Dairy & Eggs'
  | 'Grains & Staples'
  | 'Spices & Oils'
  | 'Snacks & Drinks'
  | 'Cleaning & Home'
  | 'Personal Care'
  | 'Other';

export type GroceryQtyUnit =
  | ''
  | 'kg'
  | 'g'
  | 'L'
  | 'ml'
  | 'nos'
  | 'pkt'
  | 'doz'
  | 'btl'
  | 'box'
  | 'bag';

export interface GroceryPantryItem {
  id: string;
  name: string;
  /** Formatted quantity string (e.g. "5 kg", "400 g", "6 nos", or "") */
  qty: string;
  /** Optional numeric quantity for unified quantified tracking */
  qtyValue?: number;
  /** Optional standardized unit (kg, g, L, ml, nos, pkt, doz, btl, box, bag) */
  qtyUnit?: GroceryQtyUnit;
  category: GroceryCategory;
  stockStatus: PantryStockStatus;
  /** YYYY-MM-DD date when pantry status was last checked */
  lastCheckedOn?: string;
  /** Checked off in cart while shopping */
  checked: boolean;
  estPrice?: number;
  link?: string;
  imageUrl?: string;
  notes?: string;
  updatedAt: string;
}

export interface WishlistItem {
  id: string;
  name: string;
  category: 'Tech & Gadgets' | 'Home & Appliance' | 'Fashion' | 'Travel & Gear' | 'Health & Fitness' | 'Gift' | 'Other';
  targetPrice: number;
  savedAmount?: number;
  priority: 'must' | 'nice' | 'dream';
  status: 'researching' | 'saving' | 'ready' | 'purchased';
  /** 'Personal' or a custom member name (e.g., Partner, Amma, Appa) */
  forPerson?: string;
  link?: string;
  imageUrl?: string;
  notes?: string;
  syncedToFinanceGoal?: boolean;
  updatedAt: string;
}

export type RecipeSourcePlatform =
  | 'instagram'
  | 'youtube'
  | 'tiktok'
  | 'blog'
  | 'pdf'
  | 'photo'
  | 'manual';

export type RecipeQtyUnit =
  | GroceryQtyUnit
  | 'tbsp'
  | 'tsp'
  | 'cup'
  | 'pinch'
  | 'clove'
  | 'sprig'
  | 'inch';

export interface RecipeIngredient {
  name: string;
  qty: string;
  qtyValue?: number;
  qtyUnit?: RecipeQtyUnit;
  /** False for "to taste", "as needed", etc., so serving scalers keep them intact */
  scalable?: boolean;
  /** Cooking phase heading (e.g., "For Boiling the Chickpeas", "For Tempering") */
  group?: string;
  /** Inline substitute, optional tag, or prep note */
  note?: string;
}

export interface RecipeStepItem {
  /** Short bold 2–4 word action header (e.g., "Pressure-cook the chickpeas") */
  title?: string;
  text: string;
  timerMins?: number;
}

export interface RecipeCookLog {
  id: string;
  /** YYYY-MM-DD */
  cookedAt: string;
  rating?: number;
  tweaks?: string;
  /** Compressed JPEG data URL (<= ~80 KB) */
  photoDataUrl?: string;
  servingsMade?: number;
}

export interface RecipeItem {
  id: string;
  name: string;
  mealType: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Festive' | 'Drink / Dessert';
  diet: 'veg' | 'non-veg' | 'egg' | 'vegan';
  prepMins: number;
  cookMins?: number;
  servings: number;
  ingredients: RecipeIngredient[];
  steps: string;
  /** Optional structured steps with per-step countdown timer minutes */
  stepItems?: RecipeStepItem[];
  link?: string;
  imageUrl?: string;
  rating?: number;
  tags?: string[];
  cuisine?: string;
  summary?: string;
  servingNote?: string;
  sourcePlatform?: RecipeSourcePlatform;
  creatorHandle?: string;
  myTweaks?: string;
  cookCount?: number;
  lastCookedAt?: string;
  cookLogs?: RecipeCookLog[];
  activeShareRecipeId?: string;
  deletedAt?: string;
  updatedAt: string;
}

export type MealSlotKey = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealPlanEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  slot: MealSlotKey;
  kind: 'recipe' | 'leftover' | 'eat_out' | 'note';
  recipeId?: string;
  servings?: number;
  note?: string;
  cooked?: boolean;
  deletedAt?: string;
  updatedAt: string;
}

export interface MealPlanTemplateSlot {
  /** 0 (Mon) .. 6 (Sun) */
  dayOffset: number;
  slot: MealSlotKey;
  kind: MealPlanEntry['kind'];
  recipeId?: string;
  servings?: number;
  note?: string;
}

export interface MealPlanTemplate {
  id: string;
  name: string;
  slots: MealPlanTemplateSlot[];
  updatedAt: string;
}

export type MediaRecordType =
  | 'Started'
  | 'Progress'
  | 'Finished'
  | 'Re-read'
  | 'Re-watch'
  | 'Note';

export interface MediaRecordEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  type: MediaRecordType;
  note: string;
}

export interface WatchlistItem {
  id: string;
  title: string;
  kind: 'movie' | 'series' | 'anime' | 'documentary' | 'book';
  platform:
    | 'Netflix'
    | 'Prime Video'
    | 'JioHotstar'
    | 'YouTube'
    | 'Apple TV+'
    | 'Theater'
    | 'Physical'
    | 'Kindle'
    | 'Audible'
    | 'Kobo'
    | 'Other';
  status: 'want' | 'watching' | 'completed' | 'dropped';
  /** Book or Media author / director */
  author?: string;
  /** Physical/digital shelf format label */
  format?:
    | 'Paperback'
    | 'Hardcover'
    | 'E-Book'
    | 'Audiobook'
    | 'Blu-Ray'
    | '4K UHD'
    | 'DVD'
    | 'Series'
    | 'Anime'
    | 'Digital';
  /** Book total pages (drives 3D spine width & height) */
  pages?: number;
  /** Book pages read so far */
  pagesRead?: number;
  /** Movies / Series total watch hours (drives 3D spine width & height) */
  hours?: number;
  isbn?: string;
  language?: string;
  spineColor?: string;
  shelfOrder?: number;
  faceOut?: boolean;
  quote?: string;
  /** Multiple saved favourite quotes / lines I liked (quote mirrors quotes[0] for backward compatibility) */
  quotes?: string[];
  reCount?: number;
  /** YYYY-MM-DD started reading/watching */
  startDate?: string;
  /** YYYY-MM-DD finished reading/watching */
  completedDate?: string;
  /** Dated session / progress / re-read / note records */
  records?: MediaRecordEntry[];
  season?: number;
  episode?: number;
  rating?: number;
  tmdbId?: number;
  tmdbRating?: number;
  releaseYear?: string;
  posterUrl?: string;
  backdropUrl?: string;
  overview?: string;
  genre?: string;
  link?: string;
  recommendedBy?: string;
  review?: string;
  watchedDate?: string;
  notes?: string;
  updatedAt: string;
}

export interface ReusableChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ReusableChecklist {
  id: string;
  title: string;
  category: 'Home' | 'Travel' | 'Work' | 'Vehicle' | 'Routine' | 'Other';
  items: ReusableChecklistItem[];
  updatedAt: string;
}

export interface JournalEntry {
  /** YYYY-MM-DD */
  date: string;
  mood: 'great' | 'calm' | 'okay' | 'stressed' | 'low';
  energy: number; // 1..5
  gratitude: string[];
  reflection: string;
  tomorrowPriority?: string;
  tags: string[];
  updatedAt: string;
}

export interface ExternalCalendarFeed {
  id: string;
  name: string;
  color: string;
  /** Stored only for desktop/proxy live refresh; omitted for local .ics file imports */
  feedUrl?: string;
  enabled: boolean;
  lastSyncedAt?: string;
}

export interface ExternalCalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate?: string;
  startTime?: string; // HH:mm
  endTime?: string;
  location?: string;
  allDay?: boolean;
}

export type VisionBoardRatio = '916' | '45' | 'a4' | '169';
export type VisionBoardPreset = 'scrapbook' | 'editorial' | 'freeform';
export type VisionBoardStampMode = 'bold' | 'editorial' | 'glass' | 'off';
export type VisionItemFrame = 'cream' | 'polaroid' | 'none';
export type VisionItemFilter = 'natural' | 'warm' | 'soft' | 'bw';
export type VisionQuoteStyle = 'q-torn' | 'q-serif' | 'q-label' | 'q-tape' | 'q-stamp' | 'q-1111';

export interface VisionBoardConfig {
  ratio: VisionBoardRatio;
  preset: VisionBoardPreset;
  bgColor: string;
  stampText: string;
  stampMode: VisionBoardStampMode;
  stampSize: number;
  stampY: number;
  showPrintMarks: boolean;
}

export interface VisionBoardItem {
  id: string;
  imageDataUrl: string;
  caption: string;
  goalId?: string;
  category?: GoalCategory;
  createdAt: string;
  /** Optional Vision Studio collage placement fields (backward compatible) */
  kind?: 'photo' | 'quote' | 'sticker';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rotation?: number;
  zIndex?: number;
  frame?: VisionItemFrame;
  filter?: VisionItemFilter;
  radius?: number;
  qStyle?: VisionQuoteStyle;
  subText?: string;
  hiddenFromBoard?: boolean;
}

export interface CourseItem {
  id: string;
  title: string;
  provider: string;
  url?: string;
  totalModules: number;
  completedModules: number;
  targetDate?: string;
  notes?: string;
  updatedAt: string;
}

export interface TasksDatabase {
  version: number;
  tasks: TaskItem[];
  /** Calendar & recurring reminders */
  reminders?: CalendarReminder[];
  /** Read-only imported external calendars (.ics) */
  externalCalendars?: ExternalCalendarFeed[];
  externalEventsCache?: ExternalCalendarEvent[];
  /** Optional photo/image per YYYY-MM-DD calendar date (compressed JPEG data URL) */
  calendarImages?: Record<string, string>;
  /** Long-term & short-term life goals */
  goals?: LifeGoal[];
  /** Vision Board cards (compressed photo thumbnails & quote tiles) */
  visionItems?: VisionBoardItem[];
  /** Vision Board Studio canvas configuration (ratio, year stamp, paper bg, print marks) */
  visionBoardConfig?: VisionBoardConfig;
  /** Courses & learning progress tracker */
  courses?: CourseItem[];
  /** OneNote-style notebooks/sections and rich pages */
  noteSections?: NoteSection[];
  notePages?: NotePage[];
  /** Focus / Pomodoro daily logs & quick scratchpad */
  focusSessions?: FocusSessionLog[];
  dailyTop3Ids?: string[];
  scratchpad?: string;
  /** Short-term home grocery & pantry stock sticker-list */
  groceryItems?: GroceryPantryItem[];
  /** Saved reusable household Master Sheet baseline (default items & quantities) */
  groceryMasterItems?: GroceryPantryItem[];
  /** Active short-link ID synced with /shop.html#s=<id> */
  activeShareShopId?: string;
  /** Long-term things to buy wishlist */
  wishlistItems?: WishlistItem[];
  /** Custom members for Wishlist (in addition to 'Personal') */
  wishlistMembers?: string[];
  /** Home recipes & cooking */
  recipes?: RecipeItem[];
  /** Meal Planner schedule entries (YYYY-MM-DD × slot) */
  mealPlanEntries?: MealPlanEntry[];
  /** Reusable weekly meal templates */
  mealPlanTemplates?: MealPlanTemplate[];
  /** Optional creator handle shown on Instagram share cards & Cookbook PDF */
  creatorProfileHandle?: string;
  /** Reusable checklists (Travel Packing, Leaving Home, Routine, etc.) */
  reusableChecklists?: ReusableChecklist[];
  /** Movies, series & watchlist */
  watchlist?: WatchlistItem[];
  /** Daily journal entries */
  journalEntries?: JournalEntry[];
  /** AES-256-GCM encrypted personal details vault — only decryptable inside Orbit Hub */
  encryptedVault?: EncryptedVaultBlob;
  updatedAt: string;
}



export const ADMIN_EMAIL = 'vickykalam34@gmail.com';
export const ADMIN_DISPLAY_NAME = 'Vignesh R';
export const BUY_ME_COFFEE_URL = 'https://buymeacoffee.com/vickykalamg';

export type CommunityPostType = 'bug' | 'feature' | 'issue' | 'message';
export type CommunityPostStatus =
  | 'open'
  | 'investigating'
  | 'planned'
  | 'in_progress'
  | 'fixed'
  | 'wont_fix';

export interface CommunityComment {
  id: string;
  authorUid: string;
  authorName: string;
  isAdmin: boolean;
  isModerator?: boolean;
  text: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  type: CommunityPostType;
  title: string;
  body: string;
  module: string;
  platform: 'Windows' | 'macOS' | 'Web' | 'All';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status: CommunityPostStatus;
  scheduledRelease?: string;
  authorUid: string;
  authorName: string;
  authorIsAdmin: boolean;
  upvoterUids: string[];
  comments: CommunityComment[];
  createdAt: string;
  updatedAt: string;
}

export interface CommunityThread {
  id: string;
  title: string;
  topic: 'App Improvement' | 'General Chat' | 'Tips & Workflows' | 'Beta Testing' | 'Q&A';
  authorUid: string;
  authorName: string;
  authorRole: 'admin' | 'moderator' | 'member';
  locked?: boolean;
  messageCount: number;
  createdAt: string;
  lastMessageAt: string;
}

export interface ThreadMessage {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: 'admin' | 'moderator' | 'member';
  text: string;
  createdAt: string;
}

export interface CommunityRoleDoc {
  email: string;
  name?: string;
  role: 'admin' | 'moderator' | 'member';
  assignedBy: string;
  updatedAt: string;
}

export type CommunityShareKind = 'meal' | 'media' | 'trip' | 'template' | 'tip';

export interface CommunityShareMealPayload {
  name: string;
  mealType: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Festive' | 'Drink / Dessert';
  diet: 'veg' | 'non-veg' | 'egg' | 'vegan';
  prepMins?: number;
  cookMins?: number;
  servings: number;
  summary?: string;
  servingNote?: string;
  ingredients: Array<{ name: string; qty: string; unit?: string; group?: string; note?: string }>;
  stepItems?: Array<{ title?: string; text: string; timerMins?: number }>;
}

export interface CommunityShareMediaPayload {
  title: string;
  kind: 'movie' | 'series' | 'anime' | 'documentary' | 'book';
  author?: string;
  format?: string;
  pages?: number;
  hours?: number;
  rating?: number;
  posterUrl?: string;
  quote?: string;
  review?: string;
  spanLabel?: string;
}

export interface CommunityShareTripPayload {
  title: string;
  destination: string;
  numDays: number;
  budgetPerPerson?: string;
  stops: string[];
}

export interface CommunityShareTemplatePayload {
  name: string;
  itemCount: number;
  groups: Array<{ name: string; count: number }>;
  items: Array<{ name: string; qty: string; category: string }>;
}

export interface CommunityShare {
  id: string;
  kind: CommunityShareKind;
  title: string;
  body: string;
  authorUid: string;
  authorName: string;
  authorIsAdmin: boolean;
  likerUids: string[];
  unlikerUids: string[];
  saverUids: string[];
  commentCount: number;
  mealPayload?: CommunityShareMealPayload;
  mediaPayload?: CommunityShareMediaPayload;
  tripPayload?: CommunityShareTripPayload;
  templatePayload?: CommunityShareTemplatePayload;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityShareComment {
  id: string;
  authorUid: string;
  authorName: string;
  isAdmin: boolean;
  text: string;
  createdAt: string;
}

export interface GameSuggestion {
  id: string;
  title: string;
  category: string;
  authorUid: string;
  authorName: string;
  likerUids: string[];
  unlikerUids: string[];
  createdAt: string;
  updatedAt: string;
}

export const SHARE_KIND_META: Record<CommunityShareKind, { label: string; cloneLabel: string }> = {
  meal: { label: 'Recipe', cloneLabel: 'Save recipe' },
  media: { label: 'Review', cloneLabel: 'Add to shelf' },
  trip: { label: 'Trip route', cloneLabel: 'Clone trip' },
  template: { label: 'Template', cloneLabel: 'Use template' },
  tip: { label: 'Tip', cloneLabel: 'Copy tip' },
};

export const STATUS_META: Record<CommunityPostStatus, { label: string; cls: string }> = {
  open: { label: 'Open', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
  investigating: { label: 'Investigating', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  planned: { label: 'Planned', cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
  in_progress: { label: 'In Progress', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  fixed: { label: 'Fixed / Shipped', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  wont_fix: { label: 'Closed', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

export const TYPE_META: Record<CommunityPostType, { label: string; cls: string }> = {
  bug: { label: 'Bug Report', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  feature: { label: 'Feature Request', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  issue: { label: 'Issue / Help', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  message: { label: 'Community Message', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
};

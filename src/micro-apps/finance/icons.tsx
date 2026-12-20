import React from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  Car,
  Clapperboard,
  Cloud,
  Coins,
  CreditCard,
  Droplets,
  Flame,
  Fuel,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  Landmark,
  Milk,
  Music,
  PiggyBank,
  Pill,
  Plane,
  RotateCcw,
  Salad,
  Shield,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Tv,
  Utensils,
  Wallet,
  Wheat,
  Wifi,
  Wrench,
  Zap,
  Coffee,
  Dumbbell,
  BookOpen,
} from 'lucide-react';
import type { CustomIconConfig, TransactionType } from './types';

export interface IconStyle {
  icon: React.ReactNode;
  bg: string;
  text: string;
}

export const ICON_CATALOG: Record<string, (size: string) => React.ReactNode> = {
  wallet: (s) => <Wallet className={s} />,
  bank: (s) => <Building2 className={s} />,
  landmark: (s) => <Landmark className={s} />,
  card: (s) => <CreditCard className={s} />,
  piggy: (s) => <PiggyBank className={s} />,
  shield: (s) => <Shield className={s} />,
  shieldCheck: (s) => <ShieldCheck className={s} />,
  coins: (s) => <Coins className={s} />,
  briefcase: (s) => <Briefcase className={s} />,
  salad: (s) => <Salad className={s} />,
  cart: (s) => <ShoppingCart className={s} />,
  bag: (s) => <ShoppingBag className={s} />,
  milk: (s) => <Milk className={s} />,
  wheat: (s) => <Wheat className={s} />,
  utensils: (s) => <Utensils className={s} />,
  coffee: (s) => <Coffee className={s} />,
  home: (s) => <Home className={s} />,
  zap: (s) => <Zap className={s} />,
  flame: (s) => <Flame className={s} />,
  droplets: (s) => <Droplets className={s} />,
  wifi: (s) => <Wifi className={s} />,
  phone: (s) => <Smartphone className={s} />,
  tv: (s) => <Tv className={s} />,
  music: (s) => <Music className={s} />,
  cloud: (s) => <Cloud className={s} />,
  fuel: (s) => <Fuel className={s} />,
  car: (s) => <Car className={s} />,
  wrench: (s) => <Wrench className={s} />,
  plane: (s) => <Plane className={s} />,
  pill: (s) => <Pill className={s} />,
  health: (s) => <HeartPulse className={s} />,
  heart: (s) => <Heart className={s} />,
  shirt: (s) => <Shirt className={s} />,
  movie: (s) => <Clapperboard className={s} />,
  gift: (s) => <Gift className={s} />,
  grad: (s) => <GraduationCap className={s} />,
  book: (s) => <BookOpen className={s} />,
  gym: (s) => <Dumbbell className={s} />,
  refund: (s) => <RotateCcw className={s} />,
  sparkles: (s) => <Sparkles className={s} />,
  tag: (s) => <Tag className={s} />,
};

export const COLOR_CATALOG: Record<
  string,
  { label: string; hex: string; bgRgba: string; bgClass: string; textClass: string }
> = {
  emerald: { label: 'Emerald', hex: '#10B981', bgRgba: 'rgba(16,185,129,0.16)', bgClass: 'bg-emerald-500/15', textClass: 'text-emerald-400' },
  indigo: { label: 'Indigo', hex: '#6366F1', bgRgba: 'rgba(99,102,241,0.16)', bgClass: 'bg-indigo-500/15', textClass: 'text-indigo-400' },
  blue: { label: 'Blue', hex: '#3B82F6', bgRgba: 'rgba(59,130,246,0.16)', bgClass: 'bg-blue-500/15', textClass: 'text-blue-400' },
  cyan: { label: 'Cyan', hex: '#06B6D4', bgRgba: 'rgba(6,182,212,0.16)', bgClass: 'bg-cyan-500/15', textClass: 'text-cyan-400' },
  rose: { label: 'Rose', hex: '#F43F5E', bgRgba: 'rgba(244,63,94,0.16)', bgClass: 'bg-rose-500/15', textClass: 'text-rose-400' },
  pink: { label: 'Pink', hex: '#EC4899', bgRgba: 'rgba(236,72,153,0.16)', bgClass: 'bg-pink-500/15', textClass: 'text-pink-400' },
  amber: { label: 'Amber', hex: '#F59E0B', bgRgba: 'rgba(245,158,11,0.16)', bgClass: 'bg-amber-500/15', textClass: 'text-amber-400' },
  orange: { label: 'Orange', hex: '#F97316', bgRgba: 'rgba(249,115,22,0.16)', bgClass: 'bg-orange-500/15', textClass: 'text-orange-400' },
  purple: { label: 'Purple', hex: '#A855F7', bgRgba: 'rgba(168,85,247,0.16)', bgClass: 'bg-purple-500/15', textClass: 'text-purple-400' },
  lime: { label: 'Lime', hex: '#84CC16', bgRgba: 'rgba(132,204,22,0.16)', bgClass: 'bg-lime-500/15', textClass: 'text-lime-400' },
};

export function getCategoryIcon(
  category: string,
  type: TransactionType = 'expense',
  size = 'w-4 h-4',
  customMap?: Record<string, CustomIconConfig>
): IconStyle {
  if (type === 'transfer') {
    return {
      icon: <ArrowLeftRight className={size} />,
      bg: 'bg-indigo-500/15',
      text: 'text-indigo-400',
    };
  }

  const custom = customMap?.[category];
  if (custom && ICON_CATALOG[custom.iconKey]) {
    const col = COLOR_CATALOG[custom.colorKey] || COLOR_CATALOG.emerald;
    return {
      icon: ICON_CATALOG[custom.iconKey](size),
      bg: col.bgClass,
      text: col.textClass,
    };
  }

  const c = category.trim().toLowerCase();
  if (c.includes('salary')) return { icon: <Briefcase className={size} />, bg: 'bg-emerald-500/15', text: 'text-emerald-400' };
  if (c.includes('refund')) return { icon: <RotateCcw className={size} />, bg: 'bg-teal-500/15', text: 'text-teal-400' };
  if (c.includes('veggie') || c.includes('non veg') || c.includes('eatable')) return { icon: <Salad className={size} />, bg: 'bg-lime-500/15', text: 'text-lime-400' };
  if (c.includes('grocery')) return { icon: <ShoppingCart className={size} />, bg: 'bg-teal-500/15', text: 'text-teal-400' };
  if (c.includes('milk')) return { icon: <Milk className={size} />, bg: 'bg-sky-500/15', text: 'text-sky-400' };
  if (c.includes('rice')) return { icon: <Wheat className={size} />, bg: 'bg-amber-500/15', text: 'text-amber-400' };
  if (c.includes('snack')) return { icon: <Coffee className={size} />, bg: 'bg-orange-500/15', text: 'text-orange-400' };
  if (c.includes('hotel') || c.includes('food')) return { icon: <Utensils className={size} />, bg: 'bg-orange-500/15', text: 'text-orange-400' };
  if (c.includes('rent') || c === 'home') return { icon: <Home className={size} />, bg: 'bg-indigo-500/15', text: 'text-indigo-400' };
  if (c.includes('electricity') || c.includes('current') || c === 'eb' || c.includes('eb bill')) return { icon: <Zap className={size} />, bg: 'bg-yellow-500/15', text: 'text-yellow-400' };
  if (c.includes('gas')) return { icon: <Flame className={size} />, bg: 'bg-orange-500/15', text: 'text-orange-400' };
  if (c.includes('sewage') || c.includes('water')) return { icon: <Droplets className={size} />, bg: 'bg-cyan-500/15', text: 'text-cyan-400' };
  if (c.includes('wifi') || c.includes('internet')) return { icon: <Wifi className={size} />, bg: 'bg-cyan-500/15', text: 'text-cyan-400' };
  if (c.includes('phone') || c.includes('telephone') || c.includes('mobile emi')) return { icon: <Smartphone className={size} />, bg: 'bg-violet-500/15', text: 'text-violet-400' };
  if (c.includes('spotify')) return { icon: <Music className={size} />, bg: 'bg-green-500/15', text: 'text-green-400' };
  if (c.includes('ott')) return { icon: <Tv className={size} />, bg: 'bg-purple-500/15', text: 'text-purple-400' };
  if (c.includes('drive')) return { icon: <Cloud className={size} />, bg: 'bg-blue-500/15', text: 'text-blue-400' };
  if (c.includes('petrol')) return { icon: <Fuel className={size} />, bg: 'bg-amber-500/15', text: 'text-amber-400' };
  if (c.includes('vehicle') || c.includes('repair')) return { icon: <Wrench className={size} />, bg: 'bg-slate-500/20', text: 'text-slate-300' };
  if (c.includes('transport')) return { icon: <Car className={size} />, bg: 'bg-sky-500/15', text: 'text-sky-400' };
  if (c.includes('loan')) return { icon: <Landmark className={size} />, bg: 'bg-rose-500/15', text: 'text-rose-400' };
  if (c.includes('emi')) return { icon: <CreditCard className={size} />, bg: 'bg-rose-500/15', text: 'text-rose-400' };
  if (c.includes('insurance')) return { icon: <ShieldCheck className={size} />, bg: 'bg-emerald-500/15', text: 'text-emerald-400' };
  if (c.includes('medicine')) return { icon: <Pill className={size} />, bg: 'bg-pink-500/15', text: 'text-pink-400' };
  if (c.includes('health')) return { icon: <HeartPulse className={size} />, bg: 'bg-rose-500/15', text: 'text-rose-400' };
  if (c.includes('gold')) return { icon: <Coins className={size} />, bg: 'bg-yellow-500/15', text: 'text-yellow-400' };
  if (c.includes('emergency')) return { icon: <PiggyBank className={size} />, bg: 'bg-emerald-500/15', text: 'text-emerald-400' };
  if (c.includes('amma')) return { icon: <Heart className={size} />, bg: 'bg-pink-500/15', text: 'text-pink-400' };
  if (c.includes('dress') || c.includes('cloth')) return { icon: <Shirt className={size} />, bg: 'bg-fuchsia-500/15', text: 'text-fuchsia-400' };
  if (c.includes('entertainment')) return { icon: <Clapperboard className={size} />, bg: 'bg-fuchsia-500/15', text: 'text-fuchsia-400' };

  return {
    icon: <Tag className={size} />,
    bg: type === 'income' ? 'bg-emerald-500/15' : 'bg-slate-500/15',
    text: type === 'income' ? 'text-emerald-400' : 'text-slate-300',
  };
}

export interface AccountBadge {
  icon: React.ReactNode;
  code: string;
  color: string;
  bg: string;
}

export function getAccountBadge(
  accountName: string,
  size = 'w-4 h-4',
  customMap?: Record<string, CustomIconConfig>
): AccountBadge {
  const lower = accountName.toLowerCase();
  const code = lower.includes('airtel')
    ? 'AIRTEL'
    : lower.includes('kotak')
    ? 'KOTAK'
    : lower.includes('hdfc')
    ? 'HDFC'
    : lower.includes('axis')
    ? 'AXIS'
    : 'ACCT';

  const custom = customMap?.[accountName];
  if (custom && ICON_CATALOG[custom.iconKey]) {
    const col = COLOR_CATALOG[custom.colorKey] || COLOR_CATALOG.emerald;
    return {
      icon: ICON_CATALOG[custom.iconKey](size),
      code,
      color: col.hex,
      bg: col.bgRgba,
    };
  }

  if (lower.includes('airtel')) {
    return { icon: <Smartphone className={size} />, code: 'AIRTEL', color: '#F43F5E', bg: 'rgba(244, 63, 94, 0.16)' };
  }
  if (
    lower.includes('credit') ||
    lower.includes('rupay') ||
    lower.includes('visa') ||
    lower.includes('mastercard') ||
    lower.includes('amex') ||
    /\bcc\b/.test(lower) ||
    (lower.includes('card') && !lower.includes('debit'))
  ) {
    return { icon: <CreditCard className={size} />, code: 'CARD', color: '#06B6D4', bg: 'rgba(6, 182, 212, 0.16)' };
  }
  if (lower.includes('emergency')) {
    return { icon: <Shield className={size} />, code: 'KOTAK', color: '#10B981', bg: 'rgba(16, 185, 129, 0.16)' };
  }
  if (lower.includes('loan')) {
    return { icon: <Landmark className={size} />, code: 'KOTAK', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.16)' };
  }
  if (lower.includes('hdfc') && lower.includes('daily')) {
    return { icon: <CreditCard className={size} />, code: 'HDFC', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.16)' };
  }
  if (lower.includes('hdfc')) {
    return { icon: <Building2 className={size} />, code: 'HDFC', color: '#6366F1', bg: 'rgba(99, 102, 241, 0.16)' };
  }
  if (lower.includes('savings') && lower.includes('axis')) {
    return { icon: <PiggyBank className={size} />, code: 'AXIS', color: '#EC4899', bg: 'rgba(236, 72, 153, 0.16)' };
  }
  if (lower.includes('axis')) {
    return { icon: <Building2 className={size} />, code: 'AXIS', color: '#A855F7', bg: 'rgba(168, 85, 247, 0.16)' };
  }

  return { icon: <Wallet className={size} />, code: 'ACCT', color: '#14B8A6', bg: 'rgba(20, 184, 166, 0.16)' };
}

import { formatMoney } from '../currency';
import { computeAccountBalances, getEnvelopeMonthAmount, getMonthKey } from '../../micro-apps/finance/store';
import { normalizeText, todayIso } from './parser';
import { getCachedWeatherSummary } from '../weather';
import type { OrbisContextData } from './store';
import type { OrbisParsedResult } from './types';

function spokenMoney(amount: number, currency: string): string {
  return formatMoney(amount, currency, { decimals: 0 });
}

function joinNatural(items: string[], max = 3): string {
  const sliced = items.slice(0, max);
  if (sliced.length === 0) return '';
  if (sliced.length === 1) return sliced[0];
  if (sliced.length === 2) return `${sliced[0]} and ${sliced[1]}`;
  return `${sliced.slice(0, -1).join(', ')}, and ${sliced[sliced.length - 1]}`;
}

function greetingPart(now = new Date()): 'morning' | 'afternoon' | 'evening' {
  const h = now.getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

/**
 * Natural, warm, JARVIS-style spoken daily summary computed strictly from local Orbit Hub data.
 * Uses fluent prose instead of robotic bullet dumps.
 */
export function buildConversationalSummary(
  ctx: OrbisContextData,
  profileName?: string,
  now = new Date()
): string {
  const today = todayIso(now);
  const name = profileName?.trim() ? `, ${profileName.trim().split(' ')[0]}` : '';
  const sentences: string[] = [`Good ${greetingPart(now)}${name}.`];

  // Finances sentence
  if (ctx.fin && ctx.fin.accounts.length > 0) {
    const balances = computeAccountBalances(ctx.fin);
    const total = balances.reduce((s, a) => s + a.balance, 0);
    const monthKey = today.slice(0, 7);
    const spent = ctx.fin.transactions
      .filter((t) => !t.deletedAt && t.type === 'expense' && getMonthKey(t.timestamp) === monthKey)
      .reduce((s, t) => s + t.amount, 0);
    if (spent > 0) {
      sentences.push(
        `You have ${spokenMoney(total, ctx.currency)} across ${balances.length} ${
          balances.length === 1 ? 'account' : 'accounts'
        }, and you have spent ${spokenMoney(spent, ctx.currency)} so far this month.`
      );
    } else {
      sentences.push(
        `Your balance stands at ${spokenMoney(total, ctx.currency)} across ${balances.length} ${
          balances.length === 1 ? 'account' : 'accounts'
        }.`
      );
    }
  } else {
    sentences.push('Your finances look fresh and ready whenever you want to log your first entry.');
  }

  // Tasks & Reminders sentence
  const openTasks = (ctx.tasks?.tasks || []).filter((t) => !t.deletedAt && t.status !== 'done');
  const dueToday = openTasks.filter((t) => t.dueDate && t.dueDate <= today);
  const todayRems = (ctx.tasks?.reminders || []).filter((r) => !r.done && r.date === today);

  if (dueToday.length > 0 && todayRems.length > 0) {
    sentences.push(
      `For today, you have ${dueToday.length} ${dueToday.length === 1 ? 'task' : 'tasks'} due, starting with ${dueToday[0].title}, plus ${todayRems.length} ${
        todayRems.length === 1 ? 'reminder' : 'reminders'
      } including ${todayRems[0].title}${todayRems[0].time ? ` at ${todayRems[0].time}` : ''}.`
    );
  } else if (dueToday.length > 0) {
    sentences.push(
      `You have ${dueToday.length} ${dueToday.length === 1 ? 'task' : 'tasks'} due today — ${joinNatural(
        dueToday.map((t) => t.title),
        2
      )}.`
    );
  } else if (todayRems.length > 0) {
    sentences.push(
      `Your task list is clear for today, though you do have ${todayRems.length} ${
        todayRems.length === 1 ? 'reminder' : 'reminders'
      } — ${todayRems[0].title}${todayRems[0].time ? ` at ${todayRems[0].time}` : ''}.`
    );
  } else {
    sentences.push('Your schedule is wide open today with no overdue tasks or reminders.');
  }

  // Habits & Pantry sentence
  const habits = ctx.habits?.habits || [];
  const habitsDone = habits.filter((h) => h.completedDates.includes(today)).length;
  const needBuy = (ctx.tasks?.groceryItems || []).filter((g) => g.stockStatus === 'out_of_stock');

  if (habits.length > 0 && needBuy.length > 0) {
    sentences.push(
      `You have finished ${habitsDone} of ${habits.length} habits, and ${needBuy.length} pantry ${
        needBuy.length === 1 ? 'item needs' : 'items need'
      } picking up, like ${joinNatural(needBuy.map((g) => g.name), 2)}.`
    );
  } else if (habits.length > 0) {
    sentences.push(
      habitsDone === habits.length
        ? `Nice work — all ${habits.length} habits are already done today.`
        : `You have completed ${habitsDone} of ${habits.length} habits so far today.`
    );
  } else if (needBuy.length > 0) {
    sentences.push(
      `Heads up, ${needBuy.length} pantry ${
        needBuy.length === 1 ? 'item is' : 'items are'
      } marked need to buy, including ${joinNatural(needBuy.map((g) => g.name), 3)}.`
    );
  }

  // Upcoming trip bonus
  const nextTrip = (ctx.travel?.trips || [])
    .filter((tr) => tr.status !== 'completed' && tr.status !== 'inactive' && tr.startDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  if (nextTrip) {
    const days = Math.round(
      (new Date(`${nextTrip.startDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) /
        86_400_000
    );
    sentences.push(
      days === 0
        ? `Also, your trip to ${nextTrip.destination} starts today!`
        : `Your ${nextTrip.destination} trip is coming up in ${days} ${days === 1 ? 'day' : 'days'}.`
    );
  }

  return sentences.join(' ');
}

/**
 * Turns structured local queries into natural conversational responses rather than bullet dumps.
 */
export function buildConversationalQueryReply(
  parsed: OrbisParsedResult,
  ctx: OrbisContextData,
  profileName?: string,
  now = new Date()
): string {
  const today = todayIso(now);
  const money = (n: number) => spokenMoney(n, ctx.currency);

  if (parsed.queryKind === 'balance') {
    if (!ctx.fin || ctx.fin.accounts.length === 0) {
      return 'You have not added any accounts yet. Once you log an entry or add an account in Finances, I can keep an eye on your balance for you.';
    }
    const balances = computeAccountBalances(ctx.fin);
    if (parsed.queryParam) {
      const hit = balances.find((a) => normalizeText(a.name) === normalizeText(parsed.queryParam!));
      if (hit) {
        return `Your ${hit.name} account currently has ${money(hit.balance)} across ${hit.txCount} recorded entries.`;
      }
    }
    const total = balances.reduce((s, a) => s + a.balance, 0);
    const top = balances.slice(0, 3).map((a) => `${a.name} at ${money(a.balance)}`);
    return `Altogether you have ${money(total)} right now — ${joinNatural(top, 3)}${
      balances.length > 3 ? `, plus ${balances.length - 3} more accounts.` : '.'
    }`;
  }

  if (parsed.queryKind === 'spend_category' || parsed.queryKind === 'spend_month') {
    const fin = ctx.fin;
    if (!fin) return 'I do not have your Finances data loaded just yet.';
    const monthKey = parsed.queryMonth || today.slice(0, 7);
    const prevDate = new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)) - 2, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const matchTx = (t: (typeof fin.transactions)[number], targetMonth: string) => {
      if (t.deletedAt || t.type !== 'expense') return false;
      if (getMonthKey(t.timestamp) !== targetMonth) return false;
      if (parsed.queryKind === 'spend_category' && parsed.queryParam) {
        const q = normalizeText(parsed.queryParam);
        return (
          normalizeText(t.category) === q ||
          normalizeText(t.subCategory || '').includes(q) ||
          normalizeText(t.notes || '').includes(q)
        );
      }
      return true;
    };

    const curr = fin.transactions.filter((t) => matchTx(t, monthKey));
    const prev = fin.transactions.filter((t) => matchTx(t, prevKey));
    const total = curr.reduce((s, t) => s + t.amount, 0);
    const prevTotal = prev.reduce((s, t) => s + t.amount, 0);
    const scope =
      parsed.queryKind === 'spend_category' && parsed.queryParam
        ? `on ${parsed.queryParam}`
        : 'in total';

    let reply =
      curr.length === 0
        ? `Looks like you have not spent anything ${scope} during ${monthKey}.`
        : `So far in ${monthKey}, you have spent ${money(total)} ${scope} across ${curr.length} ${
            curr.length === 1 ? 'entry' : 'entries'
          }.`;

    if (prevTotal > 0 && total > 0) {
      const diff = total - prevTotal;
      reply +=
        Math.abs(diff) < 1
          ? ' That matches last month almost exactly.'
          : diff > 0
          ? ` That is ${money(diff)} more than last month (${money(prevTotal)}).`
          : ` That is ${money(Math.abs(diff))} less than last month (${money(prevTotal)}).`;
    }

    if (parsed.queryKind === 'spend_category' && parsed.queryParam && fin.paydayPlan) {
      const env = fin.paydayPlan.envelopes.find(
        (e) => normalizeText(e.category) === normalizeText(parsed.queryParam!)
      );
      if (env) {
        const cap = getEnvelopeMonthAmount(fin.paydayPlan, env.id, monthKey);
        if (cap > 0) {
          const left = cap - total;
          reply +=
            left >= 0
              ? ` You still have ${money(left)} left in that budget bucket.`
              : ` Heads up — that puts you ${money(Math.abs(left))} over your ${money(cap)} bucket.`;
        }
      }
    }
    return reply;
  }

  if (parsed.queryKind === 'grocery_needed') {
    const buy = (ctx.tasks?.groceryItems || []).filter((g) => g.stockStatus === 'out_of_stock');
    const low = (ctx.tasks?.groceryItems || []).filter((g) => g.stockStatus === 'running_low');
    if (buy.length === 0 && low.length === 0) {
      return 'Your pantry looks completely stocked — nothing is marked need to buy or running low.';
    }
    const parts: string[] = [];
    if (buy.length > 0) {
      parts.push(
        `You need to pick up ${buy.length} ${buy.length === 1 ? 'item' : 'items'}, including ${joinNatural(
          buy.map((g) => (g.qty ? `${g.name} (${g.qty})` : g.name)),
          5
        )}${buy.length > 5 ? `, and ${buy.length - 5} more` : ''}.`
      );
    }
    if (low.length > 0) {
      parts.push(
        `Also running low on ${joinNatural(low.map((g) => g.name), 3)}.`
      );
    }
    return parts.join(' ');
  }

  if (parsed.queryKind === 'due_today') {
    const openTasks = (ctx.tasks?.tasks || []).filter(
      (t) => !t.deletedAt && t.status !== 'done' && t.dueDate && t.dueDate <= today
    );
    const rems = (ctx.tasks?.reminders || []).filter((r) => !r.done && r.date === today);
    if (openTasks.length === 0 && rems.length === 0) {
      return 'You are completely clear today — no overdue tasks or reminders lined up.';
    }
    const parts: string[] = [];
    if (openTasks.length > 0) {
      const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < today).length;
      parts.push(
        `You have ${openTasks.length} ${openTasks.length === 1 ? 'task' : 'tasks'} due today${
          overdue > 0 ? ` (${overdue} overdue)` : ''
        }: ${joinNatural(openTasks.map((t) => t.title), 3)}.`
      );
    }
    if (rems.length > 0) {
      parts.push(
        `On your calendar: ${joinNatural(
          rems.map((r) => (r.time ? `${r.title} at ${r.time}` : r.title)),
          3
        )}.`
      );
    }
    return parts.join(' ');
  }

  if (parsed.queryKind === 'habits_today') {
    const habits = ctx.habits?.habits || [];
    if (habits.length === 0) {
      return 'You do not have any habits tracked yet. Add a few inside Habits & Fitness and I will track them with you.';
    }
    const done = habits.filter((h) => h.completedDates.includes(today));
    const pending = habits.filter((h) => !h.completedDates.includes(today));
    if (pending.length === 0) {
      return `All ${habits.length} habits are checked off today. Great streak!`;
    }
    return `You have knocked out ${done.length} of your ${habits.length} habits today. Left to go: ${joinNatural(
      pending.map((h) => h.name),
      4
    )}.`;
  }

  if (parsed.queryKind === 'next_trip') {
    const upcoming = (ctx.travel?.trips || [])
      .filter((tr) => tr.status !== 'completed' && tr.status !== 'inactive' && tr.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (upcoming.length === 0) {
      return 'No upcoming trips are planned yet. Whenever you dream one up, add it in Planner.';
    }
    const next = upcoming[0];
    return `Your next trip is ${next.title} to ${next.destination}, starting ${next.startDate} with a target budget of ${money(
      next.budgetTarget
    )}.`;
  }

  return buildConversationalSummary(ctx, profileName);
}

/**
 * Handles natural everyday conversational chat in Core mode (before WebGPU LLM is enabled)
 * so ORBIS always talks like a helpful companion rather than dumping static instructions.
 */
export function tryCoreConversation(
  rawInput: string,
  ctx: OrbisContextData,
  profileName?: string,
  now = new Date()
): string | null {
  const lower = rawInput.toLowerCase().trim();
  const firstName = profileName?.trim() ? profileName.trim().split(' ')[0] : '';

  if (/^(hi|hello|hey|yo|good\s+(morning|afternoon|evening)|hola|vanakkam)\b/.test(lower)) {
    return `Hey${firstName ? ` ${firstName}` : ''}! I'm right here. ${buildConversationalSummary(
      ctx,
      undefined,
      now
    )} What would you like to tackle first?`;
  }
  if (/\b(how are you|how's it going|what'?s up)\b/.test(lower)) {
    return `Running smoothly right here on your device${firstName ? `, ${firstName}` : ''}. Zero cloud tokens burned! Want your daily summary, or should we log something?`;
  }
  if (/\b(who are you|what are you|what can you do|help)\b/.test(lower)) {
    return `I'm ORBIS, your private local assistant inside Orbit Hub. You can talk to me like a friend — ask how your day or finances look, tell me "50rs for snack" to log an expense, add groceries, schedule reminders, or turn on the on-device Qwen2.5 brain inside Engine for deeper chat.`;
  }
  if (/\b(thank|thanks|thx|awesome|nice|great|cool)\b/.test(lower) && lower.length < 40) {
    return `Anytime${firstName ? `, ${firstName}` : ''}! Just call me with Alt+O or tap my icon whenever you need me.`;
  }
  if (/\b(what should i do|what'?s next|focus|priority|how'?s my day|how is my day|am i doing)\b/.test(lower)) {
    const today = todayIso(now);
    const due = (ctx.tasks?.tasks || []).filter(
      (t) => !t.deletedAt && t.status !== 'done' && t.dueDate && t.dueDate <= today
    );
    const rems = (ctx.tasks?.reminders || []).filter((r) => !r.done && r.date === today);
    const buy = (ctx.tasks?.groceryItems || []).filter((g) => g.stockStatus === 'out_of_stock');
    if (due.length > 0) {
      return `I'd start with "${due[0].title}" — you have ${due.length} ${
        due.length === 1 ? 'task' : 'tasks'
      } due today${rems.length > 0 ? ` and a reminder for ${rems[0].title}` : ''}. Once that's out of the way, everything else is lighter.`;
    }
    if (rems.length > 0) {
      return `No overdue tasks pulling at you! Just keep an eye on "${rems[0].title}"${
        rems[0].time ? ` at ${rems[0].time}` : ''
      }.`;
    }
    if (buy.length > 0) {
      return `Your task list is chill today. Good chance to knock out your ${buy.length} pantry ${
        buy.length === 1 ? 'item' : 'items'
      } — like ${joinNatural(buy.map((g) => g.name), 2)}.`;
    }
    return `Honestly, your day looks wonderfully clear. Great time to finish a habit or check in on your monthly budget.`;
  }
  if (/\b(weather|temperature|forecast|is it raining|how hot|how cold)\b/.test(lower)) {
    const w = getCachedWeatherSummary();
    return (
      w ||
      'No weather city is saved yet. Open Orbit Hub home and click Set City on the Weather strip so I can read it anytime.'
    );
  }
  if (/\b(bye|see ya|good night|goodnight)\b/.test(lower)) {
    return `Catch you later${firstName ? `, ${firstName}` : ''}! I'll keep everything tidy right here.`;
  }
  return null;
}

import { describe, expect, it } from 'vitest';
import {
  buildOrbisHistory,
  extractAmount,
  extractDateTime,
  levenshtein,
  parseOrbisInput,
} from '../parser';
import { answerOrbisQuery, buildGroundedPromptContext } from '../store';
import {
  buildConversationalQueryReply,
  buildConversationalSummary,
  tryCoreConversation,
} from '../conversation';
import { extractWakeCommand } from '../voiceEngine';
import { askGeminiOrbis, GEMINI_MODELS } from '../geminiEngine';
import { GEMINI_VOICES, sampleOrbisAudio, setSimulatedSpeakingEnergy } from '../geminiTts';
import type { FinanceDatabase } from '../../../micro-apps/finance/types';
import type { TasksDatabase } from '../../../micro-apps/tasks/types';
import type { HabitsDatabase } from '../../../micro-apps/habits/types';
import type { OrbisAliasRule } from '../types';

const TODAY = '2026-12-20';
const NOW = new Date(2026, 11, 20, 10, 0, 0);

const SAMPLE_FIN: FinanceDatabase = {
  version: 3,
  currency: 'INR',
  customCategories: ['Food', 'Grocery', 'Bills', 'Transport', 'Health', 'Salary', 'Others'],
  subCategories: {
    Food: ['Milk', 'Grocery', 'Veggies & Meat', 'Dining / Hotel', 'Snacks & Coffee'],
    Bills: ['Rent', 'Electricity', 'Internet / Wi-Fi'],
  },
  accounts: [
    { name: 'HDFC', openingBalance: 25000, color: '#10B981', group: 'bank', updatedAt: '2026-12-01T00:00:00Z' },
    { name: 'Emergency', openingBalance: 10000, color: '#6366F1', group: 'savings', updatedAt: '2026-12-01T00:00:00Z' },
    { name: 'Cash', openingBalance: 2000, color: '#F59E0B', group: 'wallet', updatedAt: '2026-12-01T00:00:00Z' },
  ],
  budgets: [],
  transactions: [
    {
      id: 't1',
      timestamp: '2026-12-18T12:00:00.000Z',
      displayTime: 'Dec 18, 2026 12:00 PM',
      type: 'expense',
      amount: 120,
      category: 'Food',
      subCategory: 'Snacks & Coffee',
      account: 'Cash',
      notes: 'Chai and puff',
      updatedAt: '2026-12-18T12:00:00.000Z',
    },
    {
      id: 't2',
      timestamp: '2026-12-15T09:00:00.000Z',
      displayTime: 'Dec 15, 2026 9:00 AM',
      type: 'expense',
      amount: 500,
      category: 'Transport',
      account: 'HDFC',
      notes: 'Petrol HP bunk',
      updatedAt: '2026-12-15T09:00:00.000Z',
    },
    {
      id: 't3',
      timestamp: '2026-12-10T09:00:00.000Z',
      displayTime: 'Dec 10, 2026 9:00 AM',
      type: 'expense',
      amount: 90,
      category: 'Food',
      subCategory: 'Snacks & Coffee',
      account: 'Cash',
      notes: 'Evening chai',
      updatedAt: '2026-12-10T09:00:00.000Z',
    },
  ],
  paydayPlan: {
    hubAccount: 'HDFC',
    contributors: [],
    envelopes: [
      { id: 'env_food', label: 'Food', account: 'HDFC', category: 'Food', amount: 5000, mode: 'stay' },
    ],
    completedTransfers: {},
    updatedAt: '2026-12-01T00:00:00Z',
  },
  updatedAt: '2026-12-18T12:00:00.000Z',
};

const SAMPLE_TASKS: TasksDatabase = {
  version: 1,
  tasks: [
    {
      id: 'tsk1',
      title: 'Pay water bill',
      workspace: 'personal',
      status: 'todo',
      priority: 'high',
      dueDate: TODAY,
      tags: [],
      subtasks: [],
      createdAt: '2026-12-19T00:00:00Z',
      updatedAt: '2026-12-19T00:00:00Z',
    },
  ],
  reminders: [
    {
      id: 'rem1',
      title: 'Dentist appointment',
      date: TODAY,
      time: '16:30',
      repeat: 'none',
      category: 'health',
      done: false,
      createdAt: '2026-12-18T00:00:00Z',
    },
  ],
  groceryItems: [
    {
      id: 'g1',
      name: 'Seeragam',
      qty: '500 g',
      category: 'Food',
      stockStatus: 'out_of_stock',
      checked: false,
      updatedAt: '2026-12-18T00:00:00Z',
    },
    {
      id: 'g2',
      name: 'Oil',
      qty: '1 L',
      category: 'Food',
      stockStatus: 'running_low',
      checked: false,
      updatedAt: '2026-12-18T00:00:00Z',
    },
  ],
  encryptedVault: {
    encrypted: true,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: 310000,
    salt: 'SECRET_SALT',
    iv: 'SECRET_IV',
    ciphertext: 'SUPER_SECRET_VAULT_PAYLOAD',
    updatedAt: '2026-12-18T00:00:00Z',
  },
  updatedAt: '2026-12-18T12:00:00.000Z',
};

const SAMPLE_HABITS: HabitsDatabase = {
  version: 1,
  habits: [
    { id: 'h1', name: 'Read 20 pages', color: '#10B981', targetPerWeek: 7, completedDates: [TODAY], createdAt: '2026-12-01T00:00:00Z' },
    { id: 'h2', name: 'Drink 3L water', color: '#06B6D4', targetPerWeek: 7, completedDates: [], createdAt: '2026-12-01T00:00:00Z' },
  ],
  workoutPlans: [],
  workoutSessions: [],
  bodyWeights: [],
  runs: [
    { id: 'r1', date: TODAY, distanceKm: 5, durationMin: 28, paceMinPerKm: 5.6, effort: 'moderate', createdAt: '2026-12-20T06:00:00Z' },
  ],
  monthlyRunGoalKm: 50,
  updatedAt: '2026-12-20T06:00:00Z',
};

describe('ORBIS Local AI parser & query engine', () => {
  const history = buildOrbisHistory(SAMPLE_FIN, SAMPLE_TASKS, SAMPLE_HABITS);

  it('extracts diverse currency amount formats cleanly', () => {
    expect(extractAmount('50rs for Snack')?.amount).toBe(50);
    expect(extractAmount('₹1,250.50 grocery')?.amount).toBe(1250.5);
    expect(extractAmount('paid 1.5k petrol')?.amount).toBe(1500);
    expect(extractAmount('coffee 80/-')?.amount).toBe(80);
    expect(extractAmount('hello world')).toBeNull();
  });

  it('parses "50rs for Snack" to Food › Snacks & Coffee', () => {
    const res = parseOrbisInput('50rs for Snack', history, [], NOW);
    expect(res.intent).toBe('action');
    expect(res.actions).toHaveLength(1);
    const a = res.actions[0];
    expect(a.kind).toBe('add_transaction');
    if (a.kind === 'add_transaction') {
      expect(a.txType).toBe('expense');
      expect(a.amount).toBe(50);
      expect(a.category).toBe('Food');
      expect(a.subCategory).toBe('Snacks & Coffee');
    }
  });

  it('learns account and category from past transaction history', () => {
    const res = parseOrbisInput('40rs chai', history, [], NOW);
    expect(res.intent).toBe('action');
    const a = res.actions[0];
    if (a.kind === 'add_transaction') {
      expect(a.category).toBe('Food');
      expect(a.account).toBe('Cash');
      expect(a.reason).toMatch(/Learned from \d+ past/);
    }
  });

  it('prioritizes self-learned alias overrides above history and keywords', () => {
    const aliases: OrbisAliasRule[] = [
      {
        token: 'snack',
        category: 'Entertainment',
        subCategory: 'Movie Bites',
        account: 'HDFC',
        txType: 'expense',
        hits: 2,
        updatedAt: '2026-12-19T00:00:00Z',
      },
    ];
    const res = parseOrbisInput('150rs for Snack', history, aliases, NOW);
    const a = res.actions[0];
    if (a.kind === 'add_transaction') {
      expect(a.category).toBe('Entertainment');
      expect(a.subCategory).toBe('Movie Bites');
      expect(a.account).toBe('HDFC');
      expect(a.confidence).toBeGreaterThanOrEqual(0.98);
    }
  });

  it('handles Indian/Tanglish words and typos', () => {
    const arisi = parseOrbisInput('450rs arisi', history, [], NOW);
    expect(arisi.actions[0]?.kind).toBe('add_transaction');
    if (arisi.actions[0]?.kind === 'add_transaction') {
      expect(arisi.actions[0].category).toBe('Grocery');
    }
    const typo = parseOrbisInput('200rs grocry', history, [], NOW);
    if (typo.actions[0]?.kind === 'add_transaction') {
      expect(typo.actions[0].category).toBe('Grocery');
    }
    expect(levenshtein('grocry', 'grocery')).toBe(1);
  });

  it('parses transfers, income, reminders, tasks, groceries, runs, habits & navigation', () => {
    const xfer = parseOrbisInput('moved 5k from HDFC to Emergency', history, [], NOW);
    expect(xfer.actions[0]?.kind).toBe('add_transaction');
    if (xfer.actions[0]?.kind === 'add_transaction') {
      expect(xfer.actions[0].txType).toBe('transfer');
      expect(xfer.actions[0].amount).toBe(5000);
      expect(xfer.actions[0].account).toBe('HDFC');
      expect(xfer.actions[0].toAccount).toBe('Emergency');
    }

    const inc = parseOrbisInput('received 50000 salary', history, [], NOW);
    if (inc.actions[0]?.kind === 'add_transaction') {
      expect(inc.actions[0].txType).toBe('income');
      expect(inc.actions[0].category).toBe('Salary');
    }

    const rem = parseOrbisInput('remind me to pay EB bill tomorrow at 9am', history, [], NOW);
    expect(rem.actions[0]?.kind).toBe('add_reminder');
    if (rem.actions[0]?.kind === 'add_reminder') {
      expect(rem.actions[0].date).toBe('2026-12-21');
      expect(rem.actions[0].time).toBe('09:00');
    }

    const tsk = parseOrbisInput('task finish client deck urgent tomorrow', history, [], NOW);
    expect(tsk.actions[0]?.kind).toBe('add_task');
    if (tsk.actions[0]?.kind === 'add_task') {
      expect(tsk.actions[0].priority).toBe('urgent');
      expect(tsk.actions[0].workspace).toBe('work');
    }

    const grc = parseOrbisInput('buy 2kg rice', history, [], NOW);
    expect(grc.actions[0]?.kind).toBe('add_grocery');
    if (grc.actions[0]?.kind === 'add_grocery') {
      expect(grc.actions[0].qty).toBe('2 kg');
      expect(grc.actions[0].stockStatus).toBe('out_of_stock');
    }

    const low = parseOrbisInput('low on Seeragam', history, [], NOW);
    if (low.actions[0]?.kind === 'add_grocery') {
      expect(low.actions[0].existingId).toBe('g1');
      expect(low.actions[0].stockStatus).toBe('running_low');
    }

    const run = parseOrbisInput('ran 5.2km in 28m', history, [], NOW);
    expect(run.actions[0]?.kind).toBe('log_run');
    if (run.actions[0]?.kind === 'log_run') {
      expect(run.actions[0].distanceKm).toBe(5.2);
      expect(run.actions[0].durationMin).toBe(28);
    }

    const hab = parseOrbisInput('completed Drink 3L water', history, [], NOW);
    expect(hab.actions[0]?.kind).toBe('toggle_habit');

    const nav = parseOrbisInput('open finances', history, [], NOW);
    expect(nav.actions[0]?.kind).toBe('navigate');
  });

  it('splits multi-command sentences cleanly', () => {
    const res = parseOrbisInput(
      '50rs snack and remind me to buy milk tomorrow at 8am',
      history,
      [],
      NOW
    );
    expect(res.intent).toBe('action');
    expect(res.actions).toHaveLength(2);
    expect(res.actions[0].kind).toBe('add_transaction');
    expect(res.actions[1].kind).toBe('add_reminder');
  });

  it('extracts relative dates and 12h/24h times accurately', () => {
    const dt = extractDateTime('tomorrow at 7:30pm', NOW);
    expect(dt.date).toBe('2026-12-21');
    expect(dt.time).toBe('19:30');
    const in3 = extractDateTime('in 3 days at 14:15', NOW);
    expect(in3.date).toBe('2026-12-23');
    expect(in3.time).toBe('14:15');
  });

  it('answers local queries and strictly excludes encrypted Vault secrets from Neural context', () => {
    const ctx = {
      profileId: 'p1',
      currency: 'INR',
      fin: SAMPLE_FIN,
      tasks: SAMPLE_TASKS,
      habits: SAMPLE_HABITS,
      travel: { version: 1, trips: [], updatedAt: TODAY },
      history,
      aliases: [],
    };

    const balQ = parseOrbisInput('balance', history, [], NOW);
    expect(balQ.intent).toBe('query');
    const balAns = answerOrbisQuery(balQ, ctx, NOW);
    expect(balAns).toContain('HDFC');
    expect(balAns).toContain('36,290.00');

    const grocQ = parseOrbisInput('need to buy', history, [], NOW);
    expect(answerOrbisQuery(grocQ, ctx, NOW)).toContain('Seeragam');

    const dueQ = parseOrbisInput('due today', history, [], NOW);
    expect(answerOrbisQuery(dueQ, ctx, NOW)).toContain('Pay water bill');
    expect(answerOrbisQuery(dueQ, ctx, NOW)).toContain('Dentist appointment');

    const snapshot = buildGroundedPromptContext(ctx, NOW);
    expect(snapshot).toContain('Finances');
    expect(snapshot).not.toContain('SUPER_SECRET_VAULT_PAYLOAD');
    expect(snapshot).not.toContain('SECRET_SALT');
  });

  it('extracts wake-word commands cleanly for hands-free voice activation', () => {
    expect(extractWakeCommand('Hey Orbis, 50rs for snack')).toBe('50rs for snack');
    expect(extractWakeCommand('orbis balance')).toBe('balance');
    expect(extractWakeCommand('Hey Orbis')).toBe('');
    expect(extractWakeCommand('ok orbis: remind me to call mom tomorrow')).toBe('remind me to call mom tomorrow');
    expect(extractWakeCommand('how is the weather today')).toBeNull();
  });

  it('produces warm conversational prose for Daily Summary, queries, and small talk', () => {
    const ctx = {
      profileId: 'p1',
      currency: 'INR',
      fin: SAMPLE_FIN,
      tasks: SAMPLE_TASKS,
      habits: SAMPLE_HABITS,
      travel: { version: 1, trips: [], updatedAt: TODAY },
      history,
      aliases: [],
    };
    const summary = buildConversationalSummary(ctx, 'Vignesh', NOW);
    expect(summary).toContain('Good morning, Vignesh.');
    expect(summary).toContain('36,290');
    expect(summary).not.toContain('•');

    const balQ = parseOrbisInput('balance', history, [], NOW);
    const balReply = buildConversationalQueryReply(balQ, ctx, 'Vignesh', NOW);
    expect(balReply).toContain('Altogether you have');
    expect(balReply).not.toContain('•');

    const hiReply = tryCoreConversation('hi', ctx, 'Vignesh', NOW);
    expect(hiReply).toContain('Hey Vignesh');

    const nextReply = tryCoreConversation('what should I do next?', ctx, 'Vignesh', NOW);
    expect(nextReply).toContain('Pay water bill');
  });

  it('guards Gemini calls when no API key is configured and defaults to gemini-3.5-flash-lite', async () => {
    expect(GEMINI_MODELS[0]?.id).toBe('gemini-3.5-flash-lite');
    await expect(
      askGeminiOrbis('hello', 'snapshot', [], {
        provider: 'gemini',
        geminiApiKey: '   ',
        geminiModel: 'gemini-3.5-flash-lite',
      })
    ).rejects.toThrow(/No Gemini API key/i);
  });

  it('produces reactive audio band energy values for the JARVIS/Aurora visualizer', () => {
    expect(GEMINI_VOICES.map((v) => v.id)).toContain('Charon');
    const idleBands = new Float32Array(32);
    const idleEnergy = sampleOrbisAudio(idleBands, false);
    setSimulatedSpeakingEnergy(true);
    const speakBands = new Float32Array(32);
    const speakEnergy = sampleOrbisAudio(speakBands, false);
    setSimulatedSpeakingEnergy(false);
    expect(idleEnergy).toBeLessThan(0.2);
    expect(speakEnergy).toBeGreaterThan(idleEnergy);
  });
});

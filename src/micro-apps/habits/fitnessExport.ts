import type { HabitsDatabase } from './types';

function csvCell(value: string | number | boolean | undefined | null): string {
  if (value === undefined || value === null) return '';
  const raw = String(value);
  const isPureNumber = /^-?\d+(\.\d+)?$/.test(raw);
  const neutralized = !isPureNumber && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function toCsvLine(cells: Array<string | number | boolean | undefined | null>): string {
  return cells.map(csvCell).join(',');
}

export function buildGymSessionsCsv(db: HabitsDatabase, cutoffDate?: string): string {
  const header = [
    'Date',
    'Plan',
    'Duration (min)',
    'Exercise',
    'Muscle Group',
    'Set #',
    'Set Type',
    'Weight (kg)',
    'Reps',
    'Done',
    'Set Volume (kg)',
    'Session Volume (kg)',
    'Overload %',
    'PR Highlights',
    'Notes',
  ];

  const sessions = [...(db.workoutSessions || [])]
    .filter((s) => !cutoffDate || s.date >= cutoffDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const lines: string[] = [toCsvLine(header)];
  for (const s of sessions) {
    const prText = (s.prHighlights || []).join('; ');
    if (!s.exercises.length) {
      lines.push(
        toCsvLine([
          s.date,
          s.planName,
          s.durationMin,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          s.totalVolumeKg,
          s.overloadPct ?? '',
          prText,
          s.notes || '',
        ])
      );
      continue;
    }

    for (const ex of s.exercises) {
      if (!ex.sets.length) {
        lines.push(
          toCsvLine([
            s.date,
            s.planName,
            s.durationMin,
            ex.exerciseName,
            ex.muscleGroup || '',
            '',
            '',
            '',
            '',
            '',
            '',
            s.totalVolumeKg,
            s.overloadPct ?? '',
            prText,
            s.notes || '',
          ])
        );
        continue;
      }

      ex.sets.forEach((st, idx) => {
        const setVol = st.done && st.type !== 'W' ? Math.round(st.weightKg * st.reps) : 0;
        lines.push(
          toCsvLine([
            s.date,
            s.planName,
            s.durationMin,
            ex.exerciseName,
            ex.muscleGroup || '',
            idx + 1,
            st.type || 'N',
            st.weightKg,
            st.reps,
            st.done ? 'Yes' : 'No',
            setVol,
            s.totalVolumeKg,
            s.overloadPct ?? '',
            prText,
            s.notes || '',
          ])
        );
      });
    }
  }
  return lines.join('\r\n');
}

export function buildDietLogsCsv(db: HabitsDatabase, cutoffDate?: string): string {
  const header = [
    'Date',
    'Time',
    'Meal',
    'Food Name',
    'Qty',
    'Unit',
    'Calories (kcal)',
    'Protein (g)',
    'Carbs (g)',
    'Fat (g)',
    'Fiber (g)',
    'Sugar (g)',
    'Sodium (mg)',
    'Ingredients / Notes',
    'Source',
    'Day Water (L)',
  ];

  const waterMap = db.calTrackWaterCups || {};
  const logs = [...(db.calTrackLogs || [])]
    .filter((item) => !cutoffDate || item.date >= cutoffDate)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));

  const loggedDates = new Set(logs.map((x) => x.date));
  const waterOnlyDates = Object.keys(waterMap)
    .filter((d) => (!cutoffDate || d >= cutoffDate) && !loggedDates.has(d) && (waterMap[d] || 0) > 0)
    .sort();

  const lines: string[] = [toCsvLine(header)];

  for (const item of logs) {
    const qty = item.qty || 1;
    const waterL = ((waterMap[item.date] || 0) * 0.25).toFixed(2);
    lines.push(
      toCsvLine([
        item.date,
        item.time || '',
        item.meal,
        item.name,
        qty,
        item.unitLabel || '',
        Math.round(item.kcal * qty),
        Math.round(item.proteinG * qty),
        Math.round(item.carbsG * qty),
        Math.round(item.fatG * qty),
        Math.round((item.fiberG || 0) * qty),
        Math.round((item.sugarG || 0) * qty),
        Math.round((item.sodiumMg || 0) * qty),
        item.ingredientsText || item.aiCalibrationNote || '',
        item.source || 'manual',
        waterL,
      ])
    );
  }

  for (const d of waterOnlyDates) {
    const waterL = ((waterMap[d] || 0) * 0.25).toFixed(2);
    lines.push(
      toCsvLine([
        d,
        '',
        'Hydration',
        'Water logged only',
        waterMap[d] || 0,
        'cups',
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        '',
        'water',
        waterL,
      ])
    );
  }

  return lines.join('\r\n');
}

export function buildBodyAndRunsCsv(db: HabitsDatabase, cutoffDate?: string): string {
  const header = ['Date', 'Type', 'Value / Distance', 'Duration (min)', 'Pace / Effort', 'Route / Note'];
  const lines: string[] = [toCsvLine(header)];

  const weights = [...(db.bodyWeights || [])]
    .filter((w) => !cutoffDate || w.date >= cutoffDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const w of weights) {
    lines.push(toCsvLine([w.date, 'Body Weight', `${w.weightKg} kg`, '', '', w.note || '']));
  }

  const runs = [...(db.runs || [])]
    .filter((r) => !cutoffDate || r.date >= cutoffDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const r of runs) {
    const pace = `${r.paceMinPerKm.toFixed(2)} min/km (${r.effort})`;
    lines.push(
      toCsvLine([
        r.date,
        'Run',
        `${r.distanceKm} km`,
        r.durationMin,
        pace,
        [r.route, r.notes].filter(Boolean).join(' · '),
      ])
    );
  }

  return lines.join('\r\n');
}

export function buildFitnessSummaryJson(db: HabitsDatabase, cutoffDate?: string): string {
  const waterMap = db.calTrackWaterCups || {};
  const filteredWater: Record<string, number> = {};
  for (const [k, v] of Object.entries(waterMap)) {
    if (!cutoffDate || k >= cutoffDate) filteredWater[k] = v;
  }

  const payload = {
    app: 'Orbit Hub',
    exportedAt: new Date().toISOString(),
    rangeCutoff: cutoffDate || 'all',
    bodyStats: db.bodyStats || null,
    monthlyRunGoalKm: db.monthlyRunGoalKm,
    workoutSessions: (db.workoutSessions || []).filter((s) => !cutoffDate || s.date >= cutoffDate),
    dietLogs: (db.calTrackLogs || []).filter((l) => !cutoffDate || l.date >= cutoffDate),
    waterCupsByDate: filteredWater,
    bodyWeights: (db.bodyWeights || []).filter((w) => !cutoffDate || w.date >= cutoffDate),
    runs: (db.runs || []).filter((r) => !cutoffDate || r.date >= cutoffDate),
    habits: (db.habits || []).map((h) => ({
      name: h.name,
      targetPerWeek: h.targetPerWeek,
      completedDates: h.completedDates.filter((d) => !cutoffDate || d >= cutoffDate),
    })),
  };

  return JSON.stringify(payload, null, 2);
}

export function downloadFitnessFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

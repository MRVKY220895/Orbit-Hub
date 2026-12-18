import React from 'react';
import { Plus, Trash2, Trophy, Scale, Play, Save, Calendar, Pencil } from 'lucide-react';
import type { HabitsAppController } from './useHabitsApp';

export const HabitsGymTab: React.FC<{ ctx: HabitsAppController }> = ({ ctx }) => {
  const { activeWorkout, db, editPlanDays, editPlanName, editWeightDate, editWeightVal, editingPlan, editingWeightId, exercisePRs, handleAddExerciseToPlan, handleAddPlan, handleDeletePlan, handleDeleteWeight, handleDeleteWorkoutSession, handleLogBodyWeight, handleRemoveExerciseFromPlan, handleSaveActiveWorkout, handleSaveEditedWeight, handleSyncAllSplitsToCalendar, handleUpdatePlanMeta, lastExerciseMap, latestWeight, newExGroup, newExName, newExReps, newExSets, newPlanDays, newPlanName, selectedPlan, setActiveWorkout, setEditPlanDays, setEditPlanName, setEditWeightDate, setEditWeightVal, setEditingPlan, setEditingWeightId, setNewExGroup, setNewExName, setNewExReps, setNewExSets, setNewPlanDays, setNewPlanName, setRestSeconds, setSelectedPlanId, setWeightDate, setWeightInput, setWeightNote, startWorkoutFromPlan, tab, weightDate, weightDelta, weightInput, weightNote } = ctx;
  if (!db) return null;
  return (
    <>
        {tab === 'gym' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 8 cols: Active Workout Logger OR Planned Splits */}
            <div className="lg:col-span-8 space-y-4">
              {activeWorkout ? (
                <div className="rounded-2xl bg-[#12151E] border border-emerald-500/40 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/8">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Live Workout Session
                      </span>
                      <h2 className="text-sm font-bold text-white">{activeWorkout.planName}</h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRestSeconds(60)}
                        className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-amber-300"
                      >
                        60s Rest
                      </button>
                      <button
                        type="button"
                        onClick={() => setRestSeconds(90)}
                        className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-amber-300"
                      >
                        90s Rest
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveWorkout(null)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveActiveWorkout}
                        className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950"
                      >
                        <Save className="w-3.5 h-3.5" /> Finish & Save
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {activeWorkout.exercises.map((ex, exIdx) => (
                      <div key={exIdx} className="rounded-xl bg-[#0B0D12] border border-white/8 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-xs font-bold text-white">{ex.exerciseName}</h3>
                            {lastExerciseMap.get(ex.exerciseName) && (
                              <div className="text-[10px] font-mono-num text-indigo-300 mt-0.5">
                                Last: {lastExerciseMap.get(ex.exerciseName)}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveWorkout((curr) => {
                                if (!curr) return curr;
                                const next = [...curr.exercises];
                                const last = next[exIdx].sets[next[exIdx].sets.length - 1] || {
                                  reps: 10,
                                  weightKg: 0,
                                  done: false,
                                };
                                next[exIdx] = {
                                  ...next[exIdx],
                                  sets: [...next[exIdx].sets, { ...last, done: false }],
                                };
                                return { ...curr, exercises: next };
                              });
                            }}
                            className="text-[11px] text-emerald-400 hover:underline font-semibold"
                          >
                            + Add Set
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {ex.sets.map((st, setIdx) => (
                            <div
                              key={setIdx}
                              className={`grid grid-cols-12 items-center gap-2 px-2 py-1.5 rounded-lg text-xs ${
                                st.done ? 'bg-emerald-500/10' : 'bg-white/[0.02]'
                              }`}
                            >
                              <span className="col-span-2 font-mono-num text-[11px] text-slate-400">
                                Set {setIdx + 1}
                              </span>
                              <div className="col-span-4 flex items-center gap-1">
                                <input
                                  type="number"
                                  step="0.5"
                                  value={st.weightKg}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    setActiveWorkout((curr) => {
                                      if (!curr) return curr;
                                      const next = [...curr.exercises];
                                      const sets = [...next[exIdx].sets];
                                      sets[setIdx] = { ...sets[setIdx], weightKg: val };
                                      next[exIdx] = { ...next[exIdx], sets };
                                      return { ...curr, exercises: next };
                                    });
                                  }}
                                  className="w-full px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white"
                                />
                                <span className="text-[10px] text-slate-400">kg</span>
                              </div>
                              <div className="col-span-4 flex items-center gap-1">
                                <input
                                  type="number"
                                  value={st.reps}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value, 10) || 0;
                                    setActiveWorkout((curr) => {
                                      if (!curr) return curr;
                                      const next = [...curr.exercises];
                                      const sets = [...next[exIdx].sets];
                                      sets[setIdx] = { ...sets[setIdx], reps: val };
                                      next[exIdx] = { ...next[exIdx], sets };
                                      return { ...curr, exercises: next };
                                    });
                                  }}
                                  className="w-full px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white"
                                />
                                <span className="text-[10px] text-slate-400">reps</span>
                              </div>
                              <div className="col-span-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const willBeDone = !st.done;
                                    setActiveWorkout((curr) => {
                                      if (!curr) return curr;
                                      const next = [...curr.exercises];
                                      const sets = [...next[exIdx].sets];
                                      sets[setIdx] = { ...sets[setIdx], done: willBeDone };
                                      next[exIdx] = { ...next[exIdx], sets };
                                      return { ...curr, exercises: next };
                                    });
                                    if (willBeDone) setRestSeconds(90);
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                                    st.done
                                      ? 'bg-emerald-500 text-slate-950'
                                      : 'bg-white/10 text-slate-300 hover:bg-emerald-500/30'
                                  }`}
                                >
                                  {st.done ? 'Done' : 'Check'}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <input
                    type="text"
                    placeholder="Workout notes (energy level, form cues...)"
                    value={activeWorkout.notes}
                    onChange={(e) => setActiveWorkout({ ...activeWorkout, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              ) : (
                /* Planned Workouts Builder & Launcher */
                <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-white">Planned Workout Splits</h2>
                      <p className="text-[11px] text-slate-400">
                        Select, add, edit, or delete splits. Weekdays automatically sync with Calendar (Dumbbell icon).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleSyncAllSplitsToCalendar}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-xs font-semibold text-indigo-300"
                      >
                        <Calendar className="w-3.5 h-3.5" /> Sync All to Calendar
                      </button>
                      {selectedPlan && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditPlanName(selectedPlan.name);
                              setEditPlanDays(selectedPlan.dayLabel);
                              setEditingPlan((v) => !v);
                            }}
                            title="Edit Split Name & Days"
                            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePlan(selectedPlan.id)}
                            title="Delete Split"
                            className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startWorkoutFromPlan(selectedPlan)}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition"
                          >
                            <Play className="w-3.5 h-3.5" /> Start "{selectedPlan.name.split('(')[0].trim()}"
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline Edit Split Name & Days */}
                  {editingPlan && selectedPlan && (
                    <form
                      onSubmit={handleUpdatePlanMeta}
                      className="p-3 rounded-xl bg-[#0B0D12] border border-indigo-500/30 flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        value={editPlanName}
                        onChange={(e) => setEditPlanName(e.target.value)}
                        placeholder="Split name"
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editPlanDays}
                        onChange={(e) => setEditPlanDays(e.target.value)}
                        placeholder="Days (e.g., Mon / Thu)"
                        className="w-36 px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-xs font-bold text-slate-950"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPlan(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                    </form>
                  )}

                  {/* Plan Selector Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {db.workoutPlans.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlanId(p.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          selectedPlan?.id === p.id
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-[#0B0D12] border-white/8 text-slate-400 hover:text-white'
                        }`}
                      >
                        {p.name} <span className="text-[10px] opacity-60">({p.dayLabel})</span>
                      </button>
                    ))}
                  </div>

                  {/* Selected Plan Exercises */}
                  {selectedPlan && (
                    <div className="space-y-2">
                      {selectedPlan.exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-semibold text-white">{ex.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {ex.muscleGroup} · {ex.targetSets} sets × {ex.targetReps} reps
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveExerciseFromPlan(selectedPlan.id, ex.id)}
                            className="p-1 rounded-lg text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      {/* Add Exercise to Selected Plan */}
                      <form onSubmit={handleAddExerciseToPlan} className="grid grid-cols-12 gap-2 pt-2">
                        <input
                          type="text"
                          placeholder="Add exercise (e.g., Deadlift)"
                          value={newExName}
                          onChange={(e) => setNewExName(e.target.value)}
                          className="col-span-12 sm:col-span-4 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                        />
                        <input
                          type="text"
                          placeholder="Muscle"
                          value={newExGroup}
                          onChange={(e) => setNewExGroup(e.target.value)}
                          className="col-span-4 sm:col-span-3 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                        />
                        <input
                          type="number"
                          min={1}
                          value={newExSets}
                          onChange={(e) => setNewExSets(Number(e.target.value))}
                          title="Target sets"
                          className="col-span-3 sm:col-span-2 px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                        />
                        <input
                          type="text"
                          placeholder="Reps"
                          value={newExReps}
                          onChange={(e) => setNewExReps(e.target.value)}
                          className="col-span-3 sm:col-span-2 px-2 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                        />
                        <button
                          type="submit"
                          disabled={!newExName.trim()}
                          className="col-span-2 sm:col-span-1 flex items-center justify-center rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Create New Planned Workout Split with Clickable Weekday Pills */}
                  <form onSubmit={handleAddPlan} className="pt-3 border-t border-white/8 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      + Add New Planned Workout Split
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Split name (e.g., Arms & Core, Upper Body)"
                        value={newPlanName}
                        onChange={(e) => setNewPlanName(e.target.value)}
                        className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />
                      <div className="flex flex-wrap gap-1">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                          const active = newPlanDays.toLowerCase().includes(day.toLowerCase());
                          if (!db) return null;
  return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => {
                                const parts = newPlanDays
                                  .split(/[/,\s]+/)
                                  .map((s) => s.trim())
                                  .filter(Boolean);
                                const next = active
                                  ? parts.filter((p) => p.toLowerCase() !== day.toLowerCase())
                                  : [...parts, day];
                                setNewPlanDays(next.join(' / '));
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                                active
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                  : 'bg-[#0B0D12] border-white/10 text-slate-400 hover:text-white'
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="submit"
                        disabled={!newPlanName.trim()}
                        className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-xs font-bold text-slate-950"
                      >
                        + Add Split
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Recent Workout History */}
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Recent Gym Sessions ({db.workoutSessions.length})
                </h3>
                {db.workoutSessions.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No workouts logged yet. Start a planned split above!</p>
                ) : (
                  <div className="space-y-2">
                    {db.workoutSessions.slice(0, 8).map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">{s.planName}</div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {s.date} · {s.durationMin} min · {s.exercises.length} exercises
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-mono-num font-bold">
                            {s.totalVolumeKg.toLocaleString()} kg vol
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteWorkoutSession(s.id)}
                            title="Delete session"
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 cols: Body Weight Tracker + Exercise PRs */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                    <Scale className="w-3.5 h-3.5 text-indigo-400" /> Body Weight Tracker
                  </div>
                  {latestWeight && (
                    <span className="text-sm font-mono-num font-extrabold text-white">
                      {latestWeight.weightKg} kg
                      {weightDelta !== null && (
                        <span
                          className={`ml-1.5 text-[10px] ${
                            weightDelta <= 0 ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          ({weightDelta > 0 ? '+' : ''}
                          {weightDelta.toFixed(1)})
                        </span>
                      )}
                    </span>
                  )}
                </div>

                <form onSubmit={handleLogBodyWeight} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={weightDate}
                      onChange={(e) => setWeightDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Weight (kg)"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Note (optional)"
                    value={weightNote}
                    onChange={(e) => setWeightNote(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={!weightInput}
                    className="w-full py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-xs font-semibold text-white"
                  >
                    + Log Weight
                  </button>
                </form>

                {db.bodyWeights.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/6 max-h-48 overflow-y-auto">
                    {db.bodyWeights.slice(0, 12).map((bw) => (
                      <div key={bw.id} className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                        {editingWeightId === bw.id ? (
                          <div className="flex items-center gap-1 w-full">
                            <input
                              type="date"
                              value={editWeightDate}
                              onChange={(e) => setEditWeightDate(e.target.value)}
                              className="px-1.5 py-0.5 rounded bg-[#0B0D12] border border-white/10 text-[10px] font-mono-num text-white w-24"
                            />
                            <input
                              type="number"
                              step="0.1"
                              value={editWeightVal}
                              onChange={(e) => setEditWeightVal(e.target.value)}
                              className="px-1.5 py-0.5 rounded bg-[#0B0D12] border border-white/10 text-[10px] font-mono-num text-white w-14"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEditedWeight(bw.id)}
                              className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px]"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="font-mono-num text-slate-400">{bw.date}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-num font-bold text-white">{bw.weightKg} kg</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWeightId(bw.id);
                                  setEditWeightVal(String(bw.weightKg));
                                  setEditWeightDate(bw.date);
                                }}
                                className="p-0.5 text-slate-400 hover:text-indigo-300"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteWeight(bw.id)}
                                className="p-0.5 text-slate-400 hover:text-rose-400"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Trophy className="w-3.5 h-3.5" /> Personal Records (PRs)
                </div>
                {exercisePRs.length === 0 ? (
                  <p className="text-xs text-slate-500">Complete a workout with weights to unlock PR tracking.</p>
                ) : (
                  <div className="space-y-1.5">
                    {exercisePRs.slice(0, 8).map((pr) => (
                      <div
                        key={pr.name}
                        className="p-2 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-200 truncate">{pr.name}</span>
                        <span className="font-mono-num font-bold text-amber-300 shrink-0">
                          {pr.weightKg} kg × {pr.reps}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
    </>
  );
};

import React from 'react';
import { MobileTabDropdown } from '../../shell/MobileTabDropdown';
import {
  BarChart3,
  Dumbbell,
  Flame,
  Footprints,
  LayoutDashboard,
  Utensils,
  X,
} from 'lucide-react';
import type { MicroAppProps } from '../../core/types';
import { BodyWeightSheet } from './parts/BodyWeightSheet';
import { ExerciseGuideSheet } from './parts/ExerciseGuideSheet';
import { ExercisePickerSheet } from './parts/ExercisePickerSheet';
import {
  EditScheduleSheet,
  ExerciseEditSheet,
  PhotoLogSheet,
  PhotoReelSheet,
  SplitEditorSheet,
  SplitExercisesSheet,
  SplitShareSheet,
} from './parts/GymScheduleSheets';
import { SET_TYPE_META, openLifeDeskCalendar } from './parts/habitsMeta';
import { HabitsAnalyticsTab } from './parts/HabitsAnalyticsTab';
import { HabitsDashboardTab } from './parts/HabitsDashboardTab';
import { HabitsGymTab } from './parts/HabitsGymTab';
import { HabitsListTab } from './parts/HabitsListTab';
import { HabitsRunningTab } from './parts/HabitsRunningTab';
import { PlanArchitectSheet } from './parts/PlanArchitectSheet';
import { PlateCalculatorModal } from './parts/PlateCalculatorModal';
import { CalTrackDietTab } from './parts/caltrack/CalTrackDietTab';
import { useCalTrack } from './parts/caltrack/useCalTrack';
import { useHabitsApp } from './parts/useHabitsApp';

const TABS = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard, color: 'text-slate-300' },
  { id: 'gym', label: 'Gym', icon: Dumbbell, color: 'text-emerald-400' },
  { id: 'diet', label: 'Diet', icon: Utensils, color: 'text-sky-400' },
  { id: 'habits', label: 'Habits', icon: Flame, color: 'text-amber-400' },
  { id: 'running', label: 'Run', icon: Footprints, color: 'text-cyan-400' },
  { id: 'analytics', label: 'Stats', icon: BarChart3, color: 'text-indigo-400' },
] as const;

export const HabitsApp: React.FC<MicroAppProps> = (props) => {
  const ctx = useHabitsApp(props);
  const {
    activeDayPlan,
    bodyAnalytics,
    catalog,
    catalogSyncing,
    db,
    editWeightDate,
    editWeightVal,
    editingWeightId,
    getExerciseRefUrl,
    handleAttachCatalogExercise,
    handleAddManualExercise,
    handleDeleteWeight,
    handleImportSplitCode,
    handleLogBodyWeight,
    handleOpenCalendar,
    handleRemoveExerciseFromPlan,
    handleReorderExercisesInPlan,
    handleSaveEditedWeight,
    handleSaveExerciseRefUrl,
    handleSaveFitnessPlan,
    handleSavePhotoSession,
    handleSaveSplitModal,
    handleSaveWeeklySchedule,
    handleSyncFullCatalog,
    handleUpdateExerciseInPlan,
    hideSetLegend,
    latestWeight,
    onNavigate,
    persistPatch,
    resolveCatalogFor,
    restSeconds,
    setEditWeightDate,
    setEditWeightVal,
    setEditingWeightId,
    setLegend,
    setRestSeconds,
    setSheet,
    setTab,
    setWeightDate,
    setWeightInput,
    setWeightNote,
    sheet,
    showToast,
    tab,
    toast,
    weeklySchedule,
    weeklyTrend,
    weightDate,
    weightDelta,
    weightInput,
    weightNote,
  } = ctx;

  const calTrack = useCalTrack({
    profileId: props.profile.id,
    db,
    persistPatch,
    showToast,
    latestWeightKg: latestWeight?.weightKg,
  });

  if (!db) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        Loading Habits & Fitness...
      </div>
    );
  }

  const sheetTitle = (() => {
    if (!sheet) return '';
    switch (sheet.kind) {
      case 'guide':
        return `Form Guide · ${sheet.exerciseName}`;
      case 'picker':
        return sheet.mode === 'browse'
          ? 'Exercise Library'
          : sheet.mode.startsWith('swap')
          ? 'Swap Exercise'
          : 'Add Exercise';
      case 'plate':
        return 'Barbell Plate Calculator';
      case 'schedule':
        return 'Edit Weekly Routine';
      case 'split_editor':
        return sheet.editingId ? 'Edit Workout Split' : 'New Split / Import';
      case 'split_exercises':
        return 'Manage Day Exercises';
      case 'exercise_edit':
        return 'Edit Exercise';
      case 'split_share':
        return 'Share Workout Split';
      case 'photo_log':
        return sheet.attachToLive ? 'Attach Workout Photo' : 'Log Workout Photo';
      case 'photo_reel':
        return 'Progress Photo Reel';
      case 'body_weight':
        return 'Body Weight & History';
      case 'plan_architect':
        return 'Devise & Edit Fitness Plan';
    }
  })();

  const sharePlan =
    sheet?.kind === 'split_share' ? db.workoutPlans.find((p) => p.id === sheet.planId) : undefined;
  const editingPlan =
    sheet?.kind === 'split_editor' && sheet.editingId
      ? db.workoutPlans.find((p) => p.id === sheet.editingId)
      : undefined;
  const managedSplitPlan =
    sheet?.kind === 'split_exercises'
      ? db.workoutPlans.find((p) => p.id === sheet.planId)
      : undefined;
  const editExPlan =
    sheet?.kind === 'exercise_edit'
      ? db.workoutPlans.find((p) => p.id === sheet.planId)
      : undefined;
  const editExItem =
    sheet?.kind === 'exercise_edit' && editExPlan
      ? editExPlan.exercises.find((x) => x.id === sheet.exerciseId)
      : undefined;

  return (
    <div className="flex flex-col h-full w-full max-w-full relative">
      {/* Slim Segmented Header Bar — dropdown on mobile, horizontal strip on desktop */}
      <div className="sticky top-0 z-20 bg-orbit-bg/92 backdrop-blur-md border-b border-white/6 px-3 sm:px-6 py-2 flex items-center justify-start w-full max-w-full">
        <MobileTabDropdown
          ariaLabel="Habits tabs"
          className="w-full"
          activeId={tab}
          onSelect={(id) => setTab(id as typeof tab)}
          options={TABS.map((t) => {
            const Icon = t.icon;
            return {
              id: t.id,
              label: t.label,
              icon: <Icon className="w-4 h-4" />,
            };
          })}
        />
        <div className="hidden sm:flex items-center gap-1.5 min-w-0">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`orbit-tap flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-3.5 py-1 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-medium whitespace-nowrap transition cursor-pointer min-h-[38px] sm:min-h-0 ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-emerald-400' : t.color}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-3.5 sm:py-5 pb-32 sm:pb-16 max-w-7xl w-full mx-auto space-y-4">
        <div key={tab} className="orbit-view-enter space-y-4">
          <HabitsGymTab ctx={ctx} />
          {tab === 'diet' && (
            <CalTrackDietTab
              ct={calTrack}
              goalWeightKg={db.bodyStats?.goalWeightKg}
              heightCm={db.bodyStats?.heightCm}
              onOpenCalendar={onNavigate ? () => openLifeDeskCalendar(onNavigate) : undefined}
            />
          )}
          <HabitsListTab ctx={ctx} />
          <HabitsRunningTab ctx={ctx} />
          <HabitsAnalyticsTab ctx={ctx} />
          <HabitsDashboardTab ctx={ctx} />
        </div>
      </div>

      {/* Floating Rest Timer Dock */}
      {restSeconds > 0 && (
        <div
          role="status"
          className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] sm:bottom-5 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-auto sm:min-w-[320px] z-30 rounded-2xl bg-orbit-card/95 backdrop-blur-md border border-amber-500/60 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-xs font-bold text-white">Rest</span>
            <span className="font-mono-num font-extrabold text-sm text-amber-400">
              {String(Math.floor(restSeconds / 60)).padStart(2, '0')}:
              {String(restSeconds % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRestSeconds((s) => Math.max(1, s - 15))}
              className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-mono-num font-bold text-slate-200 cursor-pointer"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() => setRestSeconds((s) => s + 15)}
              className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] font-mono-num font-bold text-slate-200 cursor-pointer"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => setRestSeconds(0)}
              className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Slide-Up Bottom Sheet / Desktop Modal Host */}
      {sheet && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSheet(null)}
        >
          <div
            role="dialog"
            aria-label={sheetTitle}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              sheet.kind === 'plan_architect' ? 'sm:max-w-2xl max-h-[90vh]' : 'sm:max-w-lg max-h-[86vh]'
            } rounded-t-3xl sm:rounded-2xl bg-orbit-card border-t sm:border border-white/12 shadow-2xl flex flex-col overflow-hidden orbit-sheet-in`}
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/8 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">{sheetTitle}</h3>
              <button
                type="button"
                onClick={() => setSheet(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-xl bg-orbit-bg border border-white/10 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              className={
                sheet.kind === 'plan_architect'
                  ? 'flex-1 flex flex-col min-h-0 overflow-hidden'
                  : 'p-4 overflow-y-auto flex-1'
              }
            >
              {sheet.kind === 'guide' && (
                <ExerciseGuideSheet
                  exerciseName={sheet.exerciseName}
                  catalogItem={resolveCatalogFor(sheet.exerciseName, sheet.catalogId)}
                  refUrl={getExerciseRefUrl(sheet.refKey)}
                  onSaveUrl={(url) => void handleSaveExerciseRefUrl(sheet.refKey, url)}
                />
              )}
              {sheet.kind === 'picker' && (
                <ExercisePickerSheet
                  catalog={catalog}
                  syncing={catalogSyncing}
                  mode={sheet.mode}
                  defaultRestSec={db.bodyStats?.defaultRestSec || 90}
                  onSyncFull={() => void handleSyncFullCatalog()}
                  onSelect={(ex) => void handleAttachCatalogExercise(ex)}
                  onAddManual={(manual) => void handleAddManualExercise(manual)}
                />
              )}
              {sheet.kind === 'plate' && <PlateCalculatorModal initialKg={sheet.initialKg} />}
              {sheet.kind === 'schedule' && weeklySchedule && (
                <EditScheduleSheet
                  plans={db.workoutPlans}
                  schedule={weeklySchedule}
                  onSave={(next) => void handleSaveWeeklySchedule(next)}
                  onEditPlanExercises={(planId) => setSheet({ kind: 'split_exercises', planId })}
                  onCreateSplit={() => setSheet({ kind: 'split_editor' })}
                />
              )}
              {sheet.kind === 'split_exercises' && managedSplitPlan && (
                <SplitExercisesSheet
                  plan={managedSplitPlan}
                  onAddExercise={() =>
                    setSheet({ kind: 'picker', mode: 'add_to_plan', targetPlanId: managedSplitPlan.id })
                  }
                  onEditExercise={(exerciseId) =>
                    setSheet({ kind: 'exercise_edit', planId: managedSplitPlan.id, exerciseId })
                  }
                  onReorderExercises={(fromIdx, toIdx) =>
                    void handleReorderExercisesInPlan(managedSplitPlan.id, fromIdx, toIdx)
                  }
                  onRemoveExercise={(exerciseId) =>
                    void handleRemoveExerciseFromPlan(managedSplitPlan.id, exerciseId)
                  }
                  onBackToSchedule={() => setSheet({ kind: 'schedule' })}
                />
              )}
              {sheet.kind === 'body_weight' && (
                <BodyWeightSheet
                  entries={db.bodyWeights}
                  latestWeight={latestWeight}
                  weightDelta={weightDelta}
                  bmi={bodyAnalytics.bmi}
                  bmiCategory={bodyAnalytics.bmiCategory}
                  kgToGoal={bodyAnalytics.kgToGoal}
                  weightDate={weightDate}
                  weightInput={weightInput}
                  weightNote={weightNote}
                  editingWeightId={editingWeightId}
                  editWeightVal={editWeightVal}
                  editWeightDate={editWeightDate}
                  setWeightDate={setWeightDate}
                  setWeightInput={setWeightInput}
                  setWeightNote={setWeightNote}
                  setEditingWeightId={setEditingWeightId}
                  setEditWeightVal={setEditWeightVal}
                  setEditWeightDate={setEditWeightDate}
                  onLogWeight={(e) => void handleLogBodyWeight(e)}
                  onSaveEditedWeight={(id) => void handleSaveEditedWeight(id)}
                  onDeleteWeight={(id) => void handleDeleteWeight(id)}
                />
              )}
              {sheet.kind === 'exercise_edit' && editExPlan && editExItem && (
                <ExerciseEditSheet
                  exercise={editExItem}
                  onSave={(patch) =>
                    void handleUpdateExerciseInPlan(editExPlan.id, editExItem.id, patch)
                  }
                  onDelete={() => {
                    void handleRemoveExerciseFromPlan(editExPlan.id, editExItem.id);
                    setSheet(null);
                  }}
                />
              )}
              {sheet.kind === 'split_editor' && (
                <SplitEditorSheet
                  editingPlan={editingPlan}
                  onSave={(payload) => void handleSaveSplitModal(payload)}
                  onImportCode={handleImportSplitCode}
                />
              )}
              {sheet.kind === 'split_share' && sharePlan && (
                <SplitShareSheet plan={sharePlan} onNotify={showToast} />
              )}
              {sheet.kind === 'photo_log' && (
                <PhotoLogSheet
                  plans={db.workoutPlans}
                  defaultDate={sheet.defaultDate}
                  defaultPlan={activeDayPlan}
                  attachToLive={sheet.attachToLive}
                  onSave={(payload) => void handleSavePhotoSession(payload)}
                />
              )}
              {sheet.kind === 'photo_reel' && (
                <PhotoReelSheet
                  sessions={db.workoutSessions}
                  onOpenCalendar={
                    onNavigate
                      ? () => {
                          setSheet(null);
                          handleOpenCalendar();
                        }
                      : undefined
                  }
                />
              )}
              {sheet.kind === 'plan_architect' && (
                <PlanArchitectSheet
                  currentWeightKg={latestWeight?.weightKg}
                  bodyStats={db.bodyStats}
                  monthlyRunGoalKm={db.monthlyRunGoalKm}
                  availablePlans={db.workoutPlans}
                  recentAvgWeeklyVolumeKg={(() => {
                    const active = weeklyTrend.filter((w) => w.volumeKg > 0);
                    if (active.length === 0) return 0;
                    return Math.round(active.reduce((s, w) => s + w.volumeKg, 0) / active.length);
                  })()}
                  onSave={(payload) => void handleSaveFitnessPlan(payload)}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {setLegend && (
        <div
          role="status"
          aria-label="Set types W N D F"
          className="orbit-popover-in fixed top-[calc(env(safe-area-inset-top,0px)+3.5rem)] sm:top-16 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,460px)] rounded-2xl bg-orbit-card/98 backdrop-blur-md border border-emerald-500/40 shadow-2xl p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">Set Types (W · N · D · F)</span>
            <button
              type="button"
              onClick={hideSetLegend}
              aria-label="Close set types guide"
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['W', 'N', 'D', 'F'] as const).map((code) => {
              const m = SET_TYPE_META[code];
              const isActive = setLegend.active === code;
              return (
                <div
                  key={code}
                  className={`p-2 rounded-xl border text-left ${
                    isActive ? `${m.badgeCls} ring-1 ring-current` : 'bg-orbit-bg border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <span className={`px-1.5 py-0.5 rounded border text-[10.5px] leading-none ${m.badgeCls}`}>
                      {code}
                    </span>
                    <span>{m.label}</span>
                  </div>
                  <p className="text-[10.5px] text-slate-400 leading-snug mt-1">{m.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed top-[calc(env(safe-area-inset-top,0px)+4rem)] sm:top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

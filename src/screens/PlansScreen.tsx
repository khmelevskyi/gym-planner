import { useState } from 'react';
import { usePlans, useActivePlan, useWorkoutDays, usePlannedExercises, useExercises } from '@/hooks';
import {
  createPlan,
  updatePlan,
  deletePlan,
  setActivePlan,
  createWorkoutDay,
  updateWorkoutDay,
  deleteWorkoutDay,
  addPlannedExercise,
  removePlannedExercise,
} from '@/db/repositories/plan.repo';
import type { TrainingPlan, WorkoutDay, CycleType } from '@/types';

type View = 'list' | 'edit-plan' | 'edit-day' | 'add-exercise';

interface ViewState {
  view: View;
  planId?: string;
  dayId?: string;
}

export function PlansScreen() {
  const plans = usePlans();
  const activePlan = useActivePlan();
  const [viewState, setViewState] = useState<ViewState>({ view: 'list' });

  const selectedPlan = plans?.find((p) => p.id === viewState.planId);
  const workoutDays = useWorkoutDays(viewState.planId);
  const selectedDay = workoutDays?.find((d) => d.id === viewState.dayId);

  // Navigation helpers
  const goToList = () => setViewState({ view: 'list' });
  const goToEditPlan = (planId: string) => setViewState({ view: 'edit-plan', planId });
  const goToEditDay = (planId: string, dayId: string) =>
    setViewState({ view: 'edit-day', planId, dayId });
  const goToAddExercise = (planId: string, dayId: string) =>
    setViewState({ view: 'add-exercise', planId, dayId });

  // Plan CRUD
  const handleCreatePlan = async () => {
    const plan = await createPlan({
      name: 'New Plan',
      cycleType: 'weekly',
      isActive: !activePlan, // Make active if no active plan
    });
    goToEditPlan(plan.id);
  };

  const handleDeletePlan = async (id: string) => {
    if (confirm('Delete this plan and all its workout days?')) {
      await deletePlan(id);
      goToList();
    }
  };

  const handleSetActive = async (id: string) => {
    await setActivePlan(id);
  };

  // Day CRUD
  const handleCreateDay = async (planId: string) => {
    const day = await createWorkoutDay({
      planId,
      name: `Day ${String.fromCharCode(65 + (workoutDays?.length ?? 0))}`, // Day A, B, C...
    });
    goToEditDay(planId, day.id);
  };

  const handleDeleteDay = async (dayId: string) => {
    if (confirm('Delete this workout day?')) {
      await deleteWorkoutDay(dayId);
      if (viewState.planId) {
        goToEditPlan(viewState.planId);
      }
    }
  };

  // Render based on view state
  switch (viewState.view) {
    case 'edit-plan':
      return selectedPlan ? (
        <PlanEditor
          plan={selectedPlan}
          days={workoutDays ?? []}
          isActive={activePlan?.id === selectedPlan.id}
          onBack={goToList}
          onDelete={() => handleDeletePlan(selectedPlan.id)}
          onSetActive={() => handleSetActive(selectedPlan.id)}
          onAddDay={() => handleCreateDay(selectedPlan.id)}
          onEditDay={(dayId) => goToEditDay(selectedPlan.id, dayId)}
          onDeleteDay={handleDeleteDay}
        />
      ) : null;

    case 'edit-day':
      return selectedDay && viewState.planId ? (
        <DayEditor
          day={selectedDay}
          onBack={() => goToEditPlan(viewState.planId!)}
          onAddExercise={() => goToAddExercise(viewState.planId!, selectedDay.id)}
        />
      ) : null;

    case 'add-exercise':
      return viewState.dayId ? (
        <ExerciseSelector
          dayId={viewState.dayId}
          onBack={() => goToEditDay(viewState.planId!, viewState.dayId!)}
        />
      ) : null;

    default:
      return (
        <PlansList
          plans={plans ?? []}
          activePlanId={activePlan?.id}
          onCreatePlan={handleCreatePlan}
          onEditPlan={goToEditPlan}
          onSetActive={handleSetActive}
        />
      );
  }
}

// --- Sub-components ---

interface PlansListProps {
  plans: TrainingPlan[];
  activePlanId?: string;
  onCreatePlan: () => void;
  onEditPlan: (id: string) => void;
  onSetActive: (id: string) => void;
}

function PlansList({ plans, activePlanId, onCreatePlan, onEditPlan, onSetActive }: PlansListProps) {
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Training Plans</h1>
        <button onClick={onCreatePlan} className="btn-primary">
          + New
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="card text-center py-12 space-y-4">
          <div className="text-5xl">📋</div>
          <div>
            <h2 className="text-xl font-semibold text-white">No Plans Yet</h2>
            <p className="text-gray-400 mt-1">Create your first training plan</p>
          </div>
          <button onClick={onCreatePlan} className="btn-primary">
            Create Plan
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {plans.map((plan) => (
            <div key={plan.id} className="card flex items-center gap-4">
              <button
                onClick={() => onSetActive(plan.id)}
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                  plan.id === activePlanId
                    ? 'border-accent bg-accent'
                    : 'border-gray-600 hover:border-gray-400'
                }`}
              >
                {plan.id === activePlanId && (
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </button>

              <button onClick={() => onEditPlan(plan.id)} className="flex-1 text-left">
                <h3 className="font-semibold text-white">{plan.name}</h3>
                <p className="text-sm text-gray-500 capitalize">{plan.cycleType}</p>
              </button>

              <ChevronRightIcon />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface PlanEditorProps {
  plan: TrainingPlan;
  days: WorkoutDay[];
  isActive: boolean;
  onBack: () => void;
  onDelete: () => void;
  onSetActive: () => void;
  onAddDay: () => void;
  onEditDay: (dayId: string) => void;
  onDeleteDay: (dayId: string) => void;
}

function PlanEditor({
  plan,
  days,
  isActive,
  onBack,
  onDelete,
  onSetActive,
  onAddDay,
  onEditDay,
  onDeleteDay,
}: PlanEditorProps) {
  const [name, setName] = useState(plan.name);
  const [cycleType, setCycleType] = useState<CycleType>(plan.cycleType);

  const handleSaveName = async () => {
    if (name.trim() !== plan.name) {
      await updatePlan({ id: plan.id, name: name.trim() });
    }
  };

  const handleCycleChange = async (newCycle: CycleType) => {
    setCycleType(newCycle);
    await updatePlan({ id: plan.id, cycleType: newCycle });
  };

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="btn-ghost p-2">
          <ChevronLeftIcon />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1">Edit Plan</h1>
      </div>

      {/* Plan name */}
      <div>
        <label className="block text-sm font-medium text-gray-400 mb-2">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleSaveName}
          className="input"
        />
      </div>

      {/* Cycle type */}
      <div>
        <label className="block text-sm font-medium text-gray-400 mb-2">Cycle</label>
        <div className="grid grid-cols-3 gap-2">
          {(['weekly', 'biweekly', 'monthly'] as CycleType[]).map((cycle) => (
            <button
              key={cycle}
              onClick={() => handleCycleChange(cycle)}
              className={`btn ${
                cycleType === cycle ? 'btn-primary' : 'btn-secondary'
              } capitalize`}
            >
              {cycle}
            </button>
          ))}
        </div>
      </div>

      {/* Workout days */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-400">Workout Days</label>
          <button onClick={onAddDay} className="text-accent text-sm font-medium">
            + Add Day
          </button>
        </div>

        {days.length === 0 ? (
          <div className="card text-center py-8 text-gray-500">
            No workout days yet
          </div>
        ) : (
          <div className="space-y-2">
            {days.map((day, index) => (
              <div key={day.id} className="card flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-surface-600 flex items-center justify-center text-sm font-medium text-gray-300">
                  {index + 1}
                </span>
                <button onClick={() => onEditDay(day.id)} className="flex-1 text-left">
                  <span className="font-medium text-white">{day.name}</span>
                </button>
                <button
                  onClick={() => onDeleteDay(day.id)}
                  className="p-2 text-gray-500 hover:text-danger"
                >
                  <TrashIcon />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="space-y-2 pt-4">
        {!isActive && (
          <button onClick={onSetActive} className="btn-primary w-full">
            Set as Active Plan
          </button>
        )}
        <button onClick={onDelete} className="btn-danger w-full">
          Delete Plan
        </button>
      </div>
    </div>
  );
}

interface DayEditorProps {
  day: WorkoutDay;
  onBack: () => void;
  onAddExercise: () => void;
}

function DayEditor({ day, onBack, onAddExercise }: DayEditorProps) {
  const [name, setName] = useState(day.name);
  const plannedExercises = usePlannedExercises(day.id);
  const exercises = useExercises();

  const handleSaveName = async () => {
    if (name.trim() !== day.name) {
      await updateWorkoutDay({ id: day.id, name: name.trim() });
    }
  };

  const handleRemoveExercise = async (id: string) => {
    await removePlannedExercise(id);
  };

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="btn-ghost p-2">
          <ChevronLeftIcon />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1">Edit Day</h1>
      </div>

      {/* Day name */}
      <div>
        <label className="block text-sm font-medium text-gray-400 mb-2">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleSaveName}
          className="input"
        />
      </div>

      {/* Exercises */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-400">Exercises</label>
          <button onClick={onAddExercise} className="text-accent text-sm font-medium">
            + Add
          </button>
        </div>

        {!plannedExercises?.length ? (
          <div className="card text-center py-8 text-gray-500">
            No exercises added
          </div>
        ) : (
          <div className="space-y-2">
            {plannedExercises.map((planned, index) => {
              const exercise = exercises?.find((e) => e.id === planned.exerciseId);
              return (
                <div key={planned.id} className="card flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-surface-600 flex items-center justify-center text-sm font-medium text-gray-300">
                    {index + 1}
                  </span>
                  <div className="flex-1">
                    <span className="font-medium text-white">{exercise?.name}</span>
                    {(planned.targetSets || planned.targetReps) && (
                      <p className="text-sm text-gray-500">
                        {planned.targetSets} × {planned.targetReps}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => handleRemoveExercise(planned.id)}
                    className="p-2 text-gray-500 hover:text-danger"
                  >
                    <TrashIcon />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface ExerciseSelectorProps {
  dayId: string;
  onBack: () => void;
}

function ExerciseSelector({ dayId, onBack }: ExerciseSelectorProps) {
  const exercises = useExercises();
  const [search, setSearch] = useState('');
  const [targetSets, setTargetSets] = useState('3');
  const [targetReps, setTargetReps] = useState('8-12');

  const filteredExercises = exercises?.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = async (exerciseId: string) => {
    await addPlannedExercise({
      workoutDayId: dayId,
      exerciseId,
      targetSets: parseInt(targetSets) || undefined,
      targetReps: targetReps || undefined,
    });
    onBack();
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="btn-ghost p-2">
          <ChevronLeftIcon />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1">Add Exercise</h1>
      </div>

      {/* Defaults */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Sets</label>
          <input
            type="text"
            value={targetSets}
            onChange={(e) => setTargetSets(e.target.value)}
            className="input text-center"
            placeholder="3"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Reps</label>
          <input
            type="text"
            value={targetReps}
            onChange={(e) => setTargetReps(e.target.value)}
            className="input text-center"
            placeholder="8-12"
          />
        </div>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search exercises..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="input"
      />

      {/* Exercise list */}
      <div className="space-y-2">
        {filteredExercises?.map((exercise) => (
          <button
            key={exercise.id}
            onClick={() => handleSelect(exercise.id)}
            className="card w-full text-left hover:border-accent/50 transition-colors"
          >
            <span className="font-medium text-white">{exercise.name}</span>
          </button>
        ))}
        {filteredExercises?.length === 0 && (
          <p className="text-center text-gray-500 py-8">No exercises found</p>
        )}
      </div>
    </div>
  );
}

// Icons
function ChevronLeftIcon() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}


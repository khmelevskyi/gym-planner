import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSession, useWorkoutDay, useExerciseLogs, usePlannedExercises, useExercises } from '@/hooks';
import {
  addExerciseLog,
  addSet,
  updateSet,
  removeSet,
  completeSession,
  cancelSession,
} from '@/db/repositories/session.repo';
import type { ExerciseLog, SetLog, Exercise, PlannedExercise } from '@/types';

export function WorkoutScreen() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const session = useSession(sessionId);
  const workoutDay = useWorkoutDay(session?.workoutDayId);
  const exerciseLogs = useExerciseLogs(sessionId);
  const plannedExercises = usePlannedExercises(workoutDay?.id);
  const allExercises = useExercises();

  const [showExercisePicker, setShowExercisePicker] = useState(false);

  if (!session || !workoutDay) {
    return <LoadingState />;
  }

  // If session is completed, redirect to history
  if (session.status === 'completed') {
    navigate('/history', { replace: true });
    return null;
  }

  const handleAddExercise = async (exerciseId: string, plannedExerciseId?: string) => {
    if (!sessionId) return;
    await addExerciseLog({ sessionId, exerciseId, plannedExerciseId });
    setShowExercisePicker(false);
  };

  const handleComplete = async () => {
    if (!sessionId) return;
    await completeSession(sessionId);
    navigate('/today', { replace: true });
  };

  const handleCancel = async () => {
    if (!sessionId) return;
    if (confirm('Cancel this workout? All logged sets will be deleted.')) {
      await cancelSession(sessionId);
      navigate('/today', { replace: true });
    }
  };

  if (showExercisePicker) {
    return (
      <ExercisePicker
        exercises={allExercises ?? []}
        plannedExercises={plannedExercises ?? []}
        loggedExerciseIds={exerciseLogs?.map((l) => l.exerciseId) ?? []}
        onSelect={handleAddExercise}
        onClose={() => setShowExercisePicker(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-surface-900">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-surface-800/95 backdrop-blur-lg border-b border-surface-600/50 px-4 py-3">
        <div className="flex items-center justify-between">
          <button onClick={handleCancel} className="btn-ghost text-gray-400">
            Cancel
          </button>
          <h1 className="font-semibold text-white">{workoutDay.name}</h1>
          <button onClick={handleComplete} className="btn-primary py-2 px-4">
            Finish
          </button>
        </div>
      </header>

      {/* Exercise logs */}
      <div className="p-4 space-y-4 pb-24">
        {exerciseLogs?.map((log) => {
          const exercise = allExercises?.find((e) => e.id === log.exerciseId);
          const planned = plannedExercises?.find((p) => p.id === log.plannedExerciseId);
          return (
            <ExerciseLogCard
              key={log.id}
              log={log}
              exercise={exercise}
              plannedExercise={planned}
            />
          );
        })}

        {/* Empty state */}
        {!exerciseLogs?.length && (
          <div className="card text-center py-12 space-y-4">
            <div className="text-5xl">📝</div>
            <p className="text-gray-400">No exercises logged yet</p>
          </div>
        )}
      </div>

      {/* Floating add button */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2">
        <button
          onClick={() => setShowExercisePicker(true)}
          className="btn-primary shadow-lg shadow-accent/25 flex items-center gap-2 px-6"
        >
          <PlusIcon />
          Add Exercise
        </button>
      </div>
    </div>
  );
}

// --- Sub-components ---

function LoadingState() {
  return (
    <div className="min-h-screen bg-surface-900 flex items-center justify-center">
      <div className="text-gray-400">Loading...</div>
    </div>
  );
}

interface ExerciseLogCardProps {
  log: ExerciseLog;
  exercise: Exercise | undefined;
  plannedExercise: PlannedExercise | undefined;
}

function ExerciseLogCard({ log, exercise, plannedExercise }: ExerciseLogCardProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const handleAddSet = async () => {
    // Default to last set's weight/reps or zeros
    const lastSet = log.sets[log.sets.length - 1];
    await addSet(log.id, {
      reps: lastSet?.reps ?? 0,
      weight: lastSet?.weight ?? 0,
      isWarmup: false,
      rpe: undefined,
    });
  };

  return (
    <div className="card space-y-3">
      {/* Exercise header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between"
      >
        <div className="text-left">
          <h3 className="font-semibold text-white">{exercise?.name ?? 'Unknown Exercise'}</h3>
          {plannedExercise && (
            <p className="text-sm text-gray-500">
              Target: {plannedExercise.targetSets} × {plannedExercise.targetReps}
            </p>
          )}
        </div>
        <span className="text-gray-500">{isExpanded ? '▲' : '▼'}</span>
      </button>

      {isExpanded && (
        <>
          {/* Sets table */}
          <div className="space-y-2">
            {/* Header */}
            <div className="grid grid-cols-12 gap-2 text-xs text-gray-500 px-2">
              <div className="col-span-2">Set</div>
              <div className="col-span-4 text-center">Weight</div>
              <div className="col-span-4 text-center">Reps</div>
              <div className="col-span-2"></div>
            </div>

            {/* Set rows */}
            {log.sets.map((set) => (
              <SetRow key={set.setNumber} logId={log.id} set={set} />
            ))}

            {/* Empty state for sets */}
            {log.sets.length === 0 && (
              <p className="text-center text-gray-500 py-4 text-sm">No sets logged</p>
            )}
          </div>

          {/* Add set button */}
          <button onClick={handleAddSet} className="btn-secondary w-full text-sm py-2">
            + Add Set
          </button>
        </>
      )}
    </div>
  );
}

interface SetRowProps {
  logId: string;
  set: SetLog;
}

function SetRow({ logId, set }: SetRowProps) {
  const [weight, setWeight] = useState(set.weight.toString());
  const [reps, setReps] = useState(set.reps.toString());

  const handleBlur = async (field: 'weight' | 'reps', value: string) => {
    const numValue = parseFloat(value) || 0;
    if (field === 'weight' && numValue !== set.weight) {
      await updateSet(logId, set.setNumber, { weight: numValue });
    } else if (field === 'reps' && numValue !== set.reps) {
      await updateSet(logId, set.setNumber, { reps: numValue });
    }
  };

  const handleRemove = async () => {
    await removeSet(logId, set.setNumber);
  };

  return (
    <div className="grid grid-cols-12 gap-2 items-center">
      <div className="col-span-2 text-center">
        <span
          className={`inline-flex items-center justify-center w-8 h-8 rounded-lg text-sm font-medium ${
            set.isWarmup ? 'bg-warning/20 text-warning' : 'bg-surface-600 text-gray-300'
          }`}
        >
          {set.isWarmup ? 'W' : set.setNumber}
        </span>
      </div>

      <div className="col-span-4">
        <input
          type="number"
          inputMode="decimal"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          onBlur={() => handleBlur('weight', weight)}
          className="input text-center py-2 text-sm"
        />
      </div>

      <div className="col-span-4">
        <input
          type="number"
          inputMode="numeric"
          value={reps}
          onChange={(e) => setReps(e.target.value)}
          onBlur={() => handleBlur('reps', reps)}
          className="input text-center py-2 text-sm"
        />
      </div>

      <div className="col-span-2 text-center">
        <button onClick={handleRemove} className="p-2 text-gray-500 hover:text-danger">
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

interface ExercisePickerProps {
  exercises: Exercise[];
  plannedExercises: PlannedExercise[];
  loggedExerciseIds: string[];
  onSelect: (exerciseId: string, plannedExerciseId?: string) => void;
  onClose: () => void;
}

function ExercisePicker({
  exercises,
  plannedExercises,
  loggedExerciseIds,
  onSelect,
  onClose,
}: ExercisePickerProps) {
  const [search, setSearch] = useState('');

  // Planned exercises that haven't been logged yet
  const unloggedPlanned = plannedExercises.filter(
    (p) => !loggedExerciseIds.includes(p.exerciseId)
  );

  // All exercises filtered by search
  const filteredExercises = exercises.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-surface-900">
      <header className="sticky top-0 z-10 bg-surface-800/95 backdrop-blur-lg border-b border-surface-600/50 px-4 py-3">
        <div className="flex items-center justify-between mb-3">
          <h1 className="font-semibold text-white">Add Exercise</h1>
          <button onClick={onClose} className="btn-ghost">
            Cancel
          </button>
        </div>
        <input
          type="text"
          placeholder="Search exercises..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input"
          autoFocus
        />
      </header>

      <div className="p-4 space-y-6">
        {/* Planned exercises section */}
        {unloggedPlanned.length > 0 && !search && (
          <div>
            <h2 className="text-sm font-medium text-gray-500 mb-2">From Your Plan</h2>
            <div className="space-y-2">
              {unloggedPlanned.map((planned) => {
                const exercise = exercises.find((e) => e.id === planned.exerciseId);
                return (
                  <button
                    key={planned.id}
                    onClick={() => onSelect(planned.exerciseId, planned.id)}
                    className="card w-full text-left hover:border-accent/50 transition-colors"
                  >
                    <div className="font-semibold text-white">{exercise?.name}</div>
                    <div className="text-sm text-gray-500">
                      {planned.targetSets} × {planned.targetReps}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* All exercises section */}
        <div>
          <h2 className="text-sm font-medium text-gray-500 mb-2">All Exercises</h2>
          <div className="space-y-2">
            {filteredExercises.map((exercise) => (
              <button
                key={exercise.id}
                onClick={() => onSelect(exercise.id)}
                className="card w-full text-left hover:border-accent/50 transition-colors"
              >
                <div className="font-semibold text-white">{exercise.name}</div>
              </button>
            ))}
            {filteredExercises.length === 0 && (
              <p className="text-center text-gray-500 py-8">No exercises found</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Icons
function PlusIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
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


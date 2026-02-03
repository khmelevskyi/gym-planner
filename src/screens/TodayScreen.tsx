import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useActivePlan, useWorkoutDays, useInProgressSession } from '@/hooks';
import { getWorkoutSchedule, type WorkoutScheduleResult } from '@/services';
import { startSession } from '@/db/repositories/session.repo';

export function TodayScreen() {
  const navigate = useNavigate();
  const activePlan = useActivePlan();
  const workoutDays = useWorkoutDays(activePlan?.id);
  const inProgressSession = useInProgressSession();
  
  const [schedule, setSchedule] = useState<WorkoutScheduleResult | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch workout schedule
  useEffect(() => {
    getWorkoutSchedule().then((result) => {
      setSchedule(result);
      setLoading(false);
    });
  }, [activePlan, workoutDays]);

  // Handle starting a new workout
  const handleStartWorkout = async () => {
    if (!schedule?.workoutDay || !activePlan) return;

    const session = await startSession(schedule.workoutDay.id, activePlan.id);
    navigate(`/workout/${session.id}`);
  };

  // Handle resuming in-progress workout
  const handleResumeWorkout = () => {
    if (inProgressSession) {
      navigate(`/workout/${inProgressSession.id}`);
    }
  };

  if (loading) {
    return <LoadingState />;
  }

  // No active plan
  if (!activePlan) {
    return <NoPlanState />;
  }

  // No workout days configured
  if (!workoutDays?.length) {
    return <NoWorkoutDaysState planName={activePlan.name} />;
  }

  // Has in-progress session
  if (inProgressSession && schedule?.workoutDay) {
    return (
      <div className="p-4 space-y-6">
        <Header />
        <InProgressCard
          workoutName={schedule.workoutDay.name}
          onResume={handleResumeWorkout}
        />
      </div>
    );
  }

  // Normal state - show today's workout
  return (
    <div className="p-4 space-y-6">
      <Header />
      
      {schedule?.alreadyTrainedToday ? (
        <RestDayCard 
          workoutsToday={schedule.workoutsCompletedToday}
          nextWorkout={schedule.workoutDay?.name}
        />
      ) : (
        <TodaysWorkoutCard
          workoutDay={schedule?.workoutDay}
          planName={activePlan.name}
          onStart={handleStartWorkout}
        />
      )}

      <QuickStats />
    </div>
  );
}

// --- Sub-components ---

function Header() {
  const today = new Date();
  const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });
  const dateStr = today.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  return (
    <div className="pt-2">
      <p className="text-gray-500 text-sm">{dayName}</p>
      <h1 className="text-2xl font-bold text-white">{dateStr}</h1>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="p-4 space-y-6">
      <div className="pt-2 space-y-2">
        <div className="h-4 w-20 bg-surface-700 rounded animate-pulse" />
        <div className="h-8 w-32 bg-surface-700 rounded animate-pulse" />
      </div>
      <div className="card h-48 animate-pulse bg-surface-700" />
    </div>
  );
}

function NoPlanState() {
  const navigate = useNavigate();

  return (
    <div className="p-4 space-y-6">
      <Header />
      <div className="card text-center py-12 space-y-4">
        <div className="text-5xl">📋</div>
        <div>
          <h2 className="text-xl font-semibold text-white">No Active Plan</h2>
          <p className="text-gray-400 mt-1">Create a training plan to get started</p>
        </div>
        <button onClick={() => navigate('/plans')} className="btn-primary">
          Create Plan
        </button>
      </div>
    </div>
  );
}

function NoWorkoutDaysState({ planName }: { planName: string }) {
  const navigate = useNavigate();

  return (
    <div className="p-4 space-y-6">
      <Header />
      <div className="card text-center py-12 space-y-4">
        <div className="text-5xl">🏋️</div>
        <div>
          <h2 className="text-xl font-semibold text-white">{planName}</h2>
          <p className="text-gray-400 mt-1">Add workout days to your plan</p>
        </div>
        <button onClick={() => navigate('/plans')} className="btn-primary">
          Edit Plan
        </button>
      </div>
    </div>
  );
}

interface TodaysWorkoutCardProps {
  workoutDay: { id: string; name: string } | null | undefined;
  planName: string;
  onStart: () => void;
}

function TodaysWorkoutCard({ workoutDay, planName, onStart }: TodaysWorkoutCardProps) {
  if (!workoutDay) return null;

  return (
    <div className="card space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-accent font-medium">{planName}</p>
          <h2 className="text-2xl font-bold text-white mt-1">{workoutDay.name}</h2>
        </div>
        <span className="badge bg-accent/20 text-accent">Today</span>
      </div>

      <button onClick={onStart} className="btn-primary w-full text-lg py-4">
        Start Workout
      </button>
    </div>
  );
}

interface InProgressCardProps {
  workoutName: string;
  onResume: () => void;
}

function InProgressCard({ workoutName, onResume }: InProgressCardProps) {
  return (
    <div className="card border-warning/50 space-y-4">
      <div className="flex items-center gap-3">
        <span className="w-3 h-3 bg-warning rounded-full animate-pulse" />
        <span className="text-warning font-medium">Workout in Progress</span>
      </div>

      <h2 className="text-2xl font-bold text-white">{workoutName}</h2>

      <button onClick={onResume} className="btn-primary w-full text-lg py-4">
        Resume Workout
      </button>
    </div>
  );
}

interface RestDayCardProps {
  workoutsToday: number;
  nextWorkout: string | undefined;
}

function RestDayCard({ workoutsToday, nextWorkout }: RestDayCardProps) {
  return (
    <div className="card bg-gradient-to-br from-surface-800 to-surface-700 space-y-4">
      <div className="text-center py-4">
        <div className="text-5xl mb-4">💪</div>
        <h2 className="text-2xl font-bold text-white">Great Work!</h2>
        <p className="text-gray-400 mt-2">
          You completed {workoutsToday} workout{workoutsToday > 1 ? 's' : ''} today
        </p>
      </div>

      {nextWorkout && (
        <div className="bg-surface-900/50 rounded-xl p-4">
          <p className="text-sm text-gray-500">Next workout</p>
          <p className="text-lg font-semibold text-white">{nextWorkout}</p>
        </div>
      )}
    </div>
  );
}

function QuickStats() {
  // This could be expanded with actual stats from the database
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="card text-center">
        <p className="text-3xl font-bold text-white">0</p>
        <p className="text-sm text-gray-500">This Week</p>
      </div>
      <div className="card text-center">
        <p className="text-3xl font-bold text-white">0</p>
        <p className="text-sm text-gray-500">This Month</p>
      </div>
    </div>
  );
}


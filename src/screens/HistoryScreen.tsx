import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/schema';
import { useWorkoutDay } from '@/hooks';
import type { WorkoutSession } from '@/types';

export function HistoryScreen() {
  // Get all completed sessions grouped by date
  const sessions = useLiveQuery(
    () =>
      db.workoutSessions
        .where('status')
        .anyOf(['completed', 'skipped'])
        .reverse()
        .sortBy('completedAt'),
    []
  );

  // Group sessions by date
  const groupedSessions = groupByDate(sessions ?? []);

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-2xl font-bold text-white">History</h1>

      {sessions?.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedSessions).map(([date, dateSessions]) => (
            <div key={date}>
              <h2 className="text-sm font-medium text-gray-500 mb-2">{date}</h2>
              <div className="space-y-2">
                {dateSessions.map((session) => (
                  <SessionCard key={session.id} session={session} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="card text-center py-12 space-y-4">
      <div className="text-5xl">📊</div>
      <div>
        <h2 className="text-xl font-semibold text-white">No Workout History</h2>
        <p className="text-gray-400 mt-1">Complete a workout to see it here</p>
      </div>
    </div>
  );
}

interface SessionCardProps {
  session: WorkoutSession;
}

function SessionCard({ session }: SessionCardProps) {
  const workoutDay = useWorkoutDay(session.workoutDayId);

  const duration = session.completedAt && session.startedAt
    ? formatDuration(session.completedAt - session.startedAt)
    : null;

  const time = session.completedAt
    ? new Date(session.completedAt).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-white">
            {workoutDay?.name ?? 'Unknown Workout'}
          </h3>
          <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
            {time && <span>{time}</span>}
            {duration && (
              <>
                <span>•</span>
                <span>{duration}</span>
              </>
            )}
          </div>
        </div>

        {session.status === 'skipped' ? (
          <span className="badge bg-warning/20 text-warning">Skipped</span>
        ) : (
          <span className="badge bg-success/20 text-success">Done</span>
        )}
      </div>
    </div>
  );
}

// --- Helpers ---

function groupByDate(sessions: WorkoutSession[]): Record<string, WorkoutSession[]> {
  const groups: Record<string, WorkoutSession[]> = {};

  sessions.forEach((session) => {
    if (!session.completedAt) return;

    const date = new Date(session.completedAt);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let dateKey: string;
    if (isSameDay(date, today)) {
      dateKey = 'Today';
    } else if (isSameDay(date, yesterday)) {
      dateKey = 'Yesterday';
    } else if (isWithinDays(date, 7)) {
      dateKey = date.toLocaleDateString('en-US', { weekday: 'long' });
    } else {
      dateKey = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    }

    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push(session);
  });

  return groups;
}

function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

function isWithinDays(date: Date, days: number): boolean {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  return diff < days * 24 * 60 * 60 * 1000;
}

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}


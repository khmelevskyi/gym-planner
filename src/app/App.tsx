import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './AppShell';
import { TodayScreen } from '@/screens/TodayScreen';
import { ExercisesScreen } from '@/screens/ExercisesScreen';
import { WorkoutScreen } from '@/screens/WorkoutScreen';
import { HistoryScreen } from '@/screens/HistoryScreen';
import { PlansScreen } from '@/screens/PlansScreen';
import { PWAUpdatePrompt } from '@/components/PWAUpdatePrompt';

export function App() {
  return (
    <>
      <Routes>
        {/* Main app with bottom navigation */}
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/today" replace />} />
          <Route path="today" element={<TodayScreen />} />
          <Route path="exercises" element={<ExercisesScreen />} />
          <Route path="history" element={<HistoryScreen />} />
          <Route path="plans" element={<PlansScreen />} />
        </Route>
        
        {/* Full-screen workout logging (no bottom nav) */}
        <Route path="workout/:sessionId" element={<WorkoutScreen />} />
      </Routes>
      
      {/* PWA update notification */}
      <PWAUpdatePrompt />
    </>
  );
}


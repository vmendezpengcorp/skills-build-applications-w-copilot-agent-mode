import { CapabilityCard } from './CapabilityCard.js';
import { useApiResource } from '../api/useApiResource.js';

type Workout = { title: string; focus: string; minutes: number; difficulty: string; reason: string };
type WorkoutResponse = { suggestions: Workout[] };
const userEmail = 'mona@example.com';

export default function Workouts() {
  const resource = useApiResource<WorkoutResponse>(`/api/workouts/suggestions/${encodeURIComponent(userEmail)}`);
  return <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns.">
    {resource.status === 'loading' && <p role="status">Loading workout suggestions...</p>}
    {resource.status === 'error' && <p role="alert">Unable to load workout suggestions: {resource.message}</p>}
    {resource.status === 'success' && (resource.data.suggestions.length === 0
      ? <p>No workout suggestions yet.</p>
      : <ul>{resource.data.suggestions.map((workout) => <li key={workout.title}>
        <strong>{workout.title}</strong> - {workout.focus}, {workout.minutes} minutes, {workout.difficulty}.
        <p>{workout.reason}</p>
      </li>)}</ul>)}
  </CapabilityCard>;
}

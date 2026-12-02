import { CapabilityCard } from './CapabilityCard.js';
import { useApiResource } from '../api/useApiResource.js';

type Team = { name: string; mascot?: string; members: string[] };
type TeamResponse = { teams: Team[] };

export default function Teams() {
  const resource = useApiResource<TeamResponse>('/api/teams');
  return <CapabilityCard title="Teams" description="Manage teams and members.">
    {resource.status === 'loading' && <p role="status">Loading teams...</p>}
    {resource.status === 'error' && <p role="alert">Unable to load teams: {resource.message}</p>}
    {resource.status === 'success' && (resource.data.teams.length === 0
      ? <p>No teams yet.</p>
      : <ul>{resource.data.teams.map((team) => <li key={team.name}>
        <strong>{team.name}</strong>{team.mascot ? ` - ${team.mascot}` : ''}
        {team.members.length > 0 && <span> ({team.members.join(', ')})</span>}
      </li>)}</ul>)}
  </CapabilityCard>;
}

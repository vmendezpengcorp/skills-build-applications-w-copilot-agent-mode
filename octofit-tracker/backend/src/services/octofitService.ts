import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

type ActivityInput = {
  userId: string;
  teamId: string;
  type: string;
  minutes: number;
};

type TeamInput = {
  name: string;
  mascot: string;
  members?: string[];
};

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function isObjectIdArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isObjectId);
}

function parseActivityInput(input: unknown): ActivityInput {
  if (!isRecord(input)
    || !isObjectId(input.userId)
    || !isObjectId(input.teamId)
    || typeof input.type !== 'string'
    || input.type.trim().length === 0
    || typeof input.minutes !== 'number'
    || !Number.isFinite(input.minutes)
    || input.minutes < 1) {
    throw httpError(400, 'Provide valid userId, teamId, type, and minutes');
  }
  return { userId: input.userId, teamId: input.teamId, type: input.type.trim(), minutes: input.minutes };
}

function parseTeamInput(input: unknown): TeamInput {
  if (!isRecord(input)
    || typeof input.name !== 'string'
    || input.name.trim().length === 0
    || typeof input.mascot !== 'string'
    || input.mascot.trim().length === 0
    || (input.members !== undefined && !isObjectIdArray(input.members))) {
    throw httpError(400, 'Provide a team name, mascot, and valid member IDs');
  }
  return {
    name: input.name.trim(),
    mascot: input.mascot.trim(),
    members: input.members,
  };
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  const { userId, teamId, type, minutes } = parseActivityInput(input);
  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) throw httpError(404, 'User or team not found');
  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  const { name, mascot, members = [] } = parseTeamInput(input);
  const memberIds = [...new Set(members)];
  if (memberIds.length > 0) {
    const existingMembers = await User.countDocuments({ _id: { $in: memberIds } });
    if (existingMembers !== memberIds.length) throw httpError(404, 'One or more team members were not found');
  }
  return Team.create({ name, mascot, members: memberIds });
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().lean(),
    Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map(totals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: pointsByTeam.get(team._id.toString()) ?? 0 }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw httpError(404, 'User not found');

  const [workouts, recentActivities] = await Promise.all([
    Workout.find().lean(),
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(5).lean(),
  ]);
  const goalMatch = workouts.filter((workout) => workout.focus.toLowerCase() === user.fitnessGoal.toLowerCase());
  const recentMatch = recentActivities
    .map((activity) => {
      const activityType = activity.type.trim().toLowerCase();
      const focus = ['run', 'cycle', 'walk'].includes(activityType) ? 'endurance' : activityType;
      return { activity, workouts: workouts.filter((workout) => workout.focus.toLowerCase() === focus) };
    })
    .find((match) => match.workouts.length > 0);
  const selected = goalMatch.length > 0 ? goalMatch : recentMatch?.workouts ?? [];
  if (selected.length > 0) {
    const reason = goalMatch.length > 0
      ? `Recommended for your ${user.fitnessGoal} fitness goal.`
      : `Recommended based on your recent ${recentMatch?.activity.type} activity.`;
    return selected.map((workout) => ({ ...workout, reason }));
  }
  return [];
}

export { User };

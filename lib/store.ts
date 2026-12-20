import { createSeedState } from "./seed";
import { AcademyState, AgeGroup, AttendanceStatus, PlayerEvaluation } from "./types";

const STORAGE_KEY = "cap_academy_state_v1";

export function loadLocalState(): AcademyState {
  if (typeof window === "undefined") {
    return createSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as AcademyState;
  } catch {
    return createSeedState();
  }
}

export function saveLocalState(state: AcademyState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export async function syncStateToApi(state: AcademyState): Promise<void> {
  saveLocalState(state);
  try {
    await fetch("/api/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state),
    });
  } catch {
    // Offline/demo fallback: localStorage blijft leidend
  }
}

export function resetDemoState(): AcademyState {
  const fresh = createSeedState();
  saveLocalState(fresh);
  return fresh;
}

export function getPlayerMinutesPercentage(state: AcademyState, playerId: string): number {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return 0;
  const team = state.teams.find((t) => t.id === player.teamId);
  if (!team) return 0;
  const totalPossible = Math.max(1, team.seasonMatchesPlayed * team.seasonMinutesPerMatch);
  return Math.min(100, Math.round((player.minutesPlayedSeason / totalPossible) * 100));
}

export function getPlayerGrowthScore(player: AcademyState["players"][number]): number {
  if (player.evaluations.length < 2) return 0;
  const first = player.evaluations[0];
  const last = player.evaluations[player.evaluations.length - 1];
  const avgFirst = (first.technical + first.tactical + first.physical + first.mental) / 4;
  const avgLast = (last.technical + last.tactical + last.physical + last.mental) / 4;
  return Number((avgLast - avgFirst).toFixed(2));
}

export function updateAttendanceRecord(
  state: AcademyState,
  trainingId: string,
  playerId: string,
  status: AttendanceStatus,
  rpe: number
): AcademyState {
  const trainings = state.trainings.map((t) => {
    if (t.id !== trainingId) return t;
    const exists = t.records.some((r) => r.playerId === playerId);
    const records = exists
      ? t.records.map((r) => (r.playerId === playerId ? { playerId, status, rpe } : r))
      : [...t.records, { playerId, status, rpe }];
    return { ...t, records };
  });

  const targetTraining = state.trainings.find((t) => t.id === trainingId);
  const teams = state.teams.map((team) =>
    team.id === targetTraining?.teamId
      ? { ...team, lastUpdatedIso: new Date().toISOString() }
      : team
  );

  const players = state.players.map((p) => {
    if (p.id !== playerId) return p;
    if (status === "injury") {
      return { ...p, injuryNote: p.injuryNote || "Blessure gemeld op training" };
    }
    if (status === "present" && p.injuryNote) {
      return { ...p, injuryNote: undefined };
    }
    return p;
  });

  return { ...state, trainings, teams, players };
}

export function addEvaluation(
  state: AcademyState,
  playerId: string,
  evalInput: Omit<PlayerEvaluation, "id" | "date">
): AcademyState {
  const newEval: PlayerEvaluation = {
    ...evalInput,
    id: `eval-${Date.now()}`,
    date: new Date().toISOString().slice(0, 10),
  };

  let teamId: AgeGroup | undefined;
  const players = state.players.map((p) => {
    if (p.id !== playerId) return p;
    teamId = p.teamId;
    return { ...p, evaluations: [...p.evaluations, newEval] };
  });

  const teams = state.teams.map((t) =>
    t.id === teamId ? { ...t, lastUpdatedIso: new Date().toISOString() } : t
  );

  return { ...state, players, teams };
}

export function logMatchResult(
  state: AcademyState,
  teamId: AgeGroup,
  opponent: string,
  scoreFor: number,
  scoreAgainst: number,
  durationMinutes: number,
  starterIds: string[],
  goalScorerId?: string,
  assistProviderId?: string
): AcademyState {
  const teamPlayers = state.players.filter((p) => p.teamId === teamId);
  const stats = teamPlayers.map((p) => {
    const isStarter = starterIds.includes(p.id);
    const minutes = isStarter ? Math.round(durationMinutes * 0.8) : Math.round(durationMinutes * 0.25);
    return {
      playerId: p.id,
      starter: isStarter,
      minutes,
      goals: p.id === goalScorerId ? 1 : 0,
      assists: p.id === assistProviderId ? 1 : 0,
    };
  });

  const matchRecord = {
    id: `match-${Date.now()}`,
    teamId,
    date: new Date().toISOString().slice(0, 10),
    opponent: opponent.trim() || "Tegenstander",
    isHome: true,
    scoreFor,
    scoreAgainst,
    durationMinutes,
    stats,
  };

  const players = state.players.map((p) => {
    if (p.teamId !== teamId) return p;
    const stat = stats.find((s) => s.playerId === p.id);
    return {
      ...p,
      minutesPlayedSeason: p.minutesPlayedSeason + (stat?.minutes ?? 0),
    };
  });

  const teams = state.teams.map((t) =>
    t.id === teamId
      ? {
          ...t,
          seasonMatchesPlayed: t.seasonMatchesPlayed + 1,
          lastUpdatedIso: new Date().toISOString(),
        }
      : t
  );

  return {
    ...state,
    matches: [matchRecord, ...state.matches],
    players,
    teams,
  };
}

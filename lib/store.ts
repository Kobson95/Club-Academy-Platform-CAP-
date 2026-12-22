import { RBFA_THEMES } from "./rbfaThemes";
import { createSeedState } from "./seed";
import {
  AcademyState,
  AgeGroup,
  AttendanceStatus,
  PlayerEvaluation,
  TrainingAttachment,
  TrainingBlock,
  TrainingSession,
  UserAccount,
} from "./types";

const STORAGE_KEY = "cap_academy_state_v2";
const AUTH_KEY = "cap_academy_user_v2";

export type SyncStatus = "synced" | "syncing" | "local" | "error";

export interface RemoteStateResult {
  state: AcademyState | null;
  status: SyncStatus;
  updatedAt: string | null;
}

export function loadLocalState(): AcademyState {
  if (typeof window === "undefined") return createSeedState();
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

export async function loadRemoteState(): Promise<RemoteStateResult> {
  if (typeof window === "undefined") {
    return { state: null, status: "local", updatedAt: null };
  }

  try {
    const res = await fetch("/api/state", {
      method: "GET",
      cache: "no-store",
    });

    if (!res.ok) {
      return { state: null, status: "error", updatedAt: null };
    }

    const payload = (await res.json()) as {
      configured?: boolean;
      state?: AcademyState | null;
      updatedAt?: string | null;
    };

    if (!payload.configured) {
      return { state: null, status: "local", updatedAt: null };
    }

    if (payload.state) {
      saveLocalState(payload.state);
      return {
        state: payload.state,
        status: "synced",
        updatedAt: payload.updatedAt ?? null,
      };
    }

    return {
      state: null,
      status: "synced",
      updatedAt: payload.updatedAt ?? null,
    };
  } catch {
    return { state: null, status: "error", updatedAt: null };
  }
}

export async function syncStateToApi(state: AcademyState): Promise<SyncStatus> {
  saveLocalState(state);
  try {
    const res = await fetch("/api/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state),
    });

    if (!res.ok) {
      return "error";
    }

    const payload = (await res.json()) as {
      configured?: boolean;
      ok?: boolean;
    };

    if (!payload.configured) {
      return "local";
    }

    return payload.ok ? "synced" : "error";
  } catch {
    // Offline fallback
    return "error";
  }
}

export function resetDemoState(): AcademyState {
  const fresh = createSeedState();
  saveLocalState(fresh);
  return fresh;
}

export function loadStoredUser(): UserAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as UserAccount) : null;
  } catch {
    return null;
  }
}

export function saveStoredUser(user: UserAccount | null): void {
  if (typeof window === "undefined") return;
  if (!user) {
    window.localStorage.removeItem(AUTH_KEY);
  } else {
    window.localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  }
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

export function addTrainingSession(
  state: AcademyState,
  input: {
    teamId: AgeGroup;
    title: string;
    date: string;
    durationMin: number;
    themeIds: string[];
    blocks: TrainingBlock[];
    attachment?: TrainingAttachment;
  }
): AcademyState {
  const teamPlayers = state.players.filter((p) => p.teamId === input.teamId);
  const newSession: TrainingSession = {
    id: `tr-${Date.now()}`,
    teamId: input.teamId,
    date: input.date,
    title: input.title.trim() || "Trainingssessie",
    durationMin: input.durationMin,
    themeIds: input.themeIds,
    blocks: input.blocks,
    attachment: input.attachment,
    records: teamPlayers.map((p) => ({
      playerId: p.id,
      status: (p.injuryNote ? "injury" : "present") as AttendanceStatus,
      rpe: p.injuryNote ? 2 : 6,
    })),
  };

  const teams = state.teams.map((t) =>
    t.id === input.teamId ? { ...t, lastUpdatedIso: new Date().toISOString() } : t
  );

  return {
    ...state,
    trainings: [newSession, ...state.trainings],
    teams,
  };
}

export function exportTrainingSheet(session: TrainingSession, coachName: string): void {
  if (typeof window === "undefined") return;
  const themes = RBFA_THEMES.filter((t) => session.themeIds.includes(t.id));
  const attachmentLabel = session.attachment
    ? session.attachment.name ||
      (session.attachment as TrainingAttachment & { fileName?: string }).fileName ||
      "Bijlage"
    : "";

  const html = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8" />
<title>Trainingsfiche - ${session.title}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 20px; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #10b981; padding-bottom: 14px; margin-bottom: 24px; }
  .badge { display: inline-block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; margin: 0 6px 6px 0; }
  .block { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; margin-bottom: 12px; }
  .block-top { display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 6px; }
  .muted { color: #64748b; font-size: 13px; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="muted">CLUB ACADEMY PLATFORM — TRAININGSFICHE</div>
      <h1 style="margin: 4px 0 0;">${session.title}</h1>
    </div>
    <div style="text-align:right;">
      <div><strong>Ploeg:</strong> ${session.teamId}</div>
      <div class="muted">${session.date} · ${session.durationMin} min · Coach ${coachName}</div>
    </div>
  </div>

  <h3>Officiële VV / RBFA Thema's</h3>
  <div style="margin-bottom: 20px;">
    ${
      themes.length > 0
        ? themes.map((t) => `<span class="badge">[${t.phase}] ${t.title}</span>`).join("")
        : '<span class="muted">Geen thema geselecteerd</span>'
    }
  </div>

  <h3>Trainingsopbouw</h3>
  ${session.blocks
    .map(
      (b) => `<div class="block">
        <div class="block-top"><span>${b.part} — ${b.title}</span><span>${b.durationMin} min</span></div>
        <div class="muted"><strong>Coachingpunten:</strong> ${b.coachingPoints || "-"}</div>
      </div>`
    )
    .join("")}

  ${
    session.attachment
      ? `<p class="muted"><strong>Bijlage gekoppeld:</strong> ${attachmentLabel}</p>`
      : ""
  }
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `training-${session.teamId.toLowerCase()}-${session.date}.html`;
  a.click();
  URL.revokeObjectURL(url);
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
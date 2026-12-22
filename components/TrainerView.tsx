"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  HeartPulse,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import {
  printVisualTrainingSheet,
  TrainingBuilder,
  TrainingUpdatePayload,
} from "./TrainingBuilder";
import {
  getThemesForCategory,
  RBFA_THEMES,
  resolveThemeCategory,
} from "@/lib/rbfaThemes";
import { getPlayerGrowthScore, getPlayerMinutesPercentage } from "@/lib/store";
import {
  isPlayerInTeam,
  isPrimaryTeamForPlayer,
  type TeamMapping,
} from "@/lib/supabaseData";
import {
  AcademyState,
  AgeGroup,
  AttendanceStatus,
  MatchRecord,
  Player,
  PlayerEvaluation,
  PlayerPosition,
  TrainingAttachment,
  TrainingBlock,
} from "@/lib/types";

type TrainerSection =
  | "dashboard"
  | "squad"
  | "attendance"
  | "trainings"
  | "match"
  | "pop"
  | "medical";

type FilterStatus = "all" | "present" | "injury" | "school_sick";
type SquadFilter = "all" | PlayerPosition | "injury" | "promotion";
type SquadSort = "jersey" | "name" | "minutes" | "growth";

type PlayerWithMultiTeam = Player & {
  teamIds?: string[];
  primaryTeamId?: string;
};

type MatchStatLite = {
  playerId: string;
  starter?: boolean;
  minutes?: number;
  goals: number;
  assists: number;
};

type ExtendedMatchRecord = MatchRecord & {
  isHome?: boolean;
  stats?: MatchStatLite[];
};

export interface PlayerSavePayload {
  id?: string;
  teamId: AgeGroup;
  name: string;
  jerseyNumber: number;
  position: PlayerPosition;
  minutesPlayedSeason: number;
  injuryNote?: string;
  promotionReady: boolean;
}

export interface MatchUpdatePayload {
  id: string;
  date: string;
  opponent: string;
  isHome: boolean;
  scoreFor: number;
  scoreAgainst: number;
}

interface Props {
  state: AcademyState;
  teamMapping?: TeamMapping;
  lockedTeamId?: AgeGroup;
  allowedTeamIds?: AgeGroup[];
  activeTab?: TrainerSection;
  onTabChange?: (tab: TrainerSection) => void;
  /** Optionele fallback als teamMapping niet wordt meegegeven */
  teamPlayerIdsByTeam?: Record<string, string[]>;
  onAttendanceChange: (
    trainingId: string,
    playerId: string,
    status: AttendanceStatus,
    rpe: number
  ) => void;
  onCreateTraining: (input: {
    teamId: AgeGroup;
    title: string;
    date: string;
    durationMin: number;
    themeIds: string[];
    blocks: TrainingBlock[];
    attachment?: TrainingAttachment;
    attachmentFile?: File | null;
  }) => void | Promise<void>;
  onUpdateTraining?: (input: TrainingUpdatePayload) => void | Promise<void>;
  onDeleteTraining?: (trainingId: string) => void | Promise<void>;
  onOpenAttachment?: (pathOrUrl: string, fileName: string) => void | Promise<void>;
  onSavePlayer?: (input: PlayerSavePayload) => void;
  onDeletePlayer?: (playerId: string) => void;
  /** Koppelt een bestaande speler als extra kernspeler in public.team_players */
  onLinkPlayerToTeam?: (teamId: AgeGroup, playerId: string) => void;
  /** Verwijdert enkel de koppeling uit public.team_players (veilig voor dubbelspelers) */
  onUnlinkPlayerFromTeam?: (teamId: AgeGroup, playerId: string) => void;
  onLogMatch: (
    teamId: AgeGroup,
    opponent: string,
    scoreFor: number,
    scoreAgainst: number,
    durationMinutes: number,
    starterIds: string[],
    goalScorerId?: string,
    assistProviderId?: string
  ) => void;
  onUpdateMatch?: (input: MatchUpdatePayload) => void;
  onDeleteMatch?: (matchId: string) => void;
  onAddEvaluation: (
    playerId: string,
    evalInput: Omit<PlayerEvaluation, "id" | "date">,
    teamId?: AgeGroup
  ) => void;
}

const POSITION_COLORS: Record<string, string> = {
  GK: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  DEF: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700",
  MID: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900",
  FWD: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
};

const AVATAR_COLORS: Record<string, string> = {
  GK: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
  DEF: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200",
  MID: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200",
  FWD: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
};

const SECTION_LABELS: Record<TrainerSection, string> = {
  dashboard: "Dashboard",
  squad: "Selectie & Spelers",
  attendance: "Aanwezigheid & Belasting",
  trainings: "Trainingsplanner & VV",
  match: "Wedstrijden & Minuten",
  pop: "POP Evaluaties",
  medical: "Medisch & Kine",
};

const POSITION_OPTIONS: Array<{ value: PlayerPosition; label: string }> = [
  { value: "GK", label: "Doelman (GK)" },
  { value: "DEF", label: "Verdediger (DEF)" },
  { value: "MID", label: "Middenvelder (MID)" },
  { value: "FWD", label: "Aanvaller (FWD)" },
];

function getLatestEvalAverage(player: Player): string {
  if (player.evaluations.length === 0) return "—";
  const last = player.evaluations[player.evaluations.length - 1];
  return (
    (last.technical + last.tactical + last.physical + last.mental) / 4
  ).toFixed(1);
}

function formatJersey(jerseyNumber: number): string {
  return jerseyNumber > 0 ? `#${jerseyNumber}` : "—";
}

function formatJerseyPrefix(jerseyNumber: number): string {
  return jerseyNumber > 0 ? `#${jerseyNumber} ` : "";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getPrimaryTeamId(player: Player, teamMapping?: TeamMapping): AgeGroup {
  const mappedPrimary = teamMapping?.primaryTeamUuidByPlayerId?.[player.id];
  if (mappedPrimary) return mappedPrimary;
  const ext = player as PlayerWithMultiTeam;
  return (ext.primaryTeamId ?? player.teamId) as AgeGroup;
}

function isPlayerLinkedToTeam(
  player: Player,
  targetTeamId: string,
  teamMapping?: TeamMapping,
  teamPlayerIdsByTeam?: Record<string, string[]>
): boolean {
  if (!targetTeamId) return false;
  if (teamMapping && isPlayerInTeam(player, targetTeamId, teamMapping)) {
    return true;
  }
  if (player.teamId === targetTeamId) return true;
  const ext = player as PlayerWithMultiTeam;
  if (ext.primaryTeamId === targetTeamId) return true;
  if (Array.isArray(ext.teamIds) && ext.teamIds.includes(targetTeamId)) {
    return true;
  }
  const linkedIds = teamPlayerIdsByTeam?.[targetTeamId];
  return Array.isArray(linkedIds) ? linkedIds.includes(player.id) : false;
}

export function TrainerView({
  state,
  teamMapping,
  lockedTeamId,
  allowedTeamIds,
  activeTab,
  onTabChange,
  teamPlayerIdsByTeam,
  onAttendanceChange,
  onCreateTraining,
  onUpdateTraining,
  onDeleteTraining,
  onOpenAttachment,
  onSavePlayer,
  onDeletePlayer,
  onLinkPlayerToTeam,
  onUnlinkPlayerFromTeam,
  onLogMatch,
  onUpdateMatch,
  onDeleteMatch,
  onAddEvaluation,
}: Props) {
  const [teamId, setTeamId] = useState<AgeGroup>(
    () => lockedTeamId ?? allowedTeamIds?.[0] ?? state.teams[0]?.id ?? ""
  );
  const [localTab, setLocalTab] = useState<TrainerSection>("attendance");
  const [editSessionId, setEditSessionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [squadSearch, setSquadSearch] = useState("");
  const [squadFilter, setSquadFilter] = useState<SquadFilter>("all");
  const [squadSort, setSquadSort] = useState<SquadSort>("jersey");
  const [linkPlayerId, setLinkPlayerId] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const tab: TrainerSection = activeTab ?? localTab;
  const setTab = (next: TrainerSection) => {
    setLocalTab(next);
    onTabChange?.(next);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const availableTeams = useMemo(() => {
    if (lockedTeamId) {
      return state.teams.filter((t) => t.id === lockedTeamId);
    }
    if (allowedTeamIds && allowedTeamIds.length > 0) {
      const allowedSet = new Set(allowedTeamIds);
      return state.teams.filter((t) => allowedSet.has(t.id));
    }
    return state.teams;
  }, [state.teams, lockedTeamId, allowedTeamIds]);

  const effectiveTeamPlayerIdsByTeam =
    teamPlayerIdsByTeam ?? teamMapping?.playerIdsByTeamUuid;

  const team =
    (lockedTeamId
      ? availableTeams.find((t) => t.id === lockedTeamId)
      : undefined) ??
    availableTeams.find((t) => t.id === teamId) ??
    availableTeams[0] ??
    state.teams[0];
  const activeTeamId = team?.id ?? "";
  const activeTeamName = team?.name ?? "Ploeg";

  const players = useMemo(
    () =>
      state.players.filter((p) =>
        isPlayerLinkedToTeam(
          p,
          activeTeamId,
          teamMapping,
          effectiveTeamPlayerIdsByTeam
        )
      ),
    [state.players, activeTeamId, teamMapping, effectiveTeamPlayerIdsByTeam]
  );

  const linkablePlayers = useMemo(
    () =>
      state.players
        .filter(
          (p) =>
            !isPlayerLinkedToTeam(
              p,
              activeTeamId,
              teamMapping,
              effectiveTeamPlayerIdsByTeam
            )
        )
        .sort((a, b) => a.name.localeCompare(b.name, "nl", { sensitivity: "base" })),
    [state.players, activeTeamId, teamMapping, effectiveTeamPlayerIdsByTeam]
  );

  const getPrimaryTeamName = (player: Player): string | undefined => {
    const primaryId = getPrimaryTeamId(player, teamMapping);
    if (primaryId === activeTeamId) return undefined;
    return (
      teamMapping?.teamNameByUuid[primaryId] ??
      state.teams.find((t) => t.id === primaryId)?.name ??
      "andere ploeg"
    );
  };

  const teamTrainings = useMemo(
    () => state.trainings.filter((t) => t.teamId === activeTeamId),
    [state.trainings, activeTeamId]
  );
  const teamMatches = useMemo(
    () =>
      state.matches
        .filter((m) => m.teamId === activeTeamId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.matches, activeTeamId]
  );
  const activeTraining = teamTrainings[0];

  const isPlayerInjured = (player: Player) => {
    const rec = activeTraining?.records.find((r) => r.playerId === player.id);
    return Boolean(player.injuryNote) || rec?.status === "injury";
  };

  const presentRecords = activeTraining
    ? activeTraining.records.filter(
        (r) => r.status === "present" && players.some((p) => p.id === r.playerId)
      )
    : [];
  const presentCount = presentRecords.length;
  const attendancePct =
    players.length > 0 ? Math.round((presentCount / players.length) * 100) : 0;
  const avgRpe =
    presentRecords.length > 0
      ? (
          presentRecords.reduce((sum, r) => sum + r.rpe, 0) /
          presentRecords.length
        ).toFixed(1)
      : "—";

  const injuredPlayers = useMemo(
    () => players.filter((p) => isPlayerInjured(p)),
    [players, activeTraining]
  );

  const healthyPlayers = useMemo(
    () => players.filter((p) => !injuredPlayers.some((inj) => inj.id === p.id)),
    [players, injuredPlayers]
  );

  const positionCounts = useMemo(() => {
    const counts: Record<PlayerPosition, number> = {
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };
    for (const p of players) {
      counts[p.position] = (counts[p.position] ?? 0) + 1;
    }
    return counts;
  }, [players]);

  const promotionCount = useMemo(
    () => players.filter((p) => Boolean(p.promotionReady)).length,
    [players]
  );

  const filteredSquadPlayers = useMemo(() => {
    const q = squadSearch.trim().toLowerCase();
    const list = players.filter((p) => {
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchNum =
          p.jerseyNumber > 0 ? String(p.jerseyNumber).includes(q) : false;
        if (!matchName && !matchNum) return false;
      }
      if (squadFilter === "injury") return isPlayerInjured(p);
      if (squadFilter === "promotion") return Boolean(p.promotionReady);
      if (
        squadFilter === "GK" ||
        squadFilter === "DEF" ||
        squadFilter === "MID" ||
        squadFilter === "FWD"
      ) {
        return p.position === squadFilter;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (squadSort === "name") return a.name.localeCompare(b.name, "nl");
      if (squadSort === "minutes") {
        return (
          getPlayerMinutesPercentage(state, a.id) -
          getPlayerMinutesPercentage(state, b.id)
        );
      }
      if (squadSort === "growth") {
        return getPlayerGrowthScore(b) - getPlayerGrowthScore(a);
      }
      const jA = a.jerseyNumber > 0 ? a.jerseyNumber : 999;
      const jB = b.jerseyNumber > 0 ? b.jerseyNumber : 999;
      if (jA !== jB) return jA - jB;
      return a.name.localeCompare(b.name, "nl", { sensitivity: "base" });
    });
  }, [players, squadSearch, squadFilter, squadSort, activeTraining, state]);

  const resolvedThemeCategory = useMemo(
    () =>
      resolveThemeCategory(team?.themeCategory ?? team?.ageGroup ?? team?.name),
    [team?.themeCategory, team?.ageGroup, team?.name]
  );
  const categoryThemes = useMemo(
    () => getThemesForCategory(resolvedThemeCategory),
    [resolvedThemeCategory]
  );
  const coveredThemeIds = useMemo(
    () => new Set(teamTrainings.flatMap((t) => t.themeIds)),
    [teamTrainings]
  );
  const coveredCount = categoryThemes.filter((th) =>
    coveredThemeIds.has(th.id)
  ).length;
  const themeCoveragePct = Math.round(
    (coveredCount / Math.max(1, categoryThemes.length)) * 100
  );
  const activeThemes = activeTraining
    ? RBFA_THEMES.filter((t) => activeTraining.themeIds.includes(t.id))
    : [];

  const filteredPlayers = useMemo(() => {
    return players.filter((p) => {
      const matchSearch = p.name
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase());
      if (!matchSearch) return false;

      const rec = activeTraining?.records.find((r) => r.playerId === p.id);
      if (filterStatus === "present") return rec?.status === "present";
      if (filterStatus === "injury") return isPlayerInjured(p);
      if (filterStatus === "school_sick") {
        return rec?.status === "school" || rec?.status === "sick";
      }
      return true;
    });
  }, [players, searchQuery, filterStatus, activeTraining]);

  // Speler modal state
  const [playerModalOpen, setPlayerModalOpen] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [pName, setPName] = useState("");
  const [pJersey, setPJersey] = useState(1);
  const [pPosition, setPPosition] = useState<PlayerPosition>("MID");
  const [pMinutes, setPMinutes] = useState(0);
  const [pInjuryNote, setPInjuryNote] = useState("");
  const [pPromotionReady, setPPromotionReady] = useState(false);
  const [confirmDeletePlayer, setConfirmDeletePlayer] = useState(false);
  const [confirmUnlinkPlayer, setConfirmUnlinkPlayer] = useState(false);

  const editingPlayer = useMemo(
    () =>
      editingPlayerId
        ? state.players.find((p) => p.id === editingPlayerId)
        : undefined,
    [editingPlayerId, state.players]
  );
  const isEditingDualPlayer = Boolean(
    editingPlayer &&
      (teamMapping
        ? !isPrimaryTeamForPlayer(editingPlayer, activeTeamId, teamMapping)
        : getPrimaryTeamId(editingPlayer) !== activeTeamId)
  );
  const editingPrimaryTeamName = editingPlayer
    ? getPrimaryTeamName(editingPlayer) ?? activeTeamName
    : activeTeamName;

  const openCreatePlayerModal = () => {
    const maxJersey = players.reduce(
      (max, pl) => Math.max(max, pl.jerseyNumber),
      0
    );
    setEditingPlayerId(null);
    setPName("");
    setPJersey(maxJersey + 1);
    setPPosition("MID");
    setPMinutes(0);
    setPInjuryNote("");
    setPPromotionReady(false);
    setConfirmDeletePlayer(false);
    setConfirmUnlinkPlayer(false);
    setPlayerModalOpen(true);
  };

  const openEditPlayerModal = (player: Player) => {
    setEditingPlayerId(player.id);
    setPName(player.name);
    setPJersey(player.jerseyNumber);
    setPPosition(player.position);
    setPMinutes(player.minutesPlayedSeason);
    setPInjuryNote(player.injuryNote ?? "");
    setPPromotionReady(Boolean(player.promotionReady));
    setConfirmDeletePlayer(false);
    setConfirmUnlinkPlayer(false);
    setPlayerModalOpen(true);
  };

  const handlePlayerFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSavePlayer || !pName.trim() || !activeTeamId) return;
    // savePlayerInDb laat team_id bij UPDATE bewust weg zodat de hoofdploeg + trigger intact blijven
    onSavePlayer({
      id: editingPlayerId ?? undefined,
      teamId: activeTeamId,
      name: pName.trim(),
      jerseyNumber: Math.max(0, Math.min(99, Number(pJersey) || 0)),
      position: pPosition,
      minutesPlayedSeason: Math.max(0, Number(pMinutes) || 0),
      injuryNote: pInjuryNote.trim() || undefined,
      promotionReady: pPromotionReady,
    });
    setPlayerModalOpen(false);
    showToast(
      editingPlayerId
        ? "Spelersgegevens bijgewerkt"
        : `${pName.trim()} toegevoegd aan ${activeTeamName}`
    );
  };

  const handleConfirmDeletePlayer = () => {
    if (!editingPlayerId || !onDeletePlayer || isEditingDualPlayer) return;
    onDeletePlayer(editingPlayerId);
    setPlayerModalOpen(false);
    setConfirmDeletePlayer(false);
    showToast("Speler verwijderd uit de kern");
  };

  const handleConfirmUnlinkPlayer = () => {
    if (
      !editingPlayerId ||
      !onUnlinkPlayerFromTeam ||
      !activeTeamId ||
      !isEditingDualPlayer
    ) {
      return;
    }
    onUnlinkPlayerFromTeam(activeTeamId, editingPlayerId);
    setPlayerModalOpen(false);
    setConfirmUnlinkPlayer(false);
    showToast(`Speler losgekoppeld van ${activeTeamName}`);
  };

  const handleLinkExistingPlayer = () => {
    if (!onLinkPlayerToTeam || !activeTeamId || !linkPlayerId) return;
    const found = state.players.find((p) => p.id === linkPlayerId);
    onLinkPlayerToTeam(activeTeamId, linkPlayerId);
    setLinkPlayerId("");
    showToast(
      found
        ? `${found.name} gekoppeld als dubbelspeler`
        : `Speler gekoppeld aan ${activeTeamName}`
    );
  };

  // Snelle blessure-melding op tab Medisch
  const [quickInjuryPlayerId, setQuickInjuryPlayerId] = useState("");
  const [quickInjuryNote, setQuickInjuryNote] = useState("");

  const handleQuickAddInjury = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSavePlayer || !quickInjuryPlayerId || !activeTeamId) return;
    const found = players.find((p) => p.id === quickInjuryPlayerId);
    if (!found) return;
    onSavePlayer({
      id: found.id,
      teamId: activeTeamId,
      name: found.name,
      jerseyNumber: found.jerseyNumber,
      position: found.position,
      minutesPlayedSeason: found.minutesPlayedSeason,
      injuryNote: quickInjuryNote.trim() || "Lichte blessure (RTP-opvolging)",
      promotionReady: Boolean(found.promotionReady),
    });
    setQuickInjuryPlayerId("");
    setQuickInjuryNote("");
    showToast(`Blessure gemeld voor ${found.name}`);
  };

  const handleMarkRecovered = (player: Player) => {
    if (!onSavePlayer || !activeTeamId) return;
    onSavePlayer({
      id: player.id,
      teamId: activeTeamId,
      name: player.name,
      jerseyNumber: player.jerseyNumber,
      position: player.position,
      minutesPlayedSeason: player.minutesPlayedSeason,
      injuryNote: undefined,
      promotionReady: Boolean(player.promotionReady),
    });
    showToast(`${player.name} opnieuw fit gemeld`);
  };

  // Match state
  const [opponent, setOpponent] = useState("");
  const [scoreFor, setScoreFor] = useState(2);
  const [scoreAgainst, setScoreAgainst] = useState(1);
  const [starterIds, setStarterIds] = useState<string[]>(() =>
    players.slice(0, 11).map((p) => p.id)
  );
  const [goalScorerId, setGoalScorerId] = useState("");
  const [assistProviderId, setAssistProviderId] = useState("");
  const [matchSavedMsg, setMatchSavedMsg] = useState(false);

  // Match bewerken / verwijderen state
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [mDate, setMDate] = useState("");
  const [mOpponent, setMOpponent] = useState("");
  const [mIsHome, setMIsHome] = useState(true);
  const [mScoreFor, setMScoreFor] = useState(0);
  const [mScoreAgainst, setMScoreAgainst] = useState(0);
  const [confirmDeleteMatchId, setConfirmDeleteMatchId] = useState<string | null>(null);

  const openEditMatch = (match: MatchRecord) => {
    const ext = match as ExtendedMatchRecord;
    setEditingMatchId(match.id);
    setMDate(match.date);
    setMOpponent(match.opponent);
    setMIsHome(ext.isHome ?? true);
    setMScoreFor(match.scoreFor);
    setMScoreAgainst(match.scoreAgainst);
    setConfirmDeleteMatchId(null);
  };

  const handleSaveMatchEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMatchId || !onUpdateMatch || !mOpponent.trim()) return;
    onUpdateMatch({
      id: editingMatchId,
      date: mDate,
      opponent: mOpponent.trim(),
      isHome: mIsHome,
      scoreFor: Math.max(0, Number(mScoreFor) || 0),
      scoreAgainst: Math.max(0, Number(mScoreAgainst) || 0),
    });
    setEditingMatchId(null);
    showToast("Wedstrijdgegevens bijgewerkt");
  };

  const handleConfirmDeleteMatch = (matchId: string) => {
    if (!onDeleteMatch) return;
    onDeleteMatch(matchId);
    setConfirmDeleteMatchId(null);
    if (editingMatchId === matchId) setEditingMatchId(null);
    showToast("Wedstrijd verwijderd en minuten herberekend");
  };

  // POP state
  const [selectedPlayerId, setSelectedPlayerId] = useState(
    () => players[0]?.id ?? ""
  );
  const activePlayer =
    players.find((p) => p.id === selectedPlayerId) ?? players[0];
  const latestEval =
    activePlayer?.evaluations[activePlayer.evaluations.length - 1];
  const [tech, setTech] = useState(latestEval?.technical ?? 3);
  const [tac, setTac] = useState(latestEval?.tactical ?? 3);
  const [phy, setPhy] = useState(latestEval?.physical ?? 3);
  const [men, setMen] = useState(latestEval?.mental ?? 3);
  const [focusPoint, setFocusPoint] = useState(latestEval?.focusPoint ?? "");
  const [evalNotes, setEvalNotes] = useState("");
  const [evalSavedMsg, setEvalSavedMsg] = useState(false);

  const handleTeamSwitch = (nextTeam: AgeGroup) => {
    setTeamId(nextTeam);
    setEditSessionId(null);
    setEditingMatchId(null);
    setConfirmDeleteMatchId(null);
    setConfirmDeletePlayer(false);
    setConfirmUnlinkPlayer(false);
    setFilterStatus("all");
    setSearchQuery("");
    setSquadSearch("");
    setSquadFilter("all");
    setLinkPlayerId("");
    setQuickInjuryPlayerId("");
    setQuickInjuryNote("");
    const nextPlayers = state.players.filter((p) =>
      isPlayerLinkedToTeam(
        p,
        nextTeam,
        teamMapping,
        effectiveTeamPlayerIdsByTeam
      )
    );
    setStarterIds(nextPlayers.slice(0, 11).map((p) => p.id));
    setGoalScorerId("");
    setAssistProviderId("");
    const first = nextPlayers[0];
    if (first) {
      setSelectedPlayerId(first.id);
      const last = first.evaluations[first.evaluations.length - 1];
      setTech(last?.technical ?? 3);
      setTac(last?.tactical ?? 3);
      setPhy(last?.physical ?? 3);
      setMen(last?.mental ?? 3);
      setFocusPoint(last?.focusPoint ?? "");
    } else {
      setSelectedPlayerId("");
      setTech(3);
      setTac(3);
      setPhy(3);
      setMen(3);
      setFocusPoint("");
    }
    setEvalNotes("");
  };

  const selectPlayer = (id: string) => {
    setSelectedPlayerId(id);
    const found = players.find((pl) => pl.id === id);
    const last = found?.evaluations[found.evaluations.length - 1];
    setTech(last?.technical ?? 3);
    setTac(last?.tactical ?? 3);
    setPhy(last?.physical ?? 3);
    setMen(last?.mental ?? 3);
    setFocusPoint(last?.focusPoint ?? "");
    setEvalNotes("");
  };

  const handleRpeColor = (val: number, active: boolean, passed: boolean) => {
    if (active) {
      if (val <= 6) return "bg-[#059669] text-white font-bold shadow-sm";
      if (val === 7) return "bg-[#D97706] text-white font-bold shadow-sm";
      return "bg-[#E11D48] text-white font-bold shadow-sm";
    }
    if (passed) {
      if (val <= 4) {
        return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300";
      }
      if (val <= 6) {
        return "bg-emerald-100/80 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200";
      }
      if (val === 7) {
        return "bg-amber-100/80 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200";
      }
      return "bg-rose-100/80 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200";
    }
    return "bg-slate-50 dark:bg-slate-800/70 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700/60";
  };

  const radarData = [
    { pillar: "Technisch", score: tech },
    { pillar: "Tactisch", score: tac },
    { pillar: "Fysiek", score: phy },
    { pillar: "Mentaal", score: men },
  ];

  const topGrowthPlayers = useMemo(() => {
    return [...players]
      .map((p) => ({ player: p, growth: getPlayerGrowthScore(p) }))
      .sort((a, b) => b.growth - a.growth)
      .slice(0, 5);
  }, [players]);

  const getPlayerName = (playerId?: string) => {
    if (!playerId) return "";
    return state.players.find((p) => p.id === playerId)?.name ?? "";
  };

  if (!team) {
    return (
      <div className="glass-card p-6 text-xs text-slate-500">
        Geen ploeg beschikbaar voor dit overzicht.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
            <span>Teams</span>
            <ChevronRight className="w-3 h-3 text-slate-400" />
            <span>{team.name}</span>
            <ChevronRight className="w-3 h-3 text-slate-400" />
            <span>{SECTION_LABELS[tab]}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            {tab === "attendance" && activeTraining
              ? activeTraining.title
              : `${team.name} — ${SECTION_LABELS[tab]}`}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Coach {team.coachName}</span>
            <span>·</span>
            <span>{players.length} spelers</span>
            <span>·</span>
            <span>{team.seasonMatchesPlayed} wedstrijden</span>
            {activeTraining && (
              <>
                <span>·</span>
                <span>Laatste sessie: {activeTraining.date}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!lockedTeamId &&
            availableTeams.length > 1 &&
            (availableTeams.length > 5 ? (
              <select
                aria-label="Selecteer ploeg"
                value={team.id}
                onChange={(e) => handleTeamSwitch(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold shadow-sm"
              >
                {availableTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="inline-flex flex-wrap rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0.5 shadow-sm">
                {availableTeams.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTeamSwitch(t.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                      team.id === t.id
                        ? "bg-[#0F172A] dark:bg-emerald-600 text-white"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            ))}

          {onSavePlayer &&
            (tab === "dashboard" || tab === "squad" || tab === "attendance") && (
              <button
                type="button"
                onClick={openCreatePlayerModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition"
              >
                <UserPlus className="w-3.5 h-3.5" /> Nieuwe speler
              </button>
            )}

          {tab === "attendance" && activeTraining && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditSessionId(activeTraining.id);
                  setTab("trainings");
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Sessie wijzigen
              </button>
              <button
                type="button"
                onClick={() =>
                  printVisualTrainingSheet(activeTraining, team.coachName, team.name)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> Download Fiche (PDF)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedBanner(true);
                  setTimeout(() => setSavedBanner(false), 2500);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {savedBanner ? "✓ Opgeslagen!" : "✓ Opslaan & Afronden"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Melding */}
      {toastMsg && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* KPI Kaarten (altijd zichtbaar op Dashboard en Aanwezigheid) */}
      {(tab === "dashboard" || tab === "attendance") && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card p-4 border-t-2 border-t-emerald-500">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Opkomst
            </div>
            <div className="text-2xl font-bold mt-1.5 tabular-nums">
              {attendancePct}%
              <span className="text-xs font-normal text-slate-400 ml-1.5">
                ({presentCount}/{players.length})
              </span>
            </div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
              Doel: &gt;90% aanwezigheid
            </div>
          </div>

          <div className="glass-card p-4 border-t-2 border-t-sky-500">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Gemiddelde RPE
            </div>
            <div className="text-2xl font-bold mt-1.5 tabular-nums">
              {avgRpe}{" "}
              <span className="text-sm font-normal text-slate-400">/ 10</span>
            </div>
            <div className="text-[11px] text-sky-700 dark:text-sky-400 mt-1">
              {avgRpe === "—"
                ? "Geen aanwezigen"
                : "Gemiddelde trainingsbelasting"}
            </div>
          </div>

          <div className="glass-card p-4 border-t-2 border-t-rose-500">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Blessures &amp; RTP
            </div>
            <div className="text-2xl font-bold mt-1.5 tabular-nums">
              {injuredPlayers.length}{" "}
              {injuredPlayers.length === 1 ? "speler" : "spelers"}
            </div>
            <div className="text-[11px] text-rose-700 dark:text-rose-400 mt-1 truncate">
              {injuredPlayers.length > 0
                ? injuredPlayers.map((p) => p.name).join(", ")
                : "Volledige kern fit"}
            </div>
          </div>

          <div className="glass-card p-4 border-t-2 border-t-amber-500">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              VV / RBFA Leerlijn
            </div>
            <div className="text-2xl font-bold mt-1.5 tabular-nums">
              {themeCoveragePct}%
            </div>
            <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
              {coveredCount}/{categoryThemes.length} thema&apos;s (
              {resolvedThemeCategory})
            </div>
          </div>
        </div>
      )}

      {/* TAB: DASHBOARD */}
      {tab === "dashboard" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 glass-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">Snelle acties ({team.name})</h2>
              <span className="text-xs text-slate-400">
                {teamTrainings.length} trainingen opgeslagen
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  target: "squad" as TrainerSection,
                  title: "Selectie & spelers beheren",
                  desc: `${players.length} spelers · toevoegen, bewerken of wissen`,
                },
                {
                  target: "attendance" as TrainerSection,
                  title: "Aanwezigheid & RPE invullen",
                  desc: `${presentCount}/${players.length} aanwezig op laatste sessie`,
                },
                {
                  target: "trainings" as TrainerSection,
                  title: "Training & VV-thema's bouwen",
                  desc: `${themeCoveragePct}% van leerlijn behandeld`,
                },
                {
                  target: "match" as TrainerSection,
                  title: "Wedstrijd & minuten loggen",
                  desc: `${team.seasonMatchesPlayed} wedstrijden dit seizoen`,
                },
                {
                  target: "pop" as TrainerSection,
                  title: "POP-evaluatie bijwerken",
                  desc: "Technisch, tactisch, fysiek en mentaal",
                },
                {
                  target: "medical" as TrainerSection,
                  title: "Medisch & Return-to-Play",
                  desc: `${injuredPlayers.length} actieve ${
                    injuredPlayers.length === 1 ? "blessure" : "blessures"
                  }`,
                },
              ].map((card) => (
                <button
                  key={card.target}
                  type="button"
                  onClick={() => setTab(card.target)}
                  className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-[#10B981] bg-slate-50/50 dark:bg-slate-800/40 text-left transition group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                      {card.title}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#10B981]" />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{card.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="glass-card p-5 space-y-3">
            <h2 className="font-bold text-sm">Sterkste groeiers ({team.name})</h2>
            <div className="space-y-2.5">
              {topGrowthPlayers.map(({ player, growth }) => (
                <div
                  key={player.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        AVATAR_COLORS[player.position] ?? AVATAR_COLORS.MID
                      }`}
                    >
                      {getInitials(player.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {player.name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {player.position}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{growth.toFixed(2)}
                  </span>
                </div>
              ))}
              {topGrowthPlayers.length === 0 && (
                <p className="text-xs text-slate-500">
                  Nog geen spelers in deze kern.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SELECTIE & SPELERS */}
      {tab === "squad" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {(
              [
                { id: "all" as SquadFilter, label: "Totaal", count: players.length, accent: "border-t-emerald-500" },
                { id: "GK" as SquadFilter, label: "Doel (GK)", count: positionCounts.GK, accent: "border-t-amber-500" },
                { id: "DEF" as SquadFilter, label: "Verd. (DEF)", count: positionCounts.DEF, accent: "border-t-slate-400" },
                { id: "MID" as SquadFilter, label: "Midden (MID)", count: positionCounts.MID, accent: "border-t-indigo-500" },
                { id: "FWD" as SquadFilter, label: "Aanval (FWD)", count: positionCounts.FWD, accent: "border-t-emerald-400" },
                { id: "injury" as SquadFilter, label: "Blessure", count: injuredPlayers.length, accent: "border-t-rose-500" },
                { id: "promotion" as SquadFilter, label: "Doorstroom", count: promotionCount, accent: "border-t-sky-500" },
              ] as const
            ).map((card) => {
              const active = squadFilter === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSquadFilter(card.id)}
                  className={`glass-card p-3.5 text-left border-t-2 transition ${card.accent} ${
                    active
                      ? "ring-2 ring-[#10B981]/60 bg-emerald-50/40 dark:bg-emerald-950/20"
                      : "hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider truncate">
                    {card.label}
                  </div>
                  <div className="text-xl font-bold mt-1 tabular-nums text-slate-900 dark:text-white">
                    {card.count}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="glass-card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#10B981]" />
                  <span className="font-bold text-sm text-slate-800 dark:text-white">
                    Volledige kern · {filteredSquadPlayers.length} van{" "}
                    {players.length} spelers
                  </span>
                </div>
                {onSavePlayer && (
                  <span className="text-[11px] text-slate-400">
                    Klik op een speler of op Bewerk om aan te passen
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onLinkPlayerToTeam && linkablePlayers.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Koppel bestaande speler"
                      value={linkPlayerId}
                      onChange={(e) => setLinkPlayerId(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[200px]"
                    >
                      <option value="">Bestaande speler koppelen...</option>
                      {linkablePlayers.map((lp) => (
                        <option key={lp.id} value={lp.id}>
                          {lp.name} ({getPrimaryTeamName(lp) ?? "club"})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!linkPlayerId}
                      onClick={handleLinkExistingPlayer}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-bold transition"
                    >
                      Koppel
                    </button>
                  </div>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Zoek naam of rugnummer..."
                    value={squadSearch}
                    onChange={(e) => setSquadSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>

                <select
                  value={squadSort}
                  onChange={(e) => setSquadSort(e.target.value as SquadSort)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="jersey">Sorteer: Rugnummer</option>
                  <option value="name">Sorteer: Naam (A-Z)</option>
                  <option value="minutes">Sorteer: Minste minuten</option>
                  <option value="growth">Sorteer: Hoogste groei</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-semibold text-slate-400 uppercase tracking-wider bg-slate-50 dark:bg-slate-900">
                    <th className="py-2.5 px-2.5 w-10">Nr</th>
                    <th className="py-2.5 px-2.5">Speler</th>
                    <th className="py-2.5 px-2">Pos.</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-2.5">Minuten (50%)</th>
                    <th className="py-2.5 px-2.5">POP &amp; Focus</th>
                    <th className="py-2.5 px-3 text-right sticky right-0 z-10 bg-slate-50 dark:bg-slate-900 border-l border-slate-100 dark:border-slate-800">
                      Beheren
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredSquadPlayers.map((p) => {
                    const pct = getPlayerMinutesPercentage(state, p.id);
                    const isLow = pct < 50;
                    const injured = isPlayerInjured(p);
                    const growth = getPlayerGrowthScore(p);
                    const avgPop = getLatestEvalAverage(p);
                    const focus =
                      p.evaluations[p.evaluations.length - 1]?.focusPoint || "";
                    const primaryTeamName = getPrimaryTeamName(p);

                    return (
                      <tr
                        key={p.id}
                        onClick={() => onSavePlayer && openEditPlayerModal(p)}
                        className={`group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                          onSavePlayer ? "cursor-pointer" : ""
                        }`}
                      >
                        <td className="py-2.5 px-2.5 font-mono text-xs font-bold text-slate-500 whitespace-nowrap">
                          {formatJersey(p.jerseyNumber)}
                        </td>

                        <td className="py-2.5 px-2.5">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                AVATAR_COLORS[p.position] ?? AVATAR_COLORS.MID
                              }`}
                            >
                              {getInitials(p.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                                <span>{p.name}</span>
                                {primaryTeamName && (
                                  <span
                                    title={`Hoofdploeg: ${primaryTeamName}`}
                                    className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[9px] font-bold"
                                  >
                                    Dubbel
                                  </span>
                                )}
                                {p.promotionReady && (
                                  <span
                                    title="Klaar voor doorstroom"
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 text-[9px] font-bold"
                                  >
                                    <Star className="w-2.5 h-2.5 fill-current" />
                                    Doorstroom
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 whitespace-nowrap">
                                {primaryTeamName
                                  ? `Hoofdploeg: ${primaryTeamName} · ${p.minutesPlayedSeason} min`
                                  : `${team.name} · ${p.minutesPlayedSeason} min`}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${
                              POSITION_COLORS[p.position] ?? POSITION_COLORS.MID
                            }`}
                          >
                            {p.position}
                          </span>
                        </td>

                        <td className="py-2.5 px-2">
                          {injured ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-[10px] font-semibold whitespace-nowrap">
                              Blessure
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-[10px] font-semibold whitespace-nowrap">
                              Fit
                            </span>
                          )}
                          {p.injuryNote && (
                            <div className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 max-w-[115px] truncate">
                              {p.injuryNote}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-2.5">
                          <div className="flex items-center gap-1.5 min-w-[95px] max-w-[125px]">
                            <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isLow
                                    ? "bg-amber-500"
                                    : pct >= 70
                                    ? "bg-[#059669]"
                                    : "bg-sky-600"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                              <div className="absolute left-[50%] top-0 w-0.5 h-full bg-slate-300 dark:bg-slate-600" />
                            </div>
                            <span
                              className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                                isLow
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-slate-600 dark:text-slate-300"
                              }`}
                            >
                              {pct}%
                            </span>
                          </div>
                        </td>

                        <td className="py-2.5 px-2.5">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                              {avgPop}
                              {avgPop !== "—" && (
                                <span className="text-slate-400 font-normal">
                                  /5
                                </span>
                              )}
                            </span>
                            {p.evaluations.length > 0 && (
                              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                +{growth.toFixed(2)}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate max-w-[130px]">
                            {focus || "Nog geen werkpunt"}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-right sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 border-l border-slate-100 dark:border-slate-800 whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectPlayer(p.id);
                                setTab("pop");
                              }}
                              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-slate-400 transition"
                            >
                              POP
                            </button>
                            {onSavePlayer && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditPlayerModal(p);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition"
                              >
                                <Pencil className="w-3 h-3" /> Bewerk
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredSquadPlayers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center space-y-2">
                        <p className="text-xs text-slate-500">
                          Geen spelers gevonden voor deze zoekopdracht of filter.
                        </p>
                        {(squadFilter !== "all" || squadSearch) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSquadFilter("all");
                              setSquadSearch("");
                            }}
                            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            Filters wissen
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: AANWEZIGHEID & RPE — lege staat */}
      {tab === "attendance" && !activeTraining && (
        <div className="glass-card p-8 text-center space-y-3">
          <p className="text-sm text-slate-500">
            Er is nog geen training aanwezig voor {team.name}. Maak eerst een
            training aan om aanwezigheden en RPE te registreren.
          </p>
          <button
            type="button"
            onClick={() => setTab("trainings")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Training aanmaken
          </button>
        </div>
      )}

      {/* TAB: AANWEZIGHEID & RPE */}
      {tab === "attendance" && activeTraining && (
        <>
          <div className="glass-card p-3.5 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500 overflow-x-auto">
            {activeThemes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pr-3 border-r border-slate-200 dark:border-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                {activeThemes.map((th) => (
                  <span
                    key={th.id}
                    className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold"
                  >
                    [{th.phase}] {th.title}
                  </span>
                ))}
              </div>
            )}
            {activeTraining.blocks.map((block, idx) => (
              <div key={block.id} className="flex items-center gap-2 shrink-0">
                {idx > 0 && (
                  <span className="text-slate-300 dark:text-slate-700">→</span>
                )}
                <span
                  className={
                    idx === 0 ? "w-2 h-2 rounded-full bg-[#10B981]" : "hidden"
                  }
                />
                <span className="text-slate-900 dark:text-white font-semibold">
                  {block.part}:
                </span>
                <span>
                  {block.title} ({block.durationMin}m)
                </span>
              </div>
            ))}
          </div>

          <div className="glass-card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#10B981]" />
                <span className="font-bold text-sm text-slate-800 dark:text-white">
                  Spelerslijst · Aanwezigheid &amp; RPE-belasting
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  {(
                    [
                      { id: "all", label: `Alle (${players.length})` },
                      { id: "present", label: `Aanwezig (${presentCount})` },
                      { id: "injury", label: `Blessure (${injuredPlayers.length})` },
                      { id: "school_sick", label: "Ziek / School" },
                    ] as Array<{ id: FilterStatus; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFilterStatus(opt.id)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                        filterStatus === opt.id
                          ? "bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-sm"
                          : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Zoek speler..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-semibold text-slate-400 uppercase tracking-wider bg-slate-50 dark:bg-slate-900">
                    <th className="py-2.5 px-3">Speler</th>
                    <th className="py-2.5 px-2">Pos.</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-3">RPE Belasting (1-10)</th>
                    <th className="py-2.5 px-3">Minuten (50%)</th>
                    <th className="py-2.5 px-3">Werkpunt / Focus</th>
                    {onSavePlayer && (
                      <th className="py-2.5 px-3 text-right sticky right-0 z-10 bg-slate-50 dark:bg-slate-900 border-l border-slate-100 dark:border-slate-800">
                        Bewerk
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredPlayers.map((p) => {
                    const rec = activeTraining.records.find(
                      (r) => r.playerId === p.id
                    ) ?? {
                      playerId: p.id,
                      status: "present" as AttendanceStatus,
                      rpe: 6,
                    };
                    const pct = getPlayerMinutesPercentage(state, p.id);
                    const isLow = pct < 50;
                    const primaryTeamName = getPrimaryTeamName(p);

                    return (
                      <tr
                        key={p.id}
                        className="group hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                AVATAR_COLORS[p.position] ?? AVATAR_COLORS.MID
                              }`}
                            >
                              {getInitials(p.name)}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                                <span>{p.name}</span>
                                {primaryTeamName && (
                                  <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[9px] font-bold">
                                    Dubbel
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {p.jerseyNumber > 0 ? `#${p.jerseyNumber} · ` : ""}
                                {primaryTeamName ?? team.name}
                                {p.promotionReady ? " · ★ Doorstroom" : ""}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${
                              POSITION_COLORS[p.position] ?? POSITION_COLORS.MID
                            }`}
                          >
                            {p.position}
                          </span>
                        </td>

                        <td className="py-2.5 px-2">
                          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800/80 p-0.5 border border-slate-200/60 dark:border-slate-700/60">
                            {(
                              [
                                "present",
                                "injury",
                                "sick",
                                "school",
                              ] as AttendanceStatus[]
                            ).map((st) => {
                              const active = rec.status === st;
                              const label =
                                st === "present"
                                  ? "A"
                                  : st === "injury"
                                  ? "B"
                                  : st === "sick"
                                  ? "Z"
                                  : "S";
                              let activeClass = "bg-[#059669] text-white";
                              if (st === "injury") activeClass = "bg-[#BE123C] text-white";
                              if (st === "sick") activeClass = "bg-amber-500 text-slate-950";
                              if (st === "school") activeClass = "bg-[#1D4ED8] text-white";

                              return (
                                <button
                                  key={st}
                                  type="button"
                                  title={
                                    st === "present"
                                      ? "Aanwezig"
                                      : st === "injury"
                                      ? "Blessure"
                                      : st === "sick"
                                      ? "Ziek"
                                      : "School"
                                  }
                                  onClick={() =>
                                    onAttendanceChange(
                                      activeTraining.id,
                                      p.id,
                                      st,
                                      rec.rpe
                                    )
                                  }
                                  className={`w-6 h-6 rounded-md text-[10px] font-bold transition ${
                                    active
                                      ? activeClass
                                      : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </td>

                        <td className="py-2.5 px-3">
                          {rec.status === "injury" ? (
                            <span className="text-xs text-rose-600 dark:text-rose-400 font-medium whitespace-nowrap">
                              {p.injuryNote || "Blessure (Return-to-play)"}
                            </span>
                          ) : rec.status === "school" ? (
                            <span className="text-xs text-sky-600 dark:text-sky-400 font-medium whitespace-nowrap">
                              Afwezig · School
                            </span>
                          ) : rec.status === "sick" ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                              Afwezig · Ziek
                            </span>
                          ) : (
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                                <button
                                  key={num}
                                  type="button"
                                  onClick={() =>
                                    onAttendanceChange(
                                      activeTraining.id,
                                      p.id,
                                      rec.status,
                                      num
                                    )
                                  }
                                  className={`w-5 h-5 rounded text-[10px] transition ${handleRpeColor(
                                    num,
                                    rec.rpe === num,
                                    num < rec.rpe
                                  )}`}
                                >
                                  {num}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5 min-w-[95px]">
                            <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isLow
                                    ? "bg-amber-500"
                                    : pct >= 70
                                    ? "bg-[#059669]"
                                    : "bg-sky-600"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                              <div className="absolute left-[50%] top-0 w-0.5 h-full bg-slate-300 dark:bg-slate-600" />
                            </div>
                            <span
                              className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                                isLow
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-slate-600 dark:text-slate-300"
                              }`}
                            >
                              {pct}%
                            </span>
                          </div>
                        </td>

                        <td className="py-2.5 px-3">
                          <span className="text-[11px] text-slate-600 dark:text-slate-400 block max-w-[145px] truncate">
                            {p.evaluations[p.evaluations.length - 1]?.focusPoint ||
                              "—"}
                          </span>
                        </td>

                        {onSavePlayer && (
                          <td className="py-2.5 px-3 text-right sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 border-l border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => openEditPlayerModal(p)}
                              title={`Bewerk ${p.name}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {filteredPlayers.length === 0 && (
                    <tr>
                      <td
                        colSpan={onSavePlayer ? 7 : 6}
                        className="py-8 text-center text-xs text-slate-500"
                      >
                        Geen spelers gevonden voor deze filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Wijzigingen worden direct opgeslagen in Supabase</span>
              </div>
              <button
                type="button"
                onClick={() => setTab("match")}
                className="px-4 py-2 rounded-lg bg-[#0F172A] dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white font-bold"
              >
                Volgende: Wedstrijd &amp; minuten →
              </button>
            </div>
          </div>
        </>
      )}

      {/* TAB: TRAININGEN & VV-THEMA'S */}
      {tab === "trainings" && (
        <TrainingBuilder
          teamId={team.id}
          teamName={team.name}
          themeCategory={resolvedThemeCategory}
          coachName={team.coachName}
          trainings={teamTrainings}
          editSessionId={editSessionId}
          onClearEditSession={() => setEditSessionId(null)}
          onCreateTraining={onCreateTraining}
          onUpdateTraining={onUpdateTraining}
          onDeleteTraining={onDeleteTraining}
          onOpenAttachment={onOpenAttachment}
        />
      )}

      {/* TAB: WEDSTRIJDEN & MINUTEN */}
      {tab === "match" && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onLogMatch(
                  team.id,
                  opponent,
                  scoreFor,
                  scoreAgainst,
                  team.seasonMinutesPerMatch,
                  starterIds,
                  goalScorerId || undefined,
                  assistProviderId || undefined
                );
                setOpponent("");
                setGoalScorerId("");
                setAssistProviderId("");
                setMatchSavedMsg(true);
                setTimeout(() => setMatchSavedMsg(false), 3000);
              }}
              className="lg:col-span-2 glass-card p-6 space-y-4"
            >
              <h2 className="font-bold text-lg">
                Wedstrijd &amp; speelminuten registreren
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Tegenstander (bijv. KRC Genk)"
                  value={opponent}
                  onChange={(e) => setOpponent(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={scoreFor}
                    onChange={(e) => setScoreFor(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-center font-bold"
                  />
                  <span className="font-bold">-</span>
                  <input
                    type="number"
                    min={0}
                    value={scoreAgainst}
                    onChange={(e) => setScoreAgainst(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm text-center font-bold"
                  />
                </div>
                <div className="text-xs text-slate-500 flex items-center">
                  Basiself:{" "}
                  <strong className="ml-1 text-slate-900 dark:text-white">
                    {starterIds.length}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {players.map((p) => {
                  const active = starterIds.includes(p.id);
                  const isDual = Boolean(getPrimaryTeamName(p));
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setStarterIds((prev) =>
                          prev.includes(p.id)
                            ? prev.filter((x) => x !== p.id)
                            : [...prev, p.id]
                        )
                      }
                      className={`px-3 py-2.5 rounded-xl text-left text-xs font-medium border transition ${
                        active
                          ? "bg-[#10B981]/15 border-[#10B981] text-slate-900 dark:text-white"
                          : "border-slate-200 dark:border-slate-800 text-slate-500"
                      }`}
                    >
                      {p.jerseyNumber > 0 && (
                        <span className="font-mono mr-1.5">#{p.jerseyNumber}</span>
                      )}
                      {p.name}
                      {isDual && (
                        <span className="ml-1 text-[9px] font-bold text-amber-600 dark:text-amber-400">
                          (D)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={goalScorerId}
                  onChange={(e) => setGoalScorerId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="">Doelpuntmaker (optioneel)</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatJerseyPrefix(p.jerseyNumber)}
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={assistProviderId}
                  onChange={(e) => setAssistProviderId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="">Assist (optioneel)</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatJerseyPrefix(p.jerseyNumber)}
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white font-bold text-sm transition"
                >
                  Wedstrijd opslaan
                </button>
                {matchSavedMsg && (
                  <span className="text-sm font-semibold text-emerald-600">
                    Opgeslagen!
                  </span>
                )}
              </div>
            </form>

            <div className="glass-card p-6 space-y-3">
              <h3 className="font-bold">Speelminuten % (50% norm)</h3>
              <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                {players.map((p) => {
                  const pct = getPlayerMinutesPercentage(state, p.id);
                  const low = pct < 50;
                  return (
                    <div key={p.id} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium truncate">{p.name}</span>
                        <span
                          className={
                            low
                              ? "text-amber-600 font-bold tabular-nums"
                              : "text-slate-500 tabular-nums"
                          }
                        >
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            low ? "bg-amber-500" : "bg-[#059669]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <div className="absolute left-[50%] top-0 w-0.5 h-full bg-slate-300 dark:bg-slate-600" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Gespeelde wedstrijden (historiek) */}
          <section className="glass-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#10B981]" />
                <h3 className="font-bold text-sm">
                  Gespeelde wedstrijden ({teamMatches.length})
                </h3>
              </div>
            </div>

            {teamMatches.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nog geen wedstrijden geregistreerd voor {team.name}.
              </p>
            ) : (
              <div className="space-y-3">
                {teamMatches.map((match) => {
                  const ext = match as ExtendedMatchRecord;
                  const stats = Array.isArray(ext.stats) ? ext.stats : [];
                  const goalNames = stats
                    .filter((s) => s.goals > 0)
                    .map((s) => {
                      const n = getPlayerName(s.playerId);
                      return n ? (s.goals > 1 ? `${n} (${s.goals})` : n) : "";
                    })
                    .filter(Boolean);
                  const assistNames = stats
                    .filter((s) => s.assists > 0)
                    .map((s) => {
                      const n = getPlayerName(s.playerId);
                      return n ? (s.assists > 1 ? `${n} (${s.assists})` : n) : "";
                    })
                    .filter(Boolean);
                  const isEditing = editingMatchId === match.id;
                  const isConfirmDelete = confirmDeleteMatchId === match.id;

                  if (isEditing && onUpdateMatch) {
                    return (
                      <form
                        key={match.id}
                        onSubmit={handleSaveMatchEdit}
                        className="p-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <input
                            type="date"
                            value={mDate}
                            onChange={(e) => setMDate(e.target.value)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                          <input
                            type="text"
                            required
                            value={mOpponent}
                            onChange={(e) => setMOpponent(e.target.value)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                          <select
                            value={mIsHome ? "home" : "away"}
                            onChange={(e) => setMIsHome(e.target.value === "home")}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          >
                            <option value="home">Thuis</option>
                            <option value="away">Uit</option>
                          </select>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              value={mScoreFor}
                              onChange={(e) => setMScoreFor(Number(e.target.value))}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-center font-bold"
                            />
                            <span className="font-bold text-xs">-</span>
                            <input
                              type="number"
                              min={0}
                              value={mScoreAgainst}
                              onChange={(e) =>
                                setMScoreAgainst(Number(e.target.value))
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-center font-bold"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMatchId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                          >
                            Annuleer
                          </button>
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold"
                          >
                            Opslaan
                          </button>
                        </div>
                      </form>
                    );
                  }

                  const resultTone =
                    match.scoreFor > match.scoreAgainst
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900"
                      : match.scoreFor < match.scoreAgainst
                      ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900"
                      : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";

                  return (
                    <div
                      key={match.id}
                      className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500">
                            <Calendar className="w-3 h-3" /> {match.date}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {ext.isHome === false ? "Uit" : "Thuis"} vs{" "}
                            {match.opponent}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-xs font-bold tabular-nums ${resultTone}`}
                          >
                            {match.scoreFor} - {match.scoreAgainst}
                          </span>
                        </div>
                        {(goalNames.length > 0 || assistNames.length > 0) && (
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                            {goalNames.length > 0 && (
                              <span>Goals: {goalNames.join(", ")}</span>
                            )}
                            {assistNames.length > 0 && (
                              <span>Assists: {assistNames.join(", ")}</span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {onUpdateMatch && (
                          <button
                            type="button"
                            onClick={() => openEditMatch(match)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-emerald-400 transition"
                          >
                            <Pencil className="w-3 h-3" /> Bewerk
                          </button>
                        )}
                        {onDeleteMatch &&
                          (isConfirmDelete ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteMatch(match.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                              >
                                Wissen
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMatchId(null)}
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                              >
                                Nee
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMatchId(match.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                              title="Verwijder wedstrijd"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: POP EVALUATIES — lege staat */}
      {tab === "pop" && !activePlayer && (
        <div className="glass-card p-8 text-center space-y-3">
          <p className="text-sm text-slate-500">
            Nog geen spelers in {team.name} om een POP-evaluatie op te maken.
          </p>
          {onSavePlayer && (
            <button
              type="button"
              onClick={openCreatePlayerModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold"
            >
              <UserPlus className="w-3.5 h-3.5" /> Eerste speler toevoegen
            </button>
          )}
        </div>
      )}

      {/* TAB: POP EVALUATIES */}
      {tab === "pop" && activePlayer && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="glass-card p-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Kies speler
              </label>
              <select
                value={activePlayer.id}
                onChange={(e) => selectPlayer(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatJerseyPrefix(p.jerseyNumber)}
                    {p.name} ({p.position})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{activePlayer.name}</span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {getLatestEvalAverage(activePlayer)}/5
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                {activePlayer.position} · Groei:{" "}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  +{getPlayerGrowthScore(activePlayer).toFixed(2)}
                </strong>
                {getPrimaryTeamName(activePlayer) && (
                  <span> · Hoofdploeg: {getPrimaryTeamName(activePlayer)}</span>
                )}
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="pillar" tick={{ fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 5]} tickCount={6} />
                  <Radar
                    name={activePlayer.name}
                    dataKey="score"
                    stroke="#059669"
                    fill="#10B981"
                    fillOpacity={0.35}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onAddEvaluation(
                  activePlayer.id,
                  {
                    technical: tech,
                    tactical: tac,
                    physical: phy,
                    mental: men,
                    focusPoint: focusPoint.trim() || "Algemene ontwikkeling",
                    notes: evalNotes.trim() || undefined,
                  },
                  team.id
                );
                setEvalNotes("");
                setEvalSavedMsg(true);
                setTimeout(() => setEvalSavedMsg(false), 3000);
              }}
              className="glass-card p-6 space-y-4"
            >
              <h2 className="font-bold text-base">
                Nieuwe POP-evaluatie — {activePlayer.name}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    { label: "Technisch", value: tech, setter: setTech },
                    { label: "Tactisch", value: tac, setter: setTac },
                    { label: "Fysiek", value: phy, setter: setPhy },
                    { label: "Mentaal", value: men, setter: setMen },
                  ] as const
                ).map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{item.label}</span>
                      <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                        {item.value} / 5
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={item.value}
                      onChange={(e) => item.setter(Number(e.target.value))}
                      className="w-full accent-[#059669]"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Werkpunt / focuspunt
                </label>
                <input
                  type="text"
                  required
                  value={focusPoint}
                  onChange={(e) => setFocusPoint(e.target.value)}
                  placeholder="Bijv. Eerste balaanname voorwaarts onder druk"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Toelichting / observaties (optioneel)
                </label>
                <textarea
                  rows={2}
                  value={evalNotes}
                  onChange={(e) => setEvalNotes(e.target.value)}
                  placeholder="Korte feedback voor speler/ouders..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0F172A] dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white font-bold text-sm transition"
                >
                  Evaluatie opslaan
                </button>
                {evalSavedMsg && (
                  <span className="text-xs font-semibold text-emerald-600">
                    Opgeslagen!
                  </span>
                )}
              </div>
            </form>

            <div className="glass-card p-5 space-y-3">
              <h3 className="font-bold text-sm">
                Historiek ({activePlayer.evaluations.length})
              </h3>
              {activePlayer.evaluations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nog geen eerdere evaluaties geregistreerd.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {[...activePlayer.evaluations].reverse().map((ev) => {
                    const avg = (
                      (ev.technical + ev.tactical + ev.physical + ev.mental) /
                      4
                    ).toFixed(1);
                    return (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-slate-500">
                            {ev.date}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            Gem. {avg}/5
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          Focus: {ev.focusPoint}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          T:{ev.technical} · Tac:{ev.tactical} · F:{ev.physical}{" "}
                          · M:{ev.mental}
                        </div>
                        {ev.notes && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                            {ev.notes}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB: MEDISCH & KINESITHERAPIE */}
      {tab === "medical" && (
        <section className="space-y-6">
          <div className="glass-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-rose-500" />
                <div>
                  <h2 className="font-bold text-base">
                    Actieve blessures &amp; Return-to-Play ({injuredPlayers.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Zet hier enkel coachingsrichtlijnen (geen medische diagnoses — GDPR).
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold">
                {healthyPlayers.length} / {players.length} fit
              </span>
            </div>

            {injuredPlayers.length === 0 ? (
              <p className="text-xs text-slate-500">
                Momenteel zijn alle spelers van {team.name} beschikbaar.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {injuredPlayers.map((p) => {
                  const primaryTeamName = getPrimaryTeamName(p);
                  return (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                          <span>
                            {formatJerseyPrefix(p.jerseyNumber)}
                            {p.name}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            ({p.position})
                          </span>
                          {primaryTeamName && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[9px] font-bold">
                              Dubbel ({primaryTeamName})
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-rose-700 dark:text-rose-300">
                          {p.injuryNote || "Blessure gemeld op laatste training"}
                        </p>
                      </div>
                      {onSavePlayer && (
                        <div className="flex flex-col gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMarkRecovered(p)}
                            className="px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-[11px] font-bold"
                          >
                            Fit melden
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPlayerModal(p)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                          >
                            Bewerk
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {onSavePlayer && healthyPlayers.length > 0 && (
            <form
              onSubmit={handleQuickAddInjury}
              className="glass-card p-6 space-y-3"
            >
              <h3 className="font-bold text-sm">Snelle blessuremelding</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  required
                  value={quickInjuryPlayerId}
                  onChange={(e) => setQuickInjuryPlayerId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="">Kies fitte speler...</option>
                  {healthyPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatJerseyPrefix(p.jerseyNumber)}
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={quickInjuryNote}
                  onChange={(e) => setQuickInjuryNote(e.target.value)}
                  placeholder="Richtlijn voor trainer (bijv. aangepast trainen)"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  Blessure melden
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* MODAL: SPELER TOEVOEGEN / BEWERKEN */}
      {playerModalOpen && onSavePlayer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setPlayerModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                {editingPlayerId
                  ? "Speler bewerken"
                  : `Nieuwe speler (${team.name})`}
              </h2>
              <button
                type="button"
                onClick={() => setPlayerModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isEditingDualPlayer && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                <strong>Dubbelspeler:</strong> hoofdploeg is{" "}
                <strong>{editingPrimaryTeamName}</strong>. Bij opslaan blijft
                de hoofdploeg behouden.
              </div>
            )}

            <form onSubmit={handlePlayerFormSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Volledige naam
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Bijv. Lukas Peeters"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Rugnummer (0 = nog onbekend)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    required
                    value={pJersey}
                    onChange={(e) => setPJersey(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Positie
                  </label>
                  <select
                    value={pPosition}
                    onChange={(e) => setPPosition(e.target.value as PlayerPosition)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    {POSITION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Reeds gespeelde seizoensminuten
                </label>
                <input
                  type="number"
                  min={0}
                  value={pMinutes}
                  onChange={(e) => setPMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Blessurenotitie / RTP-opmerking (laat leeg indien fit)
                </label>
                <input
                  type="text"
                  value={pInjuryNote}
                  onChange={(e) => setPInjuryNote(e.target.value)}
                  placeholder="Bijv. Aangepast trainen · terug verwacht 15/01"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pPromotionReady}
                  onChange={(e) => setPPromotionReady(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Klaar voor doorstroom naar hogere categorie</span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {editingPlayerId && isEditingDualPlayer ? (
                  onUnlinkPlayerFromTeam ? (
                    confirmUnlinkPlayer ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleConfirmUnlinkPlayer}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                        >
                          Bevestig loskoppelen
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmUnlinkPlayer(false)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                        >
                          Annuleer
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmUnlinkPlayer(true)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                      >
                        <UserMinus className="w-3.5 h-3.5" /> Koppel los van{" "}
                        {team.name}
                      </button>
                    )
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      Verwijderen via hoofdploeg
                    </span>
                  )
                ) : editingPlayerId && onDeletePlayer ? (
                  confirmDeletePlayer ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleConfirmDeletePlayer}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        Definitief wissen
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePlayer(false)}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        Annuleer
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePlayer(true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Verwijder speler
                    </button>
                  )
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPlayerModalOpen(false)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    Annuleer
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold"
                  >
                    {editingPlayerId ? "Opslaan" : "Toevoegen"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
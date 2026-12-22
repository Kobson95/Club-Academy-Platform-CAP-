"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Calendar,
  ClipboardCheck,
  HeartPulse,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { LoginScreen } from "@/components/LoginScreen";
import { MedicalPanel } from "@/components/MedicalPanel";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  MatchUpdatePayload,
  PlayerSavePayload,
  TrainerView,
} from "@/components/TrainerView";
import { TvjoView } from "@/components/TvjoView";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import {
  addEvaluationInDb,
  compareTeamLabels,
  createTrainingInDb,
  deleteMatchInDb,
  deleteMedicalCaseInDb,
  deletePlayerInDb,
  deleteTrainingInDb,
  getPlayerTeamUuids,
  getTrainingAttachmentSignedUrl,
  linkPlayerToTeamInDb,
  loadAcademyData,
  loadMedicalWorkspaceData,
  logMatchInDb,
  MedicalMutationResult,
  MedicalWorkspaceData,
  resolveTeamUuid,
  saveMedicalCaseInDb,
  SaveMedicalCaseInput,
  savePlayerInDb,
  TeamMapping,
  ThemeMapping,
  unlinkPlayerFromTeamInDb,
  updateAttendanceInDb,
  updateMatchInDb,
  updateTrainingInDb,
} from "@/lib/supabaseData";
import { TrainingUpdatePayload } from "@/components/TrainingBuilder";
import { updateAttendanceRecord } from "@/lib/store";
import {
  AcademyState,
  AgeGroup,
  AttendanceStatus,
  PlayerEvaluation,
  TrainingAttachment,
  TrainingBlock,
  UserAccount,
} from "@/lib/types";

type AppSection =
  | "dashboard"
  | "squad"
  | "attendance"
  | "trainings"
  | "match"
  | "pop"
  | "medical";

type DbRole = "club_admin" | "tvjo" | "trainer" | "medical";

interface SessionContext {
  user: UserAccount;
  clubId: string;
  clubName: string;
  dbRole: DbRole;
  assignedTeamIds: AgeGroup[];
  assignedTeamNames: string[];
  assignedTeamName?: string;
}

const EMPTY_MEDICAL_WORKSPACE: MedicalWorkspaceData = {
  players: [],
  cases: [],
};

const EMPTY_TEAM_MAPPING: TeamMapping = {
  uuidByAgeGroup: {},
  ageGroupByUuid: {},
  uuidByTeamId: {},
  teamNameByUuid: {},
  ageGroupLabelByUuid: {},
  playerIdsByTeamUuid: {},
  teamUuidsByPlayerId: {},
  primaryTeamUuidByPlayerId: {},
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function defaultTitleForRole(role: DbRole): string {
  switch (role) {
    case "club_admin":
      return "Clubbeheerder / TVJO";
    case "tvjo":
      return "TVJO";
    case "medical":
      return "Medisch / Kinesitherapie";
    default:
      return "Trainer";
  }
}

export default function HomePage() {
  const [state, setState] = useState<AcademyState | null>(null);
  const [medicalWorkspace, setMedicalWorkspace] =
    useState<MedicalWorkspaceData>(EMPTY_MEDICAL_WORKSPACE);
  const [teamMapping, setTeamMapping] = useState<TeamMapping>(EMPTY_TEAM_MAPPING);
  const [themeMapping, setThemeMapping] = useState<ThemeMapping>({
    uuidByFrontendId: {},
    frontendIdByUuid: {},
  });
  const [sessionCtx, setSessionCtx] = useState<SessionContext | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "error">("idle");
  const [dbError, setDbError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [section, setSection] = useState<AppSection>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const loadedUserIdRef = useRef<string | null>(null);
  const dbRoleRef = useRef<DbRole | null>(null);

  const refreshMedicalData = useCallback(async (clubId: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setDataLoading(true);
    setDbError(null);
    try {
      const workspace = await loadMedicalWorkspaceData(supabase, clubId);
      setMedicalWorkspace(workspace);
      setSyncStatus("idle");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Fout bij laden van medische dossiers.";
      setDbError(msg);
      setSyncStatus("error");
    } finally {
      setDataLoading(false);
    }
  }, []);

  const refreshClubData = useCallback(
    async (clubId: string, includeMedical?: boolean) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const shouldLoadMedical = includeMedical ?? dbRoleRef.current === "club_admin";
      setDataLoading(true);
      setDbError(null);
      try {
        if (shouldLoadMedical) {
          const [loaded, workspace] = await Promise.all([
            loadAcademyData(supabase, clubId),
            loadMedicalWorkspaceData(supabase, clubId),
          ]);
          setState(loaded.state);
          setTeamMapping(loaded.teamMapping);
          setThemeMapping(loaded.themeMapping);
          setMedicalWorkspace(workspace);
        } else {
          const loaded = await loadAcademyData(supabase, clubId);
          setState(loaded.state);
          setTeamMapping(loaded.teamMapping);
          setThemeMapping(loaded.themeMapping);
          setMedicalWorkspace(EMPTY_MEDICAL_WORKSPACE);
        }
        setSyncStatus("idle");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Fout bij laden van clubdata.";
        setDbError(msg);
        setSyncStatus("error");
      } finally {
        setDataLoading(false);
      }
    },
    []
  );

  const loadUserContext = useCallback(
    async (userId: string, fallbackEmail?: string | null) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setSessionCtx(null);
        setAuthError("Supabase-configuratie ontbreekt.");
        setAuthChecking(false);
        return;
      }

      setAuthChecking(true);
      setAuthError(null);
      setBlockedMessage(null);
      setDbError(null);

      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", userId)
          .maybeSingle();

        const { data: membership, error: memberError } = await supabase
          .from("club_members")
          .select("club_id, role, title, is_active")
          .eq("user_id", userId)
          .eq("is_active", true)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (memberError) {
          setSessionCtx(null);
          setAuthError(`Kon clublidmaatschap niet ophalen: ${memberError.message}`);
          loadedUserIdRef.current = null;
          dbRoleRef.current = null;
          return;
        }

        if (!membership) {
          await supabase.auth.signOut();
          setSessionCtx(null);
          setAuthError(
            "Je account is geldig, maar nog niet gekoppeld aan een actieve club in CAP."
          );
          loadedUserIdRef.current = null;
          dbRoleRef.current = null;
          return;
        }

        const clubId = String(membership.club_id);
        const dbRole = membership.role as DbRole;

        const { data: clubRow } = await supabase
          .from("clubs")
          .select("name")
          .eq("id", clubId)
          .maybeSingle();

        const clubName = clubRow?.name ?? "CAP Club";
        const displayName =
          profile?.full_name ||
          (fallbackEmail ? fallbackEmail.split("@")[0] : "Gebruiker");

        // Aparte, GDPR-minimale werkruimte voor medische staf (laadt geen trainingen/POP/wedstrijden)
        if (dbRole === "medical") {
          loadedUserIdRef.current = userId;
          dbRoleRef.current = "medical";
          setState(null);
          setTeamMapping(EMPTY_TEAM_MAPPING);
          setSessionCtx({
            user: {
              id: userId,
              name: displayName,
              email: profile?.email ?? fallbackEmail ?? undefined,
              role: "trainer",
              title: membership.title || defaultTitleForRole(dbRole),
            },
            clubId,
            clubName,
            dbRole,
            assignedTeamIds: [],
            assignedTeamNames: [],
          });
          setSection("medical");
          await refreshMedicalData(clubId);
          return;
        }

        let assignedTeamIds: AgeGroup[] = [];
        let assignedTeamNames: string[] = [];
        let assignedTeamId: AgeGroup | undefined;
        let assignedTeamName: string | undefined;

        if (dbRole === "trainer") {
          const { data: staffRows } = await supabase
            .from("team_staff")
            .select("team_id")
            .eq("club_id", clubId)
            .eq("user_id", userId);

          const uniqueTeamIds = Array.from(
            new Set((staffRows ?? []).map((row) => String(row.team_id)))
          );

          if (uniqueTeamIds.length > 0) {
            const { data: teamRows } = await supabase
              .from("teams")
              .select("id, age_group, name")
              .eq("club_id", clubId)
              .in("id", uniqueTeamIds);

            const sortedTeams = [
              ...((teamRows ?? []) as Array<{
                id: string;
                age_group: string | null;
                name: string;
              }>),
            ].sort((a, b) => compareTeamLabels(a.name, b.name, a.age_group, b.age_group));

            assignedTeamIds = sortedTeams.map((t) => String(t.id));
            assignedTeamNames = sortedTeams.map(
              (t) => t.name || t.age_group || "Ploeg"
            );
            assignedTeamId = assignedTeamIds[0];
            assignedTeamName = assignedTeamNames[0];
          }

          if (assignedTeamIds.length === 0) {
            loadedUserIdRef.current = userId;
            dbRoleRef.current = dbRole;
            setSessionCtx({
              user: {
                id: userId,
                name: displayName,
                email: profile?.email ?? fallbackEmail ?? undefined,
                role: "trainer",
                title: membership.title || defaultTitleForRole(dbRole),
              },
              clubId,
              clubName,
              dbRole,
              assignedTeamIds: [],
              assignedTeamNames: [],
            });
            setBlockedMessage(
              "Je account is gekoppeld aan de club, maar nog niet aan een ploeg toegewezen. Vraag je clubbeheerder om je aan je ploeg te koppelen."
            );
            return;
          }
        }

        const appRole: UserAccount["role"] = dbRole === "trainer" ? "trainer" : "tvjo";
        loadedUserIdRef.current = userId;
        dbRoleRef.current = dbRole;
        setSessionCtx({
          user: {
            id: userId,
            name: displayName,
            email: profile?.email ?? fallbackEmail ?? undefined,
            role: appRole,
            title: membership.title || defaultTitleForRole(dbRole),
            teamId: assignedTeamId,
          },
          clubId,
          clubName,
          dbRole,
          assignedTeamIds,
          assignedTeamNames,
          assignedTeamName,
        });
        setSection(appRole === "tvjo" ? "dashboard" : "attendance");

        await refreshClubData(clubId, dbRole === "club_admin");
      } finally {
        setAuthChecking(false);
      }
    },
    [refreshClubData, refreshMedicalData]
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("cap_academy_user_v2");
      window.localStorage.removeItem("cap_academy_state_v2");
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthChecking(false);
      return;
    }

    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const activeUser = data.session?.user;
      if (activeUser) {
        void loadUserContext(activeUser.id, activeUser.email);
      } else {
        setSessionCtx(null);
        setAuthChecking(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "SIGNED_OUT" || !session?.user) {
        loadedUserIdRef.current = null;
        dbRoleRef.current = null;
        setSessionCtx(null);
        setState(null);
        setTeamMapping(EMPTY_TEAM_MAPPING);
        setMedicalWorkspace(EMPTY_MEDICAL_WORKSPACE);
        setBlockedMessage(null);
        setDbError(null);
        setAuthChecking(false);
        return;
      }

      if (loadedUserIdRef.current !== session.user.id) {
        void loadUserContext(session.user.id, session.user.email);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [dark]);

  const user = sessionCtx?.user ?? null;
  const canAccessMedicalCases =
    sessionCtx?.dbRole === "club_admin" || sessionCtx?.dbRole === "medical";

  const trainerTeamIdSet = useMemo(() => {
    if (!sessionCtx || sessionCtx.dbRole !== "trainer") return null;
    return new Set(sessionCtx.assignedTeamIds);
  }, [sessionCtx]);

  const assignedTeamLabel = useMemo(() => {
    if (sessionCtx?.assignedTeamName) return sessionCtx.assignedTeamName;
    if (user?.teamId && state) {
      return state.teams.find((t) => t.id === user.teamId)?.name ?? "Ploeg";
    }
    return "Ploeg";
  }, [sessionCtx, state, user]);

  const scopedPlayers = useMemo(() => {
    if (!state || !user) return [];
    if (user.role === "trainer" && trainerTeamIdSet) {
      return state.players.filter((p) =>
        getPlayerTeamUuids(p, teamMapping).some((tid) => trainerTeamIdSet.has(tid))
      );
    }
    return state.players;
  }, [state, user, trainerTeamIdSet, teamMapping]);

  const scopedTrainings = useMemo(() => {
    if (!state || !user) return [];
    if (user.role === "trainer" && trainerTeamIdSet) {
      return state.trainings.filter((t) => trainerTeamIdSet.has(t.teamId));
    }
    return state.trainings;
  }, [state, user, trainerTeamIdSet]);

  const scopedInjuryCount = useMemo(() => {
    return scopedPlayers.filter((p) => Boolean(p.injuryNote)).length;
  }, [scopedPlayers]);

  const medicalBadgeCount = useMemo(() => {
    if (canAccessMedicalCases) {
      const playerIds = new Set<string>();
      for (const c of medicalWorkspace.cases) {
        if (c.phase !== "cleared") playerIds.add(c.playerId);
      }
      for (const p of medicalWorkspace.players) {
        if (p.availabilityStatus !== "available") playerIds.add(p.id);
      }
      return playerIds.size;
    }
    return scopedInjuryCount;
  }, [canAccessMedicalCases, medicalWorkspace, scopedInjuryCount]);

  const runDbMutation = useCallback(
    async (action: () => Promise<void>, rethrow = false) => {
      if (!sessionCtx) return;
      setSyncStatus("saving");
      setDbError(null);
      try {
        await action();
        await refreshClubData(sessionCtx.clubId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Opslaan in Supabase mislukt.";
        setDbError(msg);
        setSyncStatus("error");
        await refreshClubData(sessionCtx.clubId);
        if (rethrow) throw err;
      }
    },
    [refreshClubData, sessionCtx]
  );

  const handleSaveMedicalCase = async (
    input: SaveMedicalCaseInput
  ): Promise<MedicalMutationResult> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) {
      throw new Error("Geen actieve Supabase-sessie gevonden. Vernieuw de pagina.");
    }
    setSyncStatus("saving");
    setDbError(null);
    try {
      const result = await saveMedicalCaseInDb(
        supabase,
        sessionCtx.clubId,
        sessionCtx.user.id,
        input
      );
      if (sessionCtx.dbRole === "medical") {
        await refreshMedicalData(sessionCtx.clubId);
      } else {
        await refreshClubData(sessionCtx.clubId, true);
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Medisch dossier opslaan mislukt.";
      setDbError(msg);
      setSyncStatus("error");
      throw err;
    }
  };

  const handleDeleteMedicalCase = async (caseId: string): Promise<void> => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) {
      throw new Error("Geen actieve Supabase-sessie gevonden. Vernieuw de pagina.");
    }
    setSyncStatus("saving");
    setDbError(null);
    try {
      await deleteMedicalCaseInDb(supabase, sessionCtx.clubId, caseId);
      if (sessionCtx.dbRole === "medical") {
        await refreshMedicalData(sessionCtx.clubId);
      } else {
        await refreshClubData(sessionCtx.clubId, true);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Medisch dossier verwijderen mislukt.";
      setDbError(msg);
      setSyncStatus("error");
      throw err;
    }
  };

  const handleAttendanceChange = (
    trainingId: string,
    playerId: string,
    status: AttendanceStatus,
    rpe: number
  ) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !state || !sessionCtx) return;

    const targetTraining = state.trainings.find((t) => t.id === trainingId);
    const teamUuid = targetTraining
      ? resolveTeamUuid(targetTraining.teamId, teamMapping)
      : undefined;
    setState(updateAttendanceRecord(state, trainingId, playerId, status, rpe));
    setSyncStatus("saving");
    setDbError(null);

    void updateAttendanceInDb(
      supabase,
      sessionCtx.clubId,
      trainingId,
      playerId,
      status,
      rpe,
      teamUuid
    )
      .then(async () => {
        if (sessionCtx.dbRole === "club_admin") {
          await refreshMedicalData(sessionCtx.clubId);
        } else {
          setSyncStatus("idle");
        }
      })
      .catch(async (err: unknown) => {
        const msg = err instanceof Error ? err.message : "Aanwezigheid opslaan mislukt.";
        setDbError(msg);
        setSyncStatus("error");
        await refreshClubData(sessionCtx.clubId);
      });
  };

  const handleSavePlayer = (input: PlayerSavePayload) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) return;
    void runDbMutation(() => savePlayerInDb(supabase, sessionCtx.clubId, teamMapping, input));
  };

  const handleDeletePlayer = (playerId: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) return;
    void runDbMutation(() => deletePlayerInDb(supabase, sessionCtx.clubId, playerId));
  };

  const handleLinkPlayerToTeam = (teamId: AgeGroup, playerId: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) return;
    void runDbMutation(() =>
      linkPlayerToTeamInDb(supabase, sessionCtx.clubId, teamMapping, teamId, playerId)
    );
  };

  const handleUnlinkPlayerFromTeam = (teamId: AgeGroup, playerId: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) return;
    void runDbMutation(() =>
      unlinkPlayerFromTeamInDb(supabase, sessionCtx.clubId, teamMapping, teamId, playerId)
    );
  };

  const handleCreateTraining = async (input: {
    teamId: AgeGroup;
    title: string;
    date: string;
    durationMin: number;
    themeIds: string[];
    blocks: TrainingBlock[];
    attachment?: TrainingAttachment;
    attachmentFile?: File | null;
  }) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx || !state) {
      throw new Error("Geen actieve Supabase-sessie gevonden. Vernieuw de pagina.");
    }
    await runDbMutation(
      () =>
        createTrainingInDb(
          supabase,
          sessionCtx.clubId,
          sessionCtx.user.id,
          teamMapping,
          themeMapping,
          state.players,
          input
        ),
      true
    );
  };

  const handleUpdateTraining = async (updated: TrainingUpdatePayload) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) {
      throw new Error("Geen actieve Supabase-sessie gevonden. Vernieuw de pagina.");
    }
    await runDbMutation(
      () =>
        updateTrainingInDb(supabase, sessionCtx.clubId, teamMapping, themeMapping, updated),
      true
    );
  };

  const handleDeleteTraining = async (trainingId: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) {
      throw new Error("Geen actieve Supabase-sessie gevonden. Vernieuw de pagina.");
    }
    await runDbMutation(
      () => deleteTrainingInDb(supabase, sessionCtx.clubId, trainingId),
      true
    );
  };

  const handleOpenTrainingAttachment = async (storagePath: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      throw new Error("Supabase-configuratie ontbreekt.");
    }
    const win = window.open("", "_blank");
    try {
      const signedUrl = await getTrainingAttachmentSignedUrl(supabase, storagePath, 300);
      if (win) {
        win.location.href = signedUrl;
        win.opener = null;
      } else {
        window.location.assign(signedUrl);
      }
    } catch (err) {
      win?.close();
      throw err;
    }
  };

  const handleLogMatch = (
    teamId: AgeGroup,
    opponent: string,
    scoreFor: number,
    scoreAgainst: number,
    durationMinutes: number,
    starterIds: string[],
    goalScorerId?: string,
    assistProviderId?: string
  ) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx || !state) return;
    void runDbMutation(() =>
      logMatchInDb(supabase, sessionCtx.clubId, sessionCtx.user.id, teamMapping, state, {
        teamId,
        opponent,
        scoreFor,
        scoreAgainst,
        durationMinutes,
        starterIds,
        goalScorerId,
        assistProviderId,
      })
    );
  };

  const handleUpdateMatch = (input: MatchUpdatePayload) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx) return;
    void runDbMutation(() => updateMatchInDb(supabase, sessionCtx.clubId, input));
  };

  const handleDeleteMatch = (matchId: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx || !state) return;
    void runDbMutation(() =>
      deleteMatchInDb(supabase, sessionCtx.clubId, state, teamMapping, matchId)
    );
  };

  const handleAddEvaluation = (
    playerId: string,
    evalInput: Omit<PlayerEvaluation, "id" | "date">,
    teamId?: AgeGroup
  ) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !sessionCtx || !state) return;
    void runDbMutation(() =>
      addEvaluationInDb(
        supabase,
        sessionCtx.clubId,
        sessionCtx.user.id,
        teamMapping,
        state,
        playerId,
        evalInput,
        teamId
      )
    );
  };

  const handleSelectSection = (nextSection: AppSection) => {
    setSection(nextSection);
    setMobileMenuOpen(false);
  };

  const handleRefreshClick = () => {
    if (!sessionCtx) return;
    if (sessionCtx.dbRole === "medical") {
      void refreshMedicalData(sessionCtx.clubId);
    } else {
      void refreshClubData(sessionCtx.clubId);
    }
  };

  const handleLogout = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    loadedUserIdRef.current = null;
    dbRoleRef.current = null;
    setSessionCtx(null);
    setState(null);
    setTeamMapping(EMPTY_TEAM_MAPPING);
    setMedicalWorkspace(EMPTY_MEDICAL_WORKSPACE);
    setBlockedMessage(null);
    setAuthError(null);
    setDbError(null);
    setMobileMenuOpen(false);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
        <span>Sessie &amp; clubdata laden...</span>
      </div>
    );
  }

  if (!user || !sessionCtx) {
    return (
      <LoginScreen
        externalError={authError}
        onAuthenticated={async () => {
          const supabase = getSupabaseBrowserClient();
          if (!supabase) return;
          const { data } = await supabase.auth.getUser();
          if (data.user) {
            await loadUserContext(data.user.id, data.user.email);
          }
        }}
      />
    );
  }

  if (blockedMessage) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <div className="inline-flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>Toegang in voorbereiding</span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {blockedMessage}
          </p>
          <div className="text-xs text-slate-400">
            Ingelogd als <strong>{user.name}</strong> ({sessionCtx.clubName})
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition inline-flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Uitloggen
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeTone?: "neutral" | "danger";
  }> =
    sessionCtx.dbRole === "medical"
      ? [
          {
            id: "medical",
            label: "Medisch & Kine",
            icon: HeartPulse,
            badge: medicalBadgeCount,
            badgeTone: medicalBadgeCount > 0 ? "danger" : "neutral",
          },
        ]
      : [
          { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
          {
            id: "squad",
            label: "Selectie & Spelers",
            icon: Users,
            badge: scopedPlayers.length,
            badgeTone: "neutral",
          },
          { id: "attendance", label: "Aanwezigheid & RPE", icon: Calendar },
          {
            id: "trainings",
            label: "Trainingsplanner & VV",
            icon: BookOpen,
            badge: scopedTrainings.length,
            badgeTone: "neutral",
          },
          { id: "match", label: "Wedstrijden & Minuten", icon: Trophy },
          {
            id: "pop",
            label: user.role === "tvjo" ? "Talenten & Doorstroom" : "POP Evaluaties",
            icon: ClipboardCheck,
            badge: scopedPlayers.length,
            badgeTone: "neutral",
          },
          {
            id: "medical",
            label: "Medisch & Kine",
            icon: HeartPulse,
            badge: medicalBadgeCount,
            badgeTone: medicalBadgeCount > 0 ? "danger" : "neutral",
          },
        ];

  const sidebarContent = (
    <>
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Logo */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-[#10B981]">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white tracking-tight text-sm leading-none">
                CAP ACADEMY
              </div>
              <div className="text-[9px] text-emerald-400 font-semibold tracking-wider uppercase mt-1 truncate max-w-[160px]">
                {sessionCtx.clubName}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            aria-label="Sluit menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Team / Club context */}
        <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/70">
          <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">
            {sessionCtx.dbRole === "medical"
              ? "Medische werkruimte"
              : user.role === "tvjo"
              ? "Overzicht"
              : sessionCtx.assignedTeamIds.length > 1
              ? "Jouw ploegen"
              : "Huidig Team"}
          </div>
          <div className="text-xs font-bold text-white mt-0.5 truncate">
            {sessionCtx.dbRole === "medical"
              ? "Kine & Return-to-Play"
              : user.role === "tvjo"
              ? "Clubbrede Opleiding"
              : sessionCtx.assignedTeamIds.length > 1
              ? `${sessionCtx.assignedTeamIds.length} ploegen · ${scopedPlayers.length} unieke spelers`
              : `${assignedTeamLabel} · ${scopedPlayers.length} Spelers`}
          </div>
          {sessionCtx.dbRole === "trainer" && sessionCtx.assignedTeamNames.length > 1 && (
            <div className="text-[10px] text-emerald-400/90 mt-0.5 truncate">
              {sessionCtx.assignedTeamNames.join(", ")}
            </div>
          )}
          <div className="text-[10px] text-slate-400 mt-0.5 truncate">
            {user.name} ·{" "}
            {sessionCtx.dbRole === "medical"
              ? "Medisch"
              : sessionCtx.dbRole === "club_admin"
              ? "Clubbeheerder / TVJO"
              : user.role === "tvjo"
              ? "TVJO"
              : "Trainer"}
          </div>
        </div>

        {/* Navigatie */}
        <nav className="space-y-0.5">
          <div className="px-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Navigatie
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs transition text-left ${
                  active
                    ? "font-bold bg-[#10B981]/15 text-white border-l-2 border-l-[#10B981]"
                    : "font-semibold text-slate-400 hover:bg-slate-800/50 hover:text-white border-l-2 border-l-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#10B981]" : ""}`} />
                  <span className="truncate">{item.label}</span>
                </div>
                {typeof item.badge === "number" ? (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                      item.badgeTone === "danger"
                        ? "bg-rose-950/80 text-rose-300"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : active ? (
                  <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Live status, profiel & uitloggen */}
      <div className="shrink-0 p-3.5 border-t border-slate-800/70 space-y-2.5 bg-[#070C18]">
        <div
          className={`flex items-center gap-1.5 text-[10px] font-semibold ${
            syncStatus === "error"
              ? "text-rose-400"
              : syncStatus === "saving" || dataLoading
              ? "text-amber-300"
              : "text-emerald-400"
          }`}
        >
          {syncStatus === "saving" || dataLoading ? (
            <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
          ) : syncStatus === "error" ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="truncate">
            {syncStatus === "saving"
              ? "Opslaan in Supabase..."
              : dataLoading
              ? "Data vernieuwen..."
              : syncStatus === "error"
              ? "Sync-melding (zie bovenaan)"
              : "Supabase live · Postgres + RLS"}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#10B981] text-[#070C18] flex items-center justify-center text-xs font-bold shrink-0">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{user.name}</div>
            <div className="text-[10px] text-slate-400 truncate">{user.title}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
          <button
            type="button"
            onClick={handleRefreshClick}
            title="Herlaad clubdata uit Supabase"
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-200 hover:text-white text-[11px] font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Uitloggen
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-tactical-blueprint text-[#090E1C] dark:text-slate-100">
      {/* Mobiele topbar */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#070C18] text-white border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-[#10B981]">
            <Shield className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm tracking-tight">CAP ACADEMY</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold"
        >
          <Menu className="w-4 h-4" />
          Menu
        </button>
      </header>

      {/* Mobiel schuifmenu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full bg-[#070C18] text-slate-300 border-r border-slate-800 flex flex-col">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Vaste Desktop Sidebar */}
      <aside className="w-64 shrink-0 h-screen sticky top-0 bg-[#070C18] text-slate-300 border-r border-slate-800/70 hidden md:flex flex-col">
        {sidebarContent}
      </aside>

      {/* Hoofdwerkruimte */}
      <main className="flex-1 min-w-0 p-4 lg:p-6 space-y-4">
        {dbError && (
          <div className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold">Supabase-melding:</strong> {dbError}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDbError(null)}
              className="text-rose-500 hover:text-rose-700"
              aria-label="Sluit melding"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {sessionCtx.dbRole === "medical" ? (
          <MedicalPanel
            clubName={sessionCtx.clubName}
            roleLabel={user.title}
            players={medicalWorkspace.players}
            cases={medicalWorkspace.cases}
            onSaveCase={handleSaveMedicalCase}
            onDeleteCase={handleDeleteMedicalCase}
            onRefresh={() => refreshMedicalData(sessionCtx.clubId)}
            loading={dataLoading}
          />
        ) : !state ? (
          <div className="glass-card p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
            <span>Clubdata ophalen uit Supabase...</span>
          </div>
        ) : state.teams.length === 0 ? (
          <div className="glass-card p-8 max-w-xl mx-auto text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Nog geen ploegen in {sessionCtx.clubName}
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Voeg eerst ploegen en spelers toe in Supabase (of controleer of je account
              leestoegang heeft via RLS) en klik daarna op vernieuwen.
            </p>
            <button
              type="button"
              onClick={() => void refreshClubData(sessionCtx.clubId)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Opnieuw laden
            </button>
          </div>
        ) : sessionCtx.dbRole === "club_admin" && section === "medical" ? (
          <MedicalPanel
            clubName={sessionCtx.clubName}
            roleLabel={user.title}
            players={medicalWorkspace.players}
            cases={medicalWorkspace.cases}
            onSaveCase={handleSaveMedicalCase}
            onDeleteCase={handleDeleteMedicalCase}
            onRefresh={() => refreshClubData(sessionCtx.clubId, true)}
            loading={dataLoading}
          />
        ) : user.role === "tvjo" &&
          (section === "dashboard" || section === "pop" || section === "medical") ? (
          <TvjoView state={state} section={section} onNavigate={handleSelectSection} />
        ) : (
          <TrainerView
            state={state}
            teamMapping={teamMapping}
            lockedTeamId={
              user.role === "trainer" && sessionCtx.assignedTeamIds.length === 1
                ? sessionCtx.assignedTeamIds[0]
                : undefined
            }
            allowedTeamIds={
              user.role === "trainer" && sessionCtx.assignedTeamIds.length > 1
                ? sessionCtx.assignedTeamIds
                : undefined
            }
            activeTab={section}
            onTabChange={handleSelectSection}
            onAttendanceChange={handleAttendanceChange}
            onCreateTraining={handleCreateTraining}
            onUpdateTraining={handleUpdateTraining}
            onDeleteTraining={handleDeleteTraining}
            onOpenAttachment={handleOpenTrainingAttachment}
            onSavePlayer={handleSavePlayer}
            onDeletePlayer={handleDeletePlayer}
            onLinkPlayerToTeam={handleLinkPlayerToTeam}
            onUnlinkPlayerFromTeam={handleUnlinkPlayerFromTeam}
            onLogMatch={handleLogMatch}
            onUpdateMatch={handleUpdateMatch}
            onDeleteMatch={handleDeleteMatch}
            onAddEvaluation={handleAddEvaluation}
          />
        )}
      </main>
    </div>
  );
}
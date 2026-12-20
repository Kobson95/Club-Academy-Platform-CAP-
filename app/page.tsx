"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ClipboardCheck,
  HeartPulse,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { LoginScreen } from "@/components/LoginScreen";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TrainerView } from "@/components/TrainerView";
import { TrainingUpdatePayload } from "@/components/TrainingBuilder";
import { TvjoView } from "@/components/TvjoView";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import {
  addEvaluation,
  addTrainingSession,
  loadLocalState,
  logMatchResult,
  resetDemoState,
  saveLocalState,
  updateAttendanceRecord,
} from "@/lib/store";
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
  clubName: string;
  dbRole: DbRole;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function parseAgeGroup(value?: string | null): AgeGroup | undefined {
  if (!value) return undefined;
  const upper = value.trim().toUpperCase();
  if (upper.includes("U13")) return "U13";
  if (upper.includes("U15")) return "U15";
  if (upper.includes("U17")) return "U17";
  return undefined;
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
  const [sessionCtx, setSessionCtx] = useState<SessionContext | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [section, setSection] = useState<AppSection>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const loadedUserIdRef = useRef<string | null>(null);

  const loadUserContext = useCallback(async (userId: string, fallbackEmail?: string | null) => {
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
        return;
      }

      if (!membership) {
        await supabase.auth.signOut();
        setSessionCtx(null);
        setAuthError(
          "Je account is geldig, maar nog niet gekoppeld aan een actieve club in CAP."
        );
        loadedUserIdRef.current = null;
        return;
      }

      const dbRole = membership.role as DbRole;

      const { data: clubRow } = await supabase
        .from("clubs")
        .select("name")
        .eq("id", membership.club_id)
        .maybeSingle();

      const clubName = clubRow?.name ?? "CAP Club";
      const displayName =
        profile?.full_name ||
        (fallbackEmail ? fallbackEmail.split("@")[0] : "Gebruiker");

      if (dbRole === "medical") {
        loadedUserIdRef.current = userId;
        setSessionCtx({
          user: {
            id: userId,
            name: displayName,
            email: profile?.email ?? fallbackEmail ?? undefined,
            role: "trainer",
            title: membership.title || defaultTitleForRole(dbRole),
          },
          clubName,
          dbRole,
        });
        setBlockedMessage(
          "Je bent aangemeld met een medisch account. Het afgeschermde kinescherm (medical_cases) wordt in Stap 4 aan deze interface gekoppeld."
        );
        return;
      }

      let assignedTeamId: AgeGroup | undefined;
      if (dbRole === "trainer") {
        const { data: staffRows } = await supabase
          .from("team_staff")
          .select("team_id")
          .eq("user_id", userId);

        const teamIds = (staffRows ?? []).map((row) => String(row.team_id));
        if (teamIds.length > 0) {
          const { data: teamRows } = await supabase
            .from("teams")
            .select("age_group, name")
            .in("id", teamIds);

          for (const row of teamRows ?? []) {
            const parsed = parseAgeGroup(row.age_group) ?? parseAgeGroup(row.name);
            if (parsed) {
              assignedTeamId = parsed;
              break;
            }
          }
        }

        if (!assignedTeamId) {
          loadedUserIdRef.current = userId;
          setSessionCtx({
            user: {
              id: userId,
              name: displayName,
              email: profile?.email ?? fallbackEmail ?? undefined,
              role: "trainer",
              title: membership.title || defaultTitleForRole(dbRole),
            },
            clubName,
            dbRole,
          });
          setBlockedMessage(
            "Je account is gekoppeld aan de club, maar nog niet aan een ploeg (U13 / U15 / U17) toegewezen. Vraag je clubbeheerder om je aan je ploeg te koppelen."
          );
          return;
        }
      }

      const appRole: UserAccount["role"] = dbRole === "trainer" ? "trainer" : "tvjo";
      loadedUserIdRef.current = userId;
      setSessionCtx({
        user: {
          id: userId,
          name: displayName,
          email: profile?.email ?? fallbackEmail ?? undefined,
          role: appRole,
          title: membership.title || defaultTitleForRole(dbRole),
          teamId: assignedTeamId,
        },
        clubName,
        dbRole,
      });
      setSection(appRole === "tvjo" ? "dashboard" : "attendance");
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    setState(loadLocalState());
    if (typeof window !== "undefined") {
      // Verwijder eventueel oude demo-sessie uit localStorage
      window.localStorage.removeItem("cap_academy_user_v2");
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
        setSessionCtx(null);
        setBlockedMessage(null);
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

  const scopedPlayers = useMemo(() => {
    if (!state || !user) return [];
    return user.role === "trainer" && user.teamId
      ? state.players.filter((p) => p.teamId === user.teamId)
      : state.players;
  }, [state, user]);

  const scopedTrainings = useMemo(() => {
    if (!state || !user) return [];
    return user.role === "trainer" && user.teamId
      ? state.trainings.filter((t) => t.teamId === user.teamId)
      : state.trainings;
  }, [state, user]);

  const scopedInjuryCount = useMemo(() => {
    return scopedPlayers.filter((p) => Boolean(p.injuryNote)).length;
  }, [scopedPlayers]);

  // In Stap 3C blijven demo-wijzigingen bewust lokaal tot Stap 4 de echte Postgres-tabellen koppelt.
  const commit = (next: AcademyState) => {
    setState(next);
    saveLocalState(next);
  };

  const handleUpdateTraining = (updated: TrainingUpdatePayload) => {
    if (!state) return;
    const next: AcademyState = {
      ...state,
      trainings: state.trainings.map((t) =>
        t.id === updated.id
          ? {
              ...t,
              title: updated.title,
              date: updated.date,
              durationMin: updated.durationMin,
              themeIds: updated.themeIds,
              blocks: updated.blocks,
            }
          : t
      ),
      teams: state.teams.map((tm) =>
        tm.id === updated.teamId ? { ...tm, lastUpdatedIso: new Date().toISOString() } : tm
      ),
    };
    commit(next);
  };

  const handleDeleteTraining = (trainingId: string) => {
    if (!state) return;
    commit({
      ...state,
      trainings: state.trainings.filter((t) => t.id !== trainingId),
    });
  };

  const handleSelectSection = (nextSection: AppSection) => {
    setSection(nextSection);
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    loadedUserIdRef.current = null;
    setSessionCtx(null);
    setBlockedMessage(null);
    setAuthError(null);
    setMobileMenuOpen(false);
  };

  if (authChecking || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
        <span>Sessie controleren...</span>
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
  }> = [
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
      badge: scopedInjuryCount,
      badgeTone: scopedInjuryCount > 0 ? "danger" : "neutral",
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
            {user.role === "tvjo" ? "Overzicht" : "Huidig Team"}
          </div>
          <div className="text-xs font-bold text-white mt-0.5">
            {user.role === "tvjo"
              ? "Clubbrede Opleiding"
              : `${user.teamId} · ${scopedPlayers.length} Spelers`}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 truncate">
            {user.name} · {user.role === "tvjo" ? "TVJO" : "Trainer"}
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

      {/* Status, profiel & uitloggen altijd zichtbaar onderaan */}
      <div className="shrink-0 p-3.5 border-t border-slate-800/70 space-y-2.5 bg-[#070C18]">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Supabase Auth actief &middot; data lokaal (Stap 4)</span>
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
            onClick={() => setState(resetDemoState())}
            title="Reset lokale demo-data"
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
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

  const showTvjoView =
    user.role === "tvjo" && (section === "dashboard" || section === "pop" || section === "medical");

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
      <main className="flex-1 min-w-0 p-4 lg:p-6">
        {showTvjoView ? (
          <TvjoView state={state} section={section} onNavigate={handleSelectSection} />
        ) : (
          <TrainerView
            state={state}
            lockedTeamId={user.role === "trainer" ? user.teamId : undefined}
            activeTab={section}
            onTabChange={handleSelectSection}
            onAttendanceChange={(
              trainingId: string,
              playerId: string,
              status: AttendanceStatus,
              rpe: number
            ) => commit(updateAttendanceRecord(state, trainingId, playerId, status, rpe))}
            onCreateTraining={(input: {
              teamId: AgeGroup;
              title: string;
              date: string;
              durationMin: number;
              themeIds: string[];
              blocks: TrainingBlock[];
              attachment?: TrainingAttachment;
            }) => commit(addTrainingSession(state, input))}
            onUpdateTraining={handleUpdateTraining}
            onDeleteTraining={handleDeleteTraining}
            onLogMatch={(
              teamId: AgeGroup,
              opponent: string,
              scoreFor: number,
              scoreAgainst: number,
              durationMinutes: number,
              starterIds: string[],
              goalScorerId?: string,
              assistProviderId?: string
            ) =>
              commit(
                logMatchResult(
                  state,
                  teamId,
                  opponent,
                  scoreFor,
                  scoreAgainst,
                  durationMinutes,
                  starterIds,
                  goalScorerId,
                  assistProviderId
                )
              )
            }
            onAddEvaluation={(
              playerId: string,
              evalInput: Omit<PlayerEvaluation, "id" | "date">
            ) => commit(addEvaluation(state, playerId, evalInput))}
          />
        )}
      </main>
    </div>
  );
}

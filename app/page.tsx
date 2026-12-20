"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  Cloud,
  CloudOff,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { LoginScreen } from "@/components/LoginScreen";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  MatchUpdatePayload,
  PlayerSavePayload,
  TrainerView,
} from "@/components/TrainerView";
import { TrainingUpdatePayload } from "@/components/TrainingBuilder";
import { TvjoView } from "@/components/TvjoView";
import {
  addEvaluation,
  addTrainingSession,
  loadLocalState,
  loadRemoteState,
  loadStoredUser,
  logMatchResult,
  resetDemoState,
  saveStoredUser,
  syncStateToApi,
  SyncStatus,
  updateAttendanceRecord,
} from "@/lib/store";
import {
  AcademyState,
  AgeGroup,
  AttendanceStatus,
  Player,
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

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function HomePage() {
  const [state, setState] = useState<AcademyState | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [section, setSection] = useState<AppSection>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [dark, setDark] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");

  const syncStatusRef = useRef<SyncStatus>("local");
  const saveCounterRef = useRef(0);

  useEffect(() => {
    syncStatusRef.current = syncStatus;
  }, [syncStatus]);

  useEffect(() => {
    const loadedState = loadLocalState();
    const loadedUser = loadStoredUser();
    setState(loadedState);
    setUser(loadedUser);
    if (loadedUser) {
      setSection(loadedUser.role === "tvjo" ? "dashboard" : "attendance");
    }
    setReady(true);

    const startSeq = saveCounterRef.current;
    setSyncStatus("syncing");
    void loadRemoteState().then((remote) => {
      if (saveCounterRef.current !== startSeq) return;
      if (remote.state) {
        setState(remote.state);
      }
      setSyncStatus(remote.status);
    });
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (syncStatusRef.current === "syncing") return;
      const startSeq = saveCounterRef.current;
      void loadRemoteState().then((remote) => {
        if (saveCounterRef.current !== startSeq) return;
        if (remote.state) {
          setState(remote.state);
        }
        setSyncStatus(remote.status);
      });
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [dark]);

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

  const commit = (next: AcademyState) => {
    saveCounterRef.current += 1;
    const mySeq = saveCounterRef.current;
    setState(next);
    setSyncStatus("syncing");
    void syncStateToApi(next).then((status) => {
      if (saveCounterRef.current === mySeq) {
        setSyncStatus(status);
      }
    });
  };

  const handleManualRefresh = () => {
    const startSeq = saveCounterRef.current;
    setSyncStatus("syncing");
    void loadRemoteState().then((remote) => {
      if (saveCounterRef.current !== startSeq) return;
      if (remote.state) {
        setState(remote.state);
      }
      setSyncStatus(remote.status);
    });
  };

  const handleResetDemo = () => {
    if (syncStatus === "synced") {
      const ok = window.confirm(
        "Alle gedeelde clubdata in Supabase terugzetten naar de demo-inhoud?"
      );
      if (!ok) return;
    }
    commit(resetDemoState());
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
        tm.id === updated.teamId
          ? { ...tm, lastUpdatedIso: new Date().toISOString() }
          : tm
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

  const handleSavePlayer = (payload: PlayerSavePayload) => {
    if (!state) return;
    const cleanNote = payload.injuryNote?.trim() || undefined;
    const nowIso = new Date().toISOString();

    if (payload.id) {
      const existing = state.players.find((p) => p.id === payload.id);
      const hadInjury = Boolean(existing?.injuryNote);
      const hasInjury = Boolean(cleanNote);
      const latestTeamTrainingId = state.trainings.find(
        (t) => t.teamId === payload.teamId
      )?.id;

      const nextTrainings =
        latestTeamTrainingId && hadInjury !== hasInjury
          ? state.trainings.map((t) => {
              if (t.id !== latestTeamTrainingId) return t;
              const recExists = t.records.some(
                (r) => r.playerId === payload.id
              );
              const nextRecords = recExists
                ? t.records.map((r) => {
                    if (r.playerId !== payload.id) return r;
                    if (hasInjury)
                      return { ...r, status: "injury" as AttendanceStatus };
                    if (r.status === "injury")
                      return { ...r, status: "present" as AttendanceStatus };
                    return r;
                  })
                : [
                    ...t.records,
                    {
                      playerId: payload.id!,
                      status: (hasInjury
                        ? "injury"
                        : "present") as AttendanceStatus,
                      rpe: 6,
                    },
                  ];
              return { ...t, records: nextRecords };
            })
          : state.trainings;

      commit({
        ...state,
        players: state.players.map((p) =>
          p.id === payload.id
            ? {
                ...p,
                name: payload.name.trim(),
                jerseyNumber: payload.jerseyNumber,
                position: payload.position,
                minutesPlayedSeason: payload.minutesPlayedSeason,
                injuryNote: cleanNote,
                promotionReady: payload.promotionReady,
              }
            : p
        ),
        trainings: nextTrainings,
        teams: state.teams.map((tm) =>
          tm.id === payload.teamId ? { ...tm, lastUpdatedIso: nowIso } : tm
        ),
      });
      return;
    }

    const newId = `p-${payload.teamId.toLowerCase()}-${Date.now()}`;
    const newPlayer: Player = {
      id: newId,
      teamId: payload.teamId,
      name: payload.name.trim(),
      jerseyNumber: payload.jerseyNumber,
      position: payload.position,
      minutesPlayedSeason: payload.minutesPlayedSeason,
      injuryNote: cleanNote,
      promotionReady: payload.promotionReady,
      evaluations: [],
    };

    commit({
      ...state,
      players: [...state.players, newPlayer],
      trainings: state.trainings.map((t) =>
        t.teamId === payload.teamId
          ? {
              ...t,
              records: [
                ...t.records,
                {
                  playerId: newId,
                  status: (cleanNote
                    ? "injury"
                    : "present") as AttendanceStatus,
                  rpe: 6,
                },
              ],
            }
          : t
      ),
      teams: state.teams.map((tm) =>
        tm.id === payload.teamId ? { ...tm, lastUpdatedIso: nowIso } : tm
      ),
    });
  };

  const handleDeletePlayer = (playerId: string) => {
    if (!state) return;
    commit({
      ...state,
      players: state.players.filter((p) => p.id !== playerId),
      trainings: state.trainings.map((t) => ({
        ...t,
        records: t.records.filter((r) => r.playerId !== playerId),
      })),
      matches: state.matches.map((m) => ({
        ...m,
        stats: (m.stats ?? []).filter((s) => s.playerId !== playerId),
      })),
    });
  };

  const handleUpdateMatch = (updated: MatchUpdatePayload) => {
    if (!state) return;
    commit({
      ...state,
      matches: state.matches.map((m) =>
        m.id === updated.id
          ? {
              ...m,
              date: updated.date,
              opponent: updated.opponent,
              isHome: updated.isHome,
              scoreFor: updated.scoreFor,
              scoreAgainst: updated.scoreAgainst,
            }
          : m
      ),
    });
  };

  const handleDeleteMatch = (matchId: string) => {
    if (!state) return;
    const matchToRemove = state.matches.find((m) => m.id === matchId);
    if (!matchToRemove) return;

    const minutesToSubtract = new Map<string, number>();
    for (const stat of matchToRemove.stats ?? []) {
      minutesToSubtract.set(
        stat.playerId,
        (minutesToSubtract.get(stat.playerId) ?? 0) + (stat.minutes || 0)
      );
    }

    commit({
      ...state,
      matches: state.matches.filter((m) => m.id !== matchId),
      teams: state.teams.map((tm) =>
        tm.id === matchToRemove.teamId
          ? {
              ...tm,
              seasonMatchesPlayed: Math.max(0, tm.seasonMatchesPlayed - 1),
              lastUpdatedIso: new Date().toISOString(),
            }
          : tm
      ),
      players: state.players.map((p) => {
        const sub = minutesToSubtract.get(p.id) ?? 0;
        if (sub === 0) return p;
        return {
          ...p,
          minutesPlayedSeason: Math.max(0, p.minutesPlayedSeason - sub),
        };
      }),
    });
  };

  const handleSelectSection = (nextSection: AppSection) => {
    setSection(nextSection);
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    setUser(null);
    saveStoredUser(null);
    setMobileMenuOpen(false);
  };

  if (!ready || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        CAP Academy laden...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLogin={(loggedIn) => {
          setUser(loggedIn);
          saveStoredUser(loggedIn);
          setSection(loggedIn.role === "tvjo" ? "dashboard" : "attendance");
        }}
      />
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
      <div className="flex-1 overflow-y-auto p-3 space-y-3.5">
        {/* Logo */}
        <div className="flex items-center justify-between px-1 py-0.5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-[#10B981]">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-white tracking-tight text-sm leading-none">
                CAP ACADEMY
              </div>
              <div className="text-[9px] text-emerald-400 font-semibold tracking-wider uppercase mt-0.5">
                Jeugdopleiding &amp; Performance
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

        {/* Team / Club context (klikbaar naar Selectie) */}
        <button
          type="button"
          onClick={() => handleSelectSection("squad")}
          className="w-full text-left p-2 rounded-lg bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800/70 hover:border-emerald-500/40 transition"
        >
          <div className="text-[9px] text-slate-500 font-semibold uppercase tracking-wide leading-tight">
            {user.role === "tvjo" ? "Overzicht" : "Huidig Team"}
          </div>
          <div className="text-xs font-bold text-white mt-0.5 leading-tight">
            {user.role === "tvjo"
              ? `Clubbrede Opleiding · ${scopedPlayers.length} Spelers`
              : `${user.teamId} · ${scopedPlayers.length} Spelers`}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 truncate leading-tight">
            {user.name} · {user.role === "tvjo" ? "TVJO" : "Trainer"}
          </div>
        </button>

        {/* Navigatie */}
        <nav className="space-y-0.5">
          <div className="px-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">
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
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition text-left ${
                  active
                    ? "font-bold bg-[#10B981]/15 text-white border-l-2 border-l-[#10B981]"
                    : "font-semibold text-slate-400 hover:bg-slate-800/50 hover:text-white border-l-2 border-l-transparent"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[#10B981]" : ""
                    }`}
                  />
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

      {/* Sync-status, Profiel & Uitloggen altijd zichtbaar onderaan */}
      <div className="shrink-0 p-3 border-t border-slate-800/70 space-y-2 bg-[#070C18]">
        <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-900/60 border border-slate-800/70">
          <div className="flex items-center gap-1.5 min-w-0 text-[10px] font-semibold">
            {syncStatus === "synced" ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-emerald-300 truncate">Supabase live</span>
              </>
            ) : syncStatus === "syncing" ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
                <span className="text-sky-300 truncate">Synchroniseren...</span>
              </>
            ) : syncStatus === "error" ? (
              <>
                <CloudOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="text-rose-300 truncate">Sync fout (lokaal)</span>
              </>
            ) : (
              <>
                <CloudOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-400 truncate">Lokaal opgeslagen</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            title="Ophalen uit Supabase"
            className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <RefreshCw
              className={`w-3 h-3 ${syncStatus === "syncing" ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#10B981] text-[#070C18] flex items-center justify-center text-[11px] font-bold shrink-0">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate leading-tight">
              {user.name}
            </div>
            <div className="text-[10px] text-slate-400 truncate leading-tight">
              {user.title}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
          <button
            type="button"
            onClick={handleResetDemo}
            title="Reset demo-data"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-200 hover:text-white text-[11px] font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Uitloggen
          </button>
        </div>
      </div>
    </>
  );

  const showTvjoView =
    user.role === "tvjo" &&
    (section === "dashboard" || section === "pop" || section === "medical");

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
          <TvjoView
            state={state}
            section={section}
            onNavigate={handleSelectSection}
          />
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
            ) =>
              commit(
                updateAttendanceRecord(state, trainingId, playerId, status, rpe)
              )
            }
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
            onSavePlayer={handleSavePlayer}
            onDeletePlayer={handleDeletePlayer}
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
            onUpdateMatch={handleUpdateMatch}
            onDeleteMatch={handleDeleteMatch}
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

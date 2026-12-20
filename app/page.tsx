"use client";

import { useEffect, useState } from "react";
import { BookOpen, Calendar, ClipboardCheck, HeartPulse, LogOut, RotateCcw, Shield, Trophy, Users } from "lucide-react";
import { LoginScreen } from "@/components/LoginScreen";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TrainerView } from "@/components/TrainerView";
import { TvjoView } from "@/components/TvjoView";
import {
  addEvaluation,
  addTrainingSession,
  loadLocalState,
  loadStoredUser,
  logMatchResult,
  resetDemoState,
  saveStoredUser,
  syncStateToApi,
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

export default function HomePage() {
  const [state, setState] = useState<AcademyState | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [ready, setReady] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setState(loadLocalState());
    setUser(loadStoredUser());
    setReady(true);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [dark]);

  const commit = (next: AcademyState) => {
    setState(next);
    void syncStateToApi(next);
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
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-tactical-blueprint text-[#090E1C] dark:text-slate-100">
      {/* Vaste Donkere Linker Sidebar */}
      <aside className="w-64 shrink-0 bg-[#070C18] text-slate-300 border-r border-slate-800/70 p-4 flex flex-col justify-between hidden md:flex">
        <div className="space-y-6">
          {/* Logo */}
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-[#10B981]">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white tracking-tight text-sm">CAP ACADEMY</div>
              <div className="text-[9px] text-emerald-400 font-semibold tracking-wider uppercase">
                Jeugdopleiding &amp; Performance
              </div>
            </div>
          </div>

          {/* Team / Club Selector */}
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/60">
            <div className="text-[10px] text-slate-500 font-semibold uppercase">Huidig Team</div>
            <div className="text-xs font-bold text-white mt-0.5">
              {user.role === "tvjo" ? "Clubbreed Opleiding" : `${user.teamId} Interprovinciaal`}
            </div>
            <div className="text-[10px] text-slate-400">
              {user.role === "tvjo" ? "Jan De Ridder (TVJO)" : "Kevin De Smet · 14 Spelers"}
            </div>
          </div>

          {/* Navigatie */}
          <nav className="space-y-1">
            <div className="px-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Navigatie
            </div>

            <button
              type="button"
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-900/30 hover:bg-slate-800/40 text-slate-400 transition"
            >
              <Users className="w-4 h-4" /> Dashboard
            </button>

            <button
              type="button"
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold bg-[#10B981]/15 text-white border-l-2 border-l-[#10B981]"
            >
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-[#10B981]" />
                Aanwezigheid &amp; Belasting
              </div>
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            </button>

            <button
              type="button"
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-800/40 hover:text-white transition"
            >
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4" />
                Trainingsplanner &amp; VV
              </div>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-bold">3</span>
            </button>

            <button
              type="button"
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-800/40 hover:text-white transition"
            >
              <Trophy className="w-4 h-4" /> Wedstrijden &amp; Minuten
            </button>

            <button
              type="button"
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-800/40 hover:text-white transition"
            >
              <div className="flex items-center gap-2.5">
                <ClipboardCheck className="w-4 h-4" />
                POP Evaluaties &amp; Talenten
              </div>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-bold">14</span>
            </button>

            <button
              type="button"
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-800/40 hover:text-white transition"
            >
              <div className="flex items-center gap-2.5">
                <HeartPulse className="w-4 h-4" />
                Medisch &amp; Kinesitherapie
              </div>
              <span className="px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-400 text-[9px] font-bold">1</span>
            </button>
          </nav>
        </div>

        {/* Gebruikersprofiel onderaan */}
        <div className="pt-4 border-t border-slate-800/60 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#10B981] text-[#070C18] flex items-center justify-center text-xs font-bold">
              KD
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{user.name}</div>
              <div className="text-[10px] text-slate-400 truncate">{user.title}</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1">
            <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
            <button
              type="button"
              onClick={() => setState(resetDemoState())}
              title="Reset data"
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setUser(null);
                saveStoredUser(null);
              }}
              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-400 hover:text-white transition"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="text-[9px] text-slate-500 text-center">
            Vercel · Live Cloud Sync ✓
          </div>
        </div>
      </aside>

      {/* Main Content Paneel */}
      <main className="flex-1 min-w-0 p-4 lg:p-6 overflow-y-auto">
        {user.role === "trainer" ? (
          <TrainerView
            state={state}
            lockedTeamId={user.teamId}
            onAttendanceChange={(trainingId: string, playerId: string, status: AttendanceStatus, rpe: number) =>
              commit(updateAttendanceRecord(state, trainingId, playerId, status, rpe))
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
            onAddEvaluation={(playerId: string, evalInput: Omit<PlayerEvaluation, "id" | "date">) =>
              commit(addEvaluation(state, playerId, evalInput))
            }
          />
        ) : (
          <TvjoView state={state} />
        )}
      </main>
    </div>
  );
}

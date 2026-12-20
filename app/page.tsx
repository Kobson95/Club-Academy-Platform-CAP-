"use client";

import { useEffect, useState } from "react";
import { LogOut, RotateCcw, Shield } from "lucide-react";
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
        Club Academy Platform laden...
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
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 bg-[#0F172A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#10B981] flex items-center justify-center text-[#0F172A] font-bold">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold tracking-tight leading-none">CAP Academy</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {user.name} · {user.title}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
            <button
              type="button"
              onClick={() => setState(resetDemoState())}
              title="Reset demo-data"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                setUser(null);
                saveStoredUser(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-600/90 hover:bg-rose-600 text-white transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Uitloggen
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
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

"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Shield } from "lucide-react";
import { RoleSwitcher } from "@/components/RoleSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TrainerView } from "@/components/TrainerView";
import { TvjoView } from "@/components/TvjoView";
import {
  addEvaluation,
  loadLocalState,
  logMatchResult,
  resetDemoState,
  syncStateToApi,
  updateAttendanceRecord,
} from "@/lib/store";
import { AcademyState, AgeGroup, AttendanceStatus, PlayerEvaluation, Role } from "@/lib/types";

export default function HomePage() {
  const [state, setState] = useState<AcademyState | null>(null);
  const [role, setRole] = useState<Role>("trainer");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setState(loadLocalState());
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [dark]);

  const commit = (next: AcademyState) => {
    setState(next);
    void syncStateToApi(next);
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Club Academy Platform laden...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0F172A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#10B981] flex items-center justify-center text-[#0F172A] font-bold">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold tracking-tight leading-none">CAP Academy</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Jeugdopleiding &amp; Monitoring</div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <RoleSwitcher role={role} onChange={setRole} />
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
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {role === "trainer" ? (
          <TrainerView
            state={state}
            onAttendanceChange={(trainingId: string, playerId: string, status: AttendanceStatus, rpe: number) =>
              commit(updateAttendanceRecord(state, trainingId, playerId, status, rpe))
            }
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

"use client";

import { useMemo, useState } from "react";
import { Activity, BookOpen, ChevronRight, ClipboardCheck, Download, Plus, Settings, Trophy, Users } from "lucide-react";
import { TrainingBuilder } from "./TrainingBuilder";
import { getPlayerGrowthScore, getPlayerMinutesPercentage } from "@/lib/store";
import {
  AcademyState,
  AgeGroup,
  AttendanceStatus,
  PlayerEvaluation,
  TrainingAttachment,
  TrainingBlock,
} from "@/lib/types";

interface Props {
  state: AcademyState;
  lockedTeamId?: AgeGroup;
  onAttendanceChange: (trainingId: string, playerId: string, status: AttendanceStatus, rpe: number) => void;
  onCreateTraining: (input: {
    teamId: AgeGroup;
    title: string;
    date: string;
    durationMin: number;
    themeIds: string[];
    blocks: TrainingBlock[];
    attachment?: TrainingAttachment;
  }) => void;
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
  onAddEvaluation: (playerId: string, evalInput: Omit<PlayerEvaluation, "id" | "date">) => void;
}

type Tab = "attendance" | "trainings" | "match" | "pop";

const POSITION_COLORS = {
  GK: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  DEF: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700",
  MID: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900",
  FWD: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
};

export function TrainerView({
  state,
  lockedTeamId,
  onAttendanceChange,
  onCreateTraining,
  onLogMatch,
  onAddEvaluation,
}: Props) {
  const [teamId, setTeamId] = useState<AgeGroup>(lockedTeamId ?? "U15");
  const [tab, setTab] = useState<Tab>("attendance");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "present" | "injury" | "school_sick">("all");

  const team = state.teams.find((t) => t.id === teamId)!;
  const players = useMemo(() => state.players.filter((p) => p.teamId === teamId), [state.players, teamId]);
  const teamTrainings = useMemo(
    () => state.trainings.filter((t) => t.teamId === teamId),
    [state.trainings, teamId]
  );
  const activeTraining = teamTrainings[0];

  const presentCount = activeTraining
    ? activeTraining.records.filter((r) => r.status === "present").length
    : 0;

  const filteredPlayers = useMemo(() => {
    return players.filter((p) => {
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchSearch) return false;

      const rec = activeTraining?.records.find((r) => r.playerId === p.id);
      if (filterStatus === "present") return rec?.status === "present";
      if (filterStatus === "injury") return rec?.status === "injury";
      if (filterStatus === "school_sick") return rec?.status === "school" || rec?.status === "sick";
      return true;
    });
  }, [players, searchQuery, filterStatus, activeTraining]);

  // Match state
  const [opponent, setOpponent] = useState("");
  const [scoreFor, setScoreFor] = useState(2);
  const [scoreAgainst, setScoreAgainst] = useState(1);
  const [starterIds, setStarterIds] = useState<string[]>(() => players.slice(0, 11).map((p) => p.id));
  const [goalScorerId, setGoalScorerId] = useState("");
  const [assistProviderId, setAssistProviderId] = useState("");
  const [matchSavedMsg, setMatchSavedMsg] = useState(false);

  // POP state
  const [selectedPlayerId, setSelectedPlayerId] = useState(() => players[0]?.id ?? "");
  const activePlayer = players.find((p) => p.id === selectedPlayerId) ?? players[0];
  const latestEval = activePlayer?.evaluations[activePlayer.evaluations.length - 1];
  const [tech, setTech] = useState(latestEval?.technical ?? 3);
  const [tac, setTac] = useState(latestEval?.tactical ?? 3);
  const [phy, setPhy] = useState(latestEval?.physical ?? 3);
  const [men, setMen] = useState(latestEval?.mental ?? 3);
  const [focusPoint, setFocusPoint] = useState(latestEval?.focusPoint ?? "");
  const [evalSavedMsg, setEvalSavedMsg] = useState(false);

  const handleRpeColor = (val: number, active: boolean) => {
    if (!active) return "bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-100";
    if (val <= 4) return "bg-emerald-500 text-white font-bold ring-2 ring-emerald-300";
    if (val <= 6) return "bg-[#10B981] text-[#0F172A] font-bold ring-2 ring-emerald-400";
    if (val <= 7) return "bg-amber-500 text-slate-950 font-bold ring-2 ring-amber-300";
    if (val <= 8) return "bg-orange-500 text-white font-bold ring-2 ring-orange-300";
    return "bg-rose-600 text-white font-bold ring-2 ring-rose-400";
  };

  const handleSaveEvaluation = () => {
    if (!activePlayer) return;
    onAddEvaluation(activePlayer.id, {
      technical: tech,
      tactical: tac,
      physical: phy,
      mental: men,
      focusPoint: focusPoint.trim() || "Positiespel onder druk",
    });
    setEvalSavedMsg(true);
    setTimeout(() => setEvalSavedMsg(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#10B981] uppercase tracking-wider">
            <span>Teams</span>
            <ChevronRight className="w-3 h-3 text-slate-400" />
            <span>{team.id} IP</span>
            <ChevronRight className="w-3 h-3 text-slate-400" />
            <span>Aanwezigheid &amp; Belasting</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Training #38: {activeTraining?.title || "Opbouw & Omschakeling"}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Vrijdag 18 dec 2026 · 18:30 - 20:00 · Veld 3 (Kunstgras) · 7°C ·{" "}
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">[B+1] Opbouw &amp; [O-1] Gegenpressing</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("trainings")}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50"
          >
            Sessie wijzigen
          </button>
          <button
            type="button"
            onClick={() => activeTraining && onCreateTraining({ ...activeTraining, title: "Export" })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Download Fiche (PDF)
          </button>
          <span className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold">
            Aanwezigheid: {presentCount} / {players.length} ({Math.round((presentCount / players.length) * 100)}%)
          </span>
          <button
            type="button"
            className="px-3.5 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold"
          >
            ✓ Opslaan &amp; Afronden
          </button>
        </div>
      </div>

      {/* Tijdlijn Trainingsblokken */}
      <div className="glass-card p-3.5 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500 overflow-x-auto">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#10B981]" />
          <strong>18:30</strong> Opwarming (15m)
        </div>
        <span className="text-slate-300">→</span>
        <div className="flex items-center gap-2 shrink-0">
          <strong>18:45</strong> Kern 1: Rondo 5v2 (25m)
        </div>
        <span className="text-slate-300">→</span>
        <div className="flex items-center gap-2 shrink-0">
          <strong>19:10</strong> Kern 2: Positiespel 6v6+2 (25m)
        </div>
        <span className="text-slate-300">→</span>
        <div className="flex items-center gap-2 shrink-0">
          <strong>19:35</strong> Partij 8v8 (25m)
        </div>
      </div>

      {/* KPI Kaarten */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4 border-t-2 border-t-emerald-500">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Opkomst →</div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">{Math.round((presentCount / players.length) * 100)}%</div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">Doel: &gt;90% · {presentCount} aanwezig</div>
        </div>

        <div className="glass-card p-4 border-t-2 border-t-sky-500">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Gemiddelde RPE →</div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">6.4 / 10</div>
          <div className="text-[11px] text-sky-600 dark:text-sky-400 mt-1">Normale aerobe belasting</div>
        </div>

        <div className="glass-card p-4 border-t-2 border-t-rose-500">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Blessures &amp; RTP →</div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">1 speler</div>
          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">Quinten Smets (Hamstring - RTP)</div>
        </div>

        <div className="glass-card p-4 border-t-2 border-t-amber-500">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">VV / RBFA Leerlijn →</div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">60%</div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">3/5 Thema&apos;s: [B+] Opbouw &amp; [O-] Omschakeling</div>
        </div>
      </div>

      {/* Hoofdsectie */}
      <div className="glass-card overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <span className="font-bold text-sm text-slate-800 dark:text-white">Sperslijst · Belasting &amp; RPE</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {[
                { id: "all", label: `Alle spelers (${players.length})` },
                { id: "present", label: `Aanwezig (${presentCount})` },
                { id: "injury", label: `Blessure (${players.filter((p) => p.injuryNote).length})` },
                { id: "school_sick", label: "Ziek / School" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterStatus(opt.id as any)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                    filterStatus === opt.id
                      ? "bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Zoek speler..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs focus:ring-2 focus:ring-[#10B981]"
            />
          </div>
        </div>

        {/* Tabel */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/30">
                <th className="py-3 px-4">Speler</th>
                <th className="py-3 px-3">Positie</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4">RPE Belasting (1-10)</th>
                <th className="py-3 px-4">Seizoensminuten (min. 50%)</th>
                <th className="py-3 px-4">Werkpunt / Focus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredPlayers.map((p) => {
                const rec = activeTraining?.records.find((r) => r.playerId === p.id) ?? {
                  playerId: p.id,
                  status: "present" as AttendanceStatus,
                  rpe: 6,
                };
                const pct = getPlayerMinutesPercentage(state, p.id);
                const isLow = pct < 50;

                return (
                  <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/20 transition-colors">
                    {/* Naam */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#10B981]/10 text-[#10B981] flex items-center justify-center text-xs font-bold">
                          {p.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white text-[13px]">{p.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">#{p.jerseyNumber} · U15 IP</div>
                        </div>
                      </div>
                    </td>

                    {/* Positie */}
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${POSITION_COLORS[p.position]}`}>
                        #{p.jerseyNumber} {p.position}
                      </span>
                    </td>

                    {/* Status [A] [B] [Z] [S] */}
                    <td className="py-3 px-3">
                      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800/80 p-0.5 border border-slate-200/50 dark:border-slate-700/60">
                        {(["present", "injury", "sick", "school"] as AttendanceStatus[]).map((st) => {
                          const active = rec.status === st;
                          const label = st === "present" ? "A" : st === "injury" ? "B" : st === "sick" ? "Z" : "S";
                          let activeClass = "bg-[#10B981] text-[#0F172A]";
                          if (st === "injury") activeClass = "bg-rose-600 text-white";
                          if (st === "sick") activeClass = "bg-amber-500 text-slate-950";
                          if (st === "school") activeClass = "bg-sky-600 text-white";

                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onAttendanceChange(activeTraining.id, p.id, st, rec.rpe)}
                              className={`w-6 h-6 rounded-md text-[10px] font-bold transition ${
                                active ? activeClass : "text-slate-400 hover:text-slate-600"
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </td>

                    {/* RPE 1-10 klikbare matrix */}
                    <td className="py-3 px-4">
                      {rec.status === "injury" ? (
                        <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                          Hamstring (Kine · Return-to-play)
                        </span>
                      ) : rec.status === "school" ? (
                        <span className="text-xs text-sky-600 dark:text-sky-400 font-medium">
                          Schoolexamen (inhaal)
                        </span>
                      ) : (
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => onAttendanceChange(activeTraining.id, p.id, rec.status, num)}
                              className={`w-5 h-5 rounded text-[10px] transition ${handleRpeColor(num, rec.rpe === num)}`}
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>

                    {/* Speelminuten % */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 max-w-[160px]">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isLow ? "bg-amber-500" : "bg-[#10B981]"}`}
                            style={{ width: `${pct}%` }}
                          />
                          <div className="absolute left-[50%] top-0 w-0.5 h-full bg-slate-300 dark:bg-slate-600" />
                        </div>
                        <span className={`text-[11px] font-semibold tabular-nums shrink-0 ${isLow ? "text-amber-600" : "text-slate-500"}`}>
                          {pct}%
                        </span>
                      </div>
                    </td>

                    {/* Focus */}
                    <td className="py-3 px-4">
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        {p.evaluations[p.evaluations.length - 1]?.focusPoint || "Direct inspelen voorwaarts"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Real-time gesynchroniseerd met CAP Cloud (Vercel &amp; Supabase)</span>
          </div>
          <button
            type="button"
            className="px-4 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-bold"
          >
            Volgende: Training afronden &amp; rapporteren
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Activity, ClipboardCheck, Trophy } from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { getPlayerMinutesPercentage } from "@/lib/store";
import { AcademyState, AgeGroup, AttendanceStatus, PlayerEvaluation } from "@/lib/types";

interface Props {
  state: AcademyState;
  onAttendanceChange: (trainingId: string, playerId: string, status: AttendanceStatus, rpe: number) => void;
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

type Tab = "attendance" | "match" | "pop";

const STATUS_LABELS: Array<{ value: AttendanceStatus; label: string; active: string }> = [
  { value: "present", label: "Aanwezig", active: "bg-[#10B981] text-[#0F172A]" },
  { value: "injury", label: "Blessure", active: "bg-rose-600 text-white" },
  { value: "sick", label: "Ziek", active: "bg-amber-500 text-slate-950" },
  { value: "school", label: "School", active: "bg-sky-600 text-white" },
];

export function TrainerView({ state, onAttendanceChange, onLogMatch, onAddEvaluation }: Props) {
  const [teamId, setTeamId] = useState<AgeGroup>("U15");
  const [tab, setTab] = useState<Tab>("attendance");

  const team = state.teams.find((t) => t.id === teamId)!;
  const players = useMemo(() => state.players.filter((p) => p.teamId === teamId), [state.players, teamId]);
  const training = state.trainings.find((t) => t.teamId === teamId)!;

  // Match state
  const [opponent, setOpponent] = useState("");
  const [scoreFor, setScoreFor] = useState(2);
  const [scoreAgainst, setScoreAgainst] = useState(1);
  const [starterIds, setStarterIds] = useState<string[]>(() => players.slice(0, 11).map((p) => p.id));
  const [goalScorerId, setGoalScorerId] = useState<string>("");
  const [assistProviderId, setAssistProviderId] = useState<string>("");
  const [matchSavedMsg, setMatchSavedMsg] = useState(false);

  // POP evaluation state
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => players[0]?.id ?? "");
  const activePlayer = players.find((p) => p.id === selectedPlayerId) ?? players[0];
  const latestEval = activePlayer?.evaluations[activePlayer.evaluations.length - 1];

  const [tech, setTech] = useState(latestEval?.technical ?? 3);
  const [tac, setTac] = useState(latestEval?.tactical ?? 3);
  const [phy, setPhy] = useState(latestEval?.physical ?? 3);
  const [men, setMen] = useState(latestEval?.mental ?? 3);
  const [focusPoint, setFocusPoint] = useState(latestEval?.focusPoint ?? "");

  const handleTeamSwitch = (nextTeam: AgeGroup) => {
    setTeamId(nextTeam);
    const nextPlayers = state.players.filter((p) => p.teamId === nextTeam);
    setStarterIds(nextPlayers.slice(0, 11).map((p) => p.id));
    const first = nextPlayers[0];
    if (first) {
      setSelectedPlayerId(first.id);
      const last = first.evaluations[first.evaluations.length - 1];
      if (last) {
        setTech(last.technical);
        setTac(last.tactical);
        setPhy(last.physical);
        setMen(last.mental);
        setFocusPoint(last.focusPoint);
      }
    }
  };

  const toggleStarter = (id: string) => {
    setStarterIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const radarData = [
    { pillar: "Technisch", score: tech },
    { pillar: "Tactisch", score: tac },
    { pillar: "Fysiek", score: phy },
    { pillar: "Mentaal", score: men },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trainer Cockpit — {team.name}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Coach: {team.coachName} · {team.seasonMatchesPlayed} wedstrijden gespeeld
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1">
          {(["U13", "U15", "U17"] as AgeGroup[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => handleTeamSwitch(g)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                teamId === g ? "bg-[#0F172A] text-white dark:bg-[#10B981] dark:text-[#0F172A]" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-navigatie */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setTab("attendance")}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-semibold text-sm border transition ${
            tab === "attendance"
              ? "bg-[#10B981] text-[#0F172A] border-[#10B981]"
              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
          }`}
        >
          <Activity className="w-4 h-4" />
          1-Klik Aanwezigheid &amp; RPE
        </button>
        <button
          type="button"
          onClick={() => setTab("match")}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-semibold text-sm border transition ${
            tab === "match"
              ? "bg-[#10B981] text-[#0F172A] border-[#10B981]"
              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
          }`}
        >
          <Trophy className="w-4 h-4" />
          Wedstrijd &amp; Minuten
        </button>
        <button
          type="button"
          onClick={() => setTab("pop")}
          className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-semibold text-sm border transition ${
            tab === "pop"
              ? "bg-[#10B981] text-[#0F172A] border-[#10B981]"
              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          POP Evaluatie
        </button>
      </div>

      {tab === "attendance" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
            <span>Training: <strong>{training.title}</strong> ({training.date})</span>
            <span>{players.length} spelers</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {players.map((p) => {
              const rec = training.records.find((r) => r.playerId === p.id) ?? {
                playerId: p.id,
                status: "present" as AttendanceStatus,
                rpe: 6,
              };
              return (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-mono text-slate-400 mr-2">#{p.jerseyNumber}</span>
                      <span className="font-semibold">{p.name}</span>
                      <span className="ml-2 text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {p.position}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">RPE {rec.rpe}/10</span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {STATUS_LABELS.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => onAttendanceChange(training.id, p.id, s.value, rec.rpe)}
                        className={`py-2.5 rounded-xl text-xs font-semibold transition ${
                          rec.status === s.value
                            ? s.active
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 w-16">Belasting</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={rec.rpe}
                      onChange={(e) =>
                        onAttendanceChange(training.id, p.id, rec.status, Number(e.target.value))
                      }
                      className="flex-1 accent-[#10B981]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === "match" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onLogMatch(
                teamId,
                opponent,
                scoreFor,
                scoreAgainst,
                team.seasonMinutesPerMatch,
                starterIds,
                goalScorerId || undefined,
                assistProviderId || undefined
              );
              setOpponent("");
              setMatchSavedMsg(true);
              setTimeout(() => setMatchSavedMsg(false), 3000);
            }}
            className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <h2 className="font-bold text-lg">Wedstrijd invoeren</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Tegenstander (bijv. KRC Genk)"
                value={opponent}
                onChange={(e) => setOpponent(e.target.value)}
                className="sm:col-span-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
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
                Basiself geselecteerd: <strong className="ml-1 text-slate-900 dark:text-white">{starterIds.length}</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {players.map((p) => {
                const active = starterIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleStarter(p.id)}
                    className={`px-3 py-2.5 rounded-xl text-left text-xs font-medium border transition ${
                      active
                        ? "bg-[#10B981]/15 border-[#10B981] text-slate-900 dark:text-white"
                        : "border-slate-200 dark:border-slate-800 text-slate-500"
                    }`}
                  >
                    <span className="font-mono mr-1.5">#{p.jerseyNumber}</span>
                    {p.name}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={goalScorerId}
                onChange={(e) => setGoalScorerId(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="">Doelpuntmaker (optioneel)</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={assistProviderId}
                onChange={(e) => setAssistProviderId(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="">Assist (optioneel)</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-5 py-3 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-[#0F172A] font-bold text-sm transition"
              >
                Wedstrijd opslaan &amp; minuten bijwerken
              </button>
              {matchSavedMsg && (
                <span className="text-sm font-medium text-[#10B981]">Opgeslagen!</span>
              )}
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h3 className="font-bold">Speelminuten % (Seizoen)</h3>
            <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
              {players.map((p) => {
                const pct = getPlayerMinutesPercentage(state, p.id);
                const low = pct < 50;
                return (
                  <div key={p.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium truncate">{p.name}</span>
                      <span className={low ? "text-rose-600 font-bold" : "text-slate-500"}>{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${low ? "bg-rose-500" : "bg-[#10B981]"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {tab === "pop" && activePlayer && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Selecteer speler
            </label>
            <select
              value={activePlayer.id}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedPlayerId(id);
                const found = players.find((pl) => pl.id === id);
                const last = found?.evaluations[found.evaluations.length - 1];
                if (last) {
                  setTech(last.technical);
                  setTac(last.tactical);
                  setPhy(last.physical);
                  setMen(last.mental);
                  setFocusPoint(last.focusPoint);
                }
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium"
            >
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.jerseyNumber} {p.name} ({p.position})
                </option>
              ))}
            </select>

            {[
              { label: "Technisch", val: tech, set: setTech },
              { label: "Tactisch", val: tac, set: setTac },
              { label: "Fysiek", val: phy, set: setPhy },
              { label: "Mentaal", val: men, set: setMen },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{item.label}</span>
                  <span className="font-bold">{item.val}/5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={item.val}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full accent-[#10B981]"
                />
              </div>
            ))}

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Concreet werkpunt
              </label>
              <input
                type="text"
                value={focusPoint}
                onChange={(e) => setFocusPoint(e.target.value)}
                placeholder="Bijv. Scannen voor de balaanname"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                onAddEvaluation(activePlayer.id, {
                  technical: tech,
                  tactical: tac,
                  physical: phy,
                  mental: men,
                  focusPoint: focusPoint.trim() || "Algemeen ontwikkelpunt",
                })
              }
              className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-[#0F172A] font-bold text-sm transition"
            >
              Evaluatie opslaan
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-lg">Groei-radar — {activePlayer.name}</h3>
              <p className="text-xs text-slate-500">
                {activePlayer.evaluations.length} evaluaties geregistreerd
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="pillar" tick={{ fontSize: 12 }} />
                  <Radar
                    name={activePlayer.name}
                    dataKey="score"
                    stroke="#10B981"
                    fill="#10B981"
                    fillOpacity={0.35}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

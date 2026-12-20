"use client";

import { useMemo, useState } from "react";
import { Activity, BookOpen, ClipboardCheck, Trophy } from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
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

const STATUS_LABELS: Array<{ value: AttendanceStatus; label: string; active: string }> = [
  { value: "present", label: "Aanwezig", active: "bg-[#10B981] text-[#0F172A]" },
  { value: "injury", label: "Blessure", active: "bg-rose-600 text-white" },
  { value: "sick", label: "Ziek", active: "bg-amber-500 text-slate-950" },
  { value: "school", label: "School", active: "bg-sky-600 text-white" },
];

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

  const team = state.teams.find((t) => t.id === teamId)!;
  const players = useMemo(() => state.players.filter((p) => p.teamId === teamId), [state.players, teamId]);
  const teamTrainings = useMemo(
    () => state.trainings.filter((t) => t.teamId === teamId),
    [state.trainings, teamId]
  );
  const activeTraining = teamTrainings[0];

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
  const [evalSavedMsg, setEvalSavedMsg] = useState(false);

  const handleTeamSwitch = (nextTeam: AgeGroup) => {
    setTeamId(nextTeam);
    const nextPlayers = state.players.filter((p) => p.teamId === nextTeam);
    setStarterIds(nextPlayers.slice(0, 11).map((p) => p.id));
    setGoalScorerId("");
    setAssistProviderId("");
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

  const selectPlayer = (id: string) => {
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
  };

  const radarData = [
    { pillar: "Technisch", score: tech },
    { pillar: "Tactisch", score: tac },
    { pillar: "Fysiek", score: phy },
    { pillar: "Mentaal", score: men },
  ];

  const presentCount = activeTraining
    ? activeTraining.records.filter((r) => r.status === "present").length
    : 0;

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#10B981]">
            Trainer Cockpit
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">{team.name}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Coach {team.coachName} · {players.length} spelers · {team.seasonMatchesPlayed} wedstrijden
          </p>
        </div>

        {!lockedTeamId && (
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(["U13", "U15", "U17"] as AgeGroup[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => handleTeamSwitch(g)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  teamId === g ? "bg-[#0F172A] text-white" : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          { id: "attendance" as Tab, label: "Aanwezigheid & RPE", icon: Activity },
          { id: "trainings" as Tab, label: "Trainingen & VV-Thema's", icon: BookOpen },
          { id: "match" as Tab, label: "Wedstrijd & Minuten", icon: Trophy },
          { id: "pop" as Tab, label: "POP Evaluaties", icon: ClipboardCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm border transition ${
                active
                  ? "bg-[#10B981] text-[#0F172A] border-[#10B981] shadow-sm"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "attendance" && activeTraining && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              Laatste sessie: <strong>{activeTraining.title}</strong>{" "}
              <span className="text-slate-500">({activeTraining.date})</span>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              {presentCount}/{players.length} aanwezig
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {players.map((p) => {
              const rec = activeTraining.records.find((r) => r.playerId === p.id) ?? {
                playerId: p.id,
                status: "present" as AttendanceStatus,
                rpe: 6,
              };
              const initials = p.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("");

              return (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200">
                        {initials}
                      </div>
                      <div>
                        <div className="font-semibold text-sm flex items-center gap-2">
                          <span>{p.name}</span>
                          <span className="text-[11px] font-mono text-slate-400">#{p.jerseyNumber}</span>
                        </div>
                        <div className="text-xs text-slate-500">{p.position}</div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                      RPE {rec.rpe}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {STATUS_LABELS.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => onAttendanceChange(activeTraining.id, p.id, s.value, rec.rpe)}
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
                        onAttendanceChange(activeTraining.id, p.id, rec.status, Number(e.target.value))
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

      {tab === "trainings" && (
        <TrainingBuilder
          teamId={teamId}
          coachName={team.coachName}
          trainings={teamTrainings}
          onCreateTraining={onCreateTraining}
        />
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
            className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm"
          >
            <h2 className="font-bold text-lg">Wedstrijd &amp; speelminuten registreren</h2>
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
                Basiself: <strong className="ml-1 text-slate-900 dark:text-white">{starterIds.length}</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {players.map((p) => {
                const active = starterIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setStarterIds((prev) =>
                        prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                      )
                    }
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
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="">Doelpuntmaker (optioneel)</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={assistProviderId}
                onChange={(e) => setAssistProviderId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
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
                Wedstrijd opslaan
              </button>
              {matchSavedMsg && <span className="text-sm font-semibold text-[#10B981]">Opgeslagen!</span>}
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 shadow-sm">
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
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-sm">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Speler kiezen
              </label>
              <select
                value={activePlayer.id}
                onChange={(e) => selectPlayer(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.jerseyNumber} {p.name} ({p.position})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3.5">
              {[
                { label: "Technisch", val: tech, set: setTech },
                { label: "Tactisch", val: tac, set: setTac },
                { label: "Fysiek", val: phy, set: setPhy },
                { label: "Mentaal", val: men, set: setMen },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium w-24">{item.label}</span>
                  <div className="grid grid-cols-5 gap-1.5 flex-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => item.set(n)}
                        className={`py-2 rounded-xl text-xs font-bold transition ${
                          item.val === n
                            ? "bg-[#10B981] text-[#0F172A]"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                Concreet werkpunt voor komende weken
              </label>
              <input
                type="text"
                value={focusPoint}
                onChange={(e) => setFocusPoint(e.target.value)}
                placeholder="Bijv. Scannen voor de balaanname"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onAddEvaluation(activePlayer.id, {
                    technical: tech,
                    tactical: tac,
                    physical: phy,
                    mental: men,
                    focusPoint: focusPoint.trim() || "Algemeen ontwikkelpunt",
                  });
                  setEvalSavedMsg(true);
                  setTimeout(() => setEvalSavedMsg(false), 2500);
                }}
                className="flex-1 py-3 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-[#0F172A] font-bold text-sm transition"
              >
                Nieuwe evaluatie opslaan
              </button>
              {evalSavedMsg && <span className="text-xs font-semibold text-[#10B981]">Toegevoegd!</span>}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg">{activePlayer.name}</h3>
                <p className="text-xs text-slate-500">
                  Groeicurve: <strong className="text-[#10B981]">+{getPlayerGrowthScore(activePlayer).toFixed(2)}</strong> ·{" "}
                  {activePlayer.evaluations.length} evaluaties
                </p>
              </div>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="pillar" tick={{ fontSize: 12 }} />
                  <PolarRadiusAxis domain={[0, 5]} tick={false} axisLine={false} />
                  <Radar dataKey="score" stroke="#10B981" fill="#10B981" fillOpacity={0.35} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Evaluatiehistoriek
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {[...activePlayer.evaluations].reverse().map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs flex flex-col gap-1"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{ev.date}</span>
                      <span>
                        T:{ev.technical} · Ta:{ev.tactical} · F:{ev.physical} · M:{ev.mental}
                      </span>
                    </div>
                    <div className="text-slate-500">{ev.focusPoint}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

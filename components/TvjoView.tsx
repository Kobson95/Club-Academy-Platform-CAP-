"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  HeartPulse,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getThemesForCategory } from "@/lib/rbfaThemes";
import { getPlayerGrowthScore, getPlayerMinutesPercentage } from "@/lib/store";
import { AcademyState } from "@/lib/types";

type TvjoSection =
  | "dashboard"
  | "attendance"
  | "trainings"
  | "match"
  | "pop"
  | "medical";

interface Props {
  state: AcademyState;
  section?: TvjoSection;
  onNavigate?: (section: TvjoSection) => void;
}

export function TvjoView({ state, section = "dashboard", onNavigate }: Props) {
  const [onlyPromotion, setOnlyPromotion] = useState(false);

  const teamSummaries = useMemo(() => {
    return state.teams.map((team) => {
      const teamPlayers = state.players.filter((p) => p.teamId === team.id);
      const teamTrainings = state.trainings.filter((t) => t.teamId === team.id);
      const latestTraining = teamTrainings[0];
      const presentCount =
        latestTraining?.records.filter((r) => r.status === "present").length ??
        teamPlayers.length;
      const attendancePct = Math.round(
        (presentCount / Math.max(1, teamPlayers.length)) * 100
      );

      const minutesPcts = teamPlayers.map((p) =>
        getPlayerMinutesPercentage(state, p.id)
      );
      const avgMinutesPct = Math.round(
        minutesPcts.reduce((a, b) => a + b, 0) / Math.max(1, minutesPcts.length)
      );
      const under50Count = minutesPcts.filter((m) => m < 50).length;
      const injuriesCount = teamPlayers.filter((p) =>
        Boolean(p.injuryNote)
      ).length;

      const allCategoryThemes = getThemesForCategory(team.id);
      const coveredThemeIds = new Set(teamTrainings.flatMap((t) => t.themeIds));
      const themeCoveragePct = Math.round(
        (allCategoryThemes.filter((th) => coveredThemeIds.has(th.id)).length /
          Math.max(1, allCategoryThemes.length)) *
          100
      );

      const daysSinceUpdate = Math.floor(
        (Date.now() - new Date(team.lastUpdatedIso).getTime()) /
          (1000 * 60 * 60 * 24)
      );
      const status: "green" | "amber" | "red" =
        daysSinceUpdate <= 3 ? "green" : daysSinceUpdate <= 7 ? "amber" : "red";

      return {
        team,
        teamId: team.id,
        attendancePct,
        avgMinutesPct,
        under50Count,
        injuriesCount,
        themeCoveragePct,
        status,
      };
    });
  }, [state]);

  const injuredPlayers = useMemo(
    () => state.players.filter((p) => Boolean(p.injuryNote)),
    [state.players]
  );
  const totalUnder50 = teamSummaries.reduce((a, b) => a + b.under50Count, 0);
  const avgAttendance = Math.round(
    teamSummaries.reduce((a, b) => a + b.attendancePct, 0) /
      Math.max(1, teamSummaries.length)
  );

  const talentRows = useMemo(() => {
    const limit = section === "pop" ? 30 : 8;
    return state.players
      .map((p) => ({
        player: p,
        growth: getPlayerGrowthScore(p),
        minutesPct: getPlayerMinutesPercentage(state, p.id),
      }))
      .filter((row) => (onlyPromotion ? row.player.promotionReady : true))
      .sort((a, b) => b.growth - a.growth)
      .slice(0, limit);
  }, [state, onlyPromotion, section]);

  const titleMap: Record<string, { kicker: string; title: string; subtitle: string }> = {
    dashboard: {
      kicker: "TVJO Helikopterview",
      title: "Clubbreed Opleidingsoverzicht",
      subtitle:
        "Kwaliteitsbewaking op opkomst, speelminuten, VV/RBFA-themadekking, blessures en doorstroom.",
    },
    pop: {
      kicker: "TVJO · Doorstroom",
      title: "Talenten & Doorstroom Radar",
      subtitle:
        "Vergelijk de groeicurve en speelminuten van alle spelers om doorstroomkandidaten te spotten.",
    },
    medical: {
      kicker: "TVJO · Medische Cel",
      title: "Medische Radar & Return-to-Play",
      subtitle:
        "Clubbreed overzicht van alle actieve blessures en revalidaties per leeftijdscategorie.",
    },
  };
  const header = titleMap[section] ?? titleMap.dashboard;

  return (
    <div className="space-y-6">
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {header.kicker}
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">
            {header.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {header.subtitle}
          </p>
        </div>

        {onNavigate && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate("attendance")}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Open ploeglijsten →
            </button>
            <button
              type="button"
              onClick={() => onNavigate("trainings")}
              className="px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold"
            >
              Trainingsplanner
            </button>
          </div>
        )}
      </div>

      {/* KPI-kaarten */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card p-5 border-t-2 border-t-emerald-500">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Gem. Opkomst
          </div>
          <div className="text-3xl font-bold mt-1.5 tabular-nums text-emerald-700 dark:text-emerald-400">
            {avgAttendance}%
          </div>
        </div>
        <div className="glass-card p-5 border-t-2 border-t-amber-500">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Spelers &lt; 50% Minuten
          </div>
          <div className="text-3xl font-bold mt-1.5 tabular-nums text-amber-600 dark:text-amber-400">
            {totalUnder50}
          </div>
        </div>
        <div className="glass-card p-5 border-t-2 border-t-rose-500">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Actieve Blessures
          </div>
          <div className="text-3xl font-bold mt-1.5 tabular-nums text-rose-600 dark:text-rose-400">
            {injuredPlayers.length}
          </div>
        </div>
      </div>

      {/* DASHBOARD: Grafiek + Trainer Status */}
      {section === "dashboard" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card p-6 space-y-3">
            <h2 className="font-bold text-sm">Opkomst vs. Gem. Speelminuten (%)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={teamSummaries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="teamId" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Bar
                    dataKey="attendancePct"
                    name="Opkomst %"
                    fill="#059669"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="avgMinutesPct"
                    name="Minuten %"
                    fill="#0F172A"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card p-6 space-y-3">
            <h2 className="font-bold text-sm">
              Trainer Opvolging &amp; VV-Themadekking
            </h2>
            <div className="space-y-3">
              {teamSummaries.map((row) => (
                <div
                  key={row.team.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">
                        {row.team.name} — {row.team.coachName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.under50Count} onder 50% ·{" "}
                        {row.injuriesCount === 1
                          ? "1 blessure"
                          : `${row.injuriesCount} blessures`}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
                        row.status === "green"
                          ? "bg-emerald-100 text-emerald-800"
                          : row.status === "amber"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {row.status === "green" ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : row.status === "amber" ? (
                        <Clock className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {row.status === "green"
                        ? "Up-to-date"
                        : row.status === "amber"
                        ? "Aandacht"
                        : "Achterstand"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                    <span className="text-slate-500">VV/RBFA Thema-dekking:</span>
                    <strong>{row.themeCoveragePct}%</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MEDISCHE RADAR */}
      {(section === "dashboard" || section === "medical") && (
        <div className="glass-card p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-rose-500" />
              <h2 className="font-bold text-sm">
                Medische Radar (Return-to-Play)
              </h2>
            </div>
            {section === "dashboard" && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("medical")}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Volledig overzicht <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {injuredPlayers.length === 0 ? (
            <p className="text-sm text-slate-500">
              Geen actieve blessures gemeld.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {injuredPlayers.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-sm">
                      {p.name}{" "}
                      <span className="text-xs text-slate-500">({p.teamId})</span>
                    </div>
                    <div className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                      {p.injuryNote}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 shrink-0">
                    Geblesseerd
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TALENTEN & DOORSTROOM RADAR */}
      {(section === "dashboard" || section === "pop") && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#10B981]" />
              <h2 className="font-bold text-sm">
                Talenten &amp; Doorstroom Radar
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyPromotion((v) => !v)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  onlyPromotion
                    ? "bg-[#059669] text-white border-[#059669]"
                    : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {onlyPromotion
                  ? "Alleen doorstroom-kandidaten"
                  : "Filter: klaar voor doorstroom"}
              </button>
              {section === "dashboard" && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate("pop")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Alle spelers <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4">Speler</th>
                  <th className="py-2.5 pr-4">Ploeg</th>
                  <th className="py-2.5 pr-4">Positie</th>
                  <th className="py-2.5 pr-4">Groeicurve</th>
                  <th className="py-2.5 pr-4">Speelminuten</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {talentRows.map(({ player, growth, minutesPct }) => (
                  <tr
                    key={player.id}
                    className="border-b border-slate-100 dark:border-slate-800/60"
                  >
                    <td className="py-3 pr-4 font-semibold">{player.name}</td>
                    <td className="py-3 pr-4">{player.teamId}</td>
                    <td className="py-3 pr-4">{player.position}</td>
                    <td className="py-3 pr-4 font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{growth.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 tabular-nums">{minutesPct}%</td>
                    <td className="py-3">
                      {player.promotionReady ? (
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          Doorstroom-kandidaat
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">
                          In ontwikkeling
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

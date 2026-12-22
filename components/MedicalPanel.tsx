"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  HeartPulse,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  compareTeamLabels,
  type MedicalCaseRecord,
  type MedicalMutationResult,
  type MedicalPhase,
  type MedicalPlayerSummary,
  type SaveMedicalCaseInput,
} from "@/lib/supabaseData";
import type { AgeGroup } from "@/lib/types";

interface MedicalPanelProps {
  clubName: string;
  roleLabel: string;
  players: MedicalPlayerSummary[];
  cases: MedicalCaseRecord[];
  onSaveCase: (input: SaveMedicalCaseInput) => Promise<MedicalMutationResult>;
  onDeleteCase: (caseId: string) => Promise<void>;
  onRefresh?: () => Promise<void>;
  loading?: boolean;
}

type PhaseFilter = "active" | "all" | MedicalPhase;

const PHASE_META: Record<
  MedicalPhase,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    borderClass: string;
    availabilityLabel: string;
    order: number;
  }
> = {
  acute: {
    label: "Acuut",
    shortLabel: "Acuut",
    badgeClass:
      "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-900",
    borderClass: "border-t-rose-500",
    availabilityLabel: "Niet beschikbaar (unavailable)",
    order: 1,
  },
  rehab: {
    label: "Revalidatie",
    shortLabel: "Revalidatie",
    badgeClass:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-900",
    borderClass: "border-t-amber-500",
    availabilityLabel: "Niet beschikbaar (unavailable)",
    order: 2,
  },
  rtp: {
    label: "Return-to-Play (RTP)",
    shortLabel: "RTP",
    badgeClass:
      "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-900",
    borderClass: "border-t-sky-500",
    availabilityLabel: "Aangepast inzetbaar (modified)",
    order: 3,
  },
  cleared: {
    label: "Vrijgegeven / Fit",
    shortLabel: "Vrijgegeven",
    badgeClass:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-900",
    borderClass: "border-t-emerald-500",
    availabilityLabel: "Beschikbaar / Fit (available)",
    order: 4,
  },
};

const NEXT_PHASE_ACTIONS: Record<MedicalPhase, Array<{ phase: MedicalPhase; label: string }>> = {
  acute: [
    { phase: "rehab", label: "Naar Revalidatie" },
    { phase: "rtp", label: "Naar RTP" },
  ],
  rehab: [
    { phase: "rtp", label: "Naar RTP" },
    { phase: "cleared", label: "Vrijgeven (fit)" },
  ],
  rtp: [{ phase: "cleared", label: "Vrijgeven (fit)" }],
  cleared: [{ phase: "rehab", label: "Heropenen" }],
};

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatDateNl(iso?: string | null): string {
  if (!iso) return "Nog onbekend";
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatJerseyPrefix(jerseyNumber: number): string {
  return jerseyNumber > 0 ? `#${jerseyNumber} ` : "";
}

export function MedicalPanel({
  clubName,
  roleLabel,
  players,
  cases,
  onSaveCase,
  onDeleteCase,
  onRefresh,
  loading = false,
}: MedicalPanelProps) {
  const [teamFilter, setTeamFilter] = useState<"all" | AgeGroup>("all");
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<{ tone: "success" | "warning"; text: string } | null>(null);
  const [busyCaseId, setBusyCaseId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [reportedDate, setReportedDate] = useState(getTodayIso());
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [phase, setPhase] = useState<MedicalPhase>("acute");
  const [diagnosisPrivate, setDiagnosisPrivate] = useState("");
  const [coachGuidance, setCoachGuidance] = useState("");
  const [syncAvailability, setSyncAvailability] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const todayIso = getTodayIso();

  const showToast = (text: string, tone: "success" | "warning" = "success") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4500);
  };

  const playerMap = useMemo(() => {
    const map = new Map<string, MedicalPlayerSummary>();
    for (const p of players) map.set(p.id, p);
    return map;
  }, [players]);

  const availableTeams = useMemo(() => {
    const map = new Map<string, { id: string; name: string; ageGroup?: string }>();
    for (const p of players) {
      if (!map.has(p.teamId)) {
        map.set(p.teamId, {
          id: p.teamId,
          name: p.teamName,
          ageGroup: p.ageGroup,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      compareTeamLabels(a.name, b.name, a.ageGroup, b.ageGroup)
    );
  }, [players]);

  const stats = useMemo(() => {
    let active = 0;
    let acuteOrRehab = 0;
    let rtp = 0;
    let cleared = 0;

    for (const c of cases) {
      const p = playerMap.get(c.playerId);
      if (teamFilter !== "all" && (!p || p.teamId !== teamFilter)) continue;
      if (c.phase === "cleared") {
        cleared += 1;
      } else {
        active += 1;
        if (c.phase === "acute" || c.phase === "rehab") acuteOrRehab += 1;
        if (c.phase === "rtp") rtp += 1;
      }
    }

    return { active, acuteOrRehab, rtp, cleared };
  }, [cases, playerMap, teamFilter]);

  const activeCasePlayerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const c of cases) {
      if (c.phase !== "cleared") ids.add(c.playerId);
    }
    return ids;
  }, [cases]);

  // Spelers die op het veld als niet-beschikbaar/aangepast staan zonder actief kinedossier
  const untrackedPlayers = useMemo(() => {
    return players.filter((p) => {
      if (teamFilter !== "all" && p.teamId !== teamFilter) return false;
      return p.availabilityStatus !== "available" && !activeCasePlayerIds.has(p.id);
    });
  }, [players, teamFilter, activeCasePlayerIds]);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases
      .filter((c) => {
        const player = playerMap.get(c.playerId);
        if (teamFilter !== "all" && (!player || player.teamId !== teamFilter)) return false;

        if (phaseFilter === "active" && c.phase === "cleared") return false;
        if (
          phaseFilter !== "active" &&
          phaseFilter !== "all" &&
          c.phase !== phaseFilter
        ) {
          return false;
        }

        if (q) {
          const nameMatch = (player?.name ?? "").toLowerCase().includes(q);
          const teamMatch = (player?.teamName ?? "").toLowerCase().includes(q);
          const jerseyMatch =
            player && player.jerseyNumber > 0
              ? String(player.jerseyNumber).includes(q)
              : false;
          const guidanceMatch = (c.coachGuidance ?? "").toLowerCase().includes(q);
          const diagMatch = (c.diagnosisPrivate ?? "").toLowerCase().includes(q);
          if (!nameMatch && !teamMatch && !jerseyMatch && !guidanceMatch && !diagMatch) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const phaseDiff = PHASE_META[a.phase].order - PHASE_META[b.phase].order;
        if (phaseDiff !== 0) return phaseDiff;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [cases, playerMap, teamFilter, phaseFilter, searchQuery]);

  const playersByTeam = useMemo(() => {
    const groups: Record<string, MedicalPlayerSummary[]> = {};
    for (const p of players) {
      const list = groups[p.teamId] ?? [];
      list.push(p);
      groups[p.teamId] = list;
    }
    return groups;
  }, [players]);

  const openCreateModal = (preselectedPlayer?: MedicalPlayerSummary) => {
    setEditingId(null);
    setPlayerId(preselectedPlayer?.id ?? players[0]?.id ?? "");
    setReportedDate(getTodayIso());
    setExpectedReturnDate("");
    setPhase(
      preselectedPlayer?.availabilityStatus === "modified" ? "rtp" : "acute"
    );
    setDiagnosisPrivate("");
    setCoachGuidance(preselectedPlayer?.availabilityNote ?? "");
    setSyncAvailability(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (record: MedicalCaseRecord) => {
    setEditingId(record.id);
    setPlayerId(record.playerId);
    setReportedDate(record.reportedDate);
    setExpectedReturnDate(record.expectedReturnDate ?? "");
    setPhase(record.phase);
    setDiagnosisPrivate(record.diagnosisPrivate ?? "");
    setCoachGuidance(record.coachGuidance ?? "");
    setSyncAvailability(true);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerId) {
      setFormError("Selecteer eerst een speler.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const result = await onSaveCase({
        id: editingId ?? undefined,
        playerId,
        reportedDate,
        expectedReturnDate: expectedReturnDate || null,
        phase,
        diagnosisPrivate: diagnosisPrivate || null,
        coachGuidance: coachGuidance || null,
        syncAvailability,
      });

      setModalOpen(false);
      if (result.warning) {
        showToast(result.warning, "warning");
      } else {
        showToast(
          editingId ? "Medisch dossier bijgewerkt" : "Nieuw medisch dossier opgeslagen"
        );
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Opslaan mislukt.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPhase = async (record: MedicalCaseRecord, nextPhase: MedicalPhase) => {
    setBusyCaseId(record.id);
    try {
      const result = await onSaveCase({
        id: record.id,
        playerId: record.playerId,
        reportedDate: record.reportedDate,
        expectedReturnDate: record.expectedReturnDate,
        phase: nextPhase,
        diagnosisPrivate: record.diagnosisPrivate,
        coachGuidance: record.coachGuidance,
        syncAvailability: true,
      });

      if (result.warning) {
        showToast(result.warning, "warning");
      } else {
        showToast(
          nextPhase === "cleared"
            ? "Speler vrijgegeven en gemarkeerd als fit"
            : `Fase gewijzigd naar ${PHASE_META[nextPhase].label}`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Fase bijwerken mislukt.", "warning");
    } finally {
      setBusyCaseId(null);
    }
  };

  const handleConfirmDelete = async (caseId: string) => {
    setBusyCaseId(caseId);
    try {
      await onDeleteCase(caseId);
      setConfirmDeleteId(null);
      showToast("Medisch dossier definitief verwijderd");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Verwijderen mislukt.", "warning");
    } finally {
      setBusyCaseId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <Lock className="w-3 h-3" />
            <span>Strikt afgeschermd · {clubName} · {roleLabel}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <HeartPulse className="w-6 h-6 text-rose-500" />
            Medisch &amp; Kinesitherapie
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Medische diagnoses (<span className="font-semibold">privé</span>) blijven via Postgres RLS
            strikt verborgen voor trainers en TVJO. Alleen de veilige coachrichtlijn wordt optioneel
            gesynchroniseerd naar de beschikbaarheid van de speler.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Vernieuwen
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreateModal()}
            disabled={players.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Nieuw dossier
          </button>
        </div>
      </div>

      {/* Melding */}
      {toast && (
        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold ${
            toast.tone === "warning"
              ? "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-900"
              : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900"
          }`}
        >
          {toast.tone === "warning" ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Privacy-garantie balk */}
      <div className="glass-card p-3.5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-emerald-500">
        <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>
            <strong>GDPR-scheiding actief:</strong> gebruik{" "}
            <span className="font-semibold">Privé-diagnose</span> voor medische details en{" "}
            <span className="font-semibold">Richtlijn voor trainer</span> uitsluitend voor
            inzetbaarheid (bijv. <em>&ldquo;geen duels&rdquo;</em> of <em>&ldquo;hersteltraining&rdquo;</em>).
          </span>
        </div>
      </div>

      {/* KPI / Filterkaarten */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setPhaseFilter("active")}
          className={`glass-card p-4 text-left border-t-2 border-t-rose-500 transition ${
            phaseFilter === "active" ? "ring-2 ring-rose-400/60" : ""
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Actieve dossiers
          </div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">{stats.active}</div>
          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
            Open opvolging (excl. vrijgegeven)
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPhaseFilter("rehab")}
          className={`glass-card p-4 text-left border-t-2 border-t-amber-500 transition ${
            phaseFilter === "rehab" || phaseFilter === "acute" ? "ring-2 ring-amber-400/60" : ""
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Acuut &amp; Revalidatie
          </div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">{stats.acuteOrRehab}</div>
          <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
            Niet inzetbaar op veld
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPhaseFilter("rtp")}
          className={`glass-card p-4 text-left border-t-2 border-t-sky-500 transition ${
            phaseFilter === "rtp" ? "ring-2 ring-sky-400/60" : ""
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Return-to-Play (RTP)
          </div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">{stats.rtp}</div>
          <div className="text-[11px] text-sky-700 dark:text-sky-400 mt-1">
            Aangepaste belasting
          </div>
        </button>

        <button
          type="button"
          onClick={() => setPhaseFilter("cleared")}
          className={`glass-card p-4 text-left border-t-2 border-t-emerald-500 transition ${
            phaseFilter === "cleared" ? "ring-2 ring-emerald-400/60" : ""
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Vrijgegeven (Fit)
          </div>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">{stats.cleared}</div>
          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
            Afgesloten historiek
          </div>
        </button>
      </div>

      {/* Lege melding wanneer medical-account nog geen ploegen/spelers mag lezen via RLS */}
      {players.length === 0 && !loading && (
        <div className="glass-card p-6 border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Geen spelers gevonden voor dit account
          </div>
          <p>
            Als je bent aangemeld als medische staf, controleer dan of jouw RLS-functie{" "}
            <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60">
              can_access_team
            </code>{" "}
            leestoegang geeft tot de ploegen en spelers van deze club.
          </p>
        </div>
      )}

      {/* Spelers met blessure-melding op het veld maar zonder actief medisch dossier */}
      {untrackedPlayers.length > 0 && (
        <div className="glass-card p-4 border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/20 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              {untrackedPlayers.length}{" "}
              {untrackedPlayers.length === 1 ? "speler staat" : "spelers staan"} als
              aangepast / niet-beschikbaar gemarkeerd zonder actief medisch dossier
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {untrackedPlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openCreateModal(p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-rose-400 transition"
              >
                <Plus className="w-3 h-3 text-rose-600" />
                <span>
                  {p.teamName} · {formatJerseyPrefix(p.jerseyNumber)}
                  {p.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter- & zoekbalk */}
      <div className="glass-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {availableTeams.length > 5 ? (
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value as "all" | AgeGroup)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="all">
                Ploeg: Alle ploegen ({availableTeams.length})
              </option>
              {availableTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setTeamFilter("all")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                  teamFilter === "all"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Alle ploegen
              </button>
              {availableTeams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setTeamFilter(team.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    teamFilter === team.id
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {team.name}
                </button>
              ))}
            </div>
          )}

          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value as PhaseFilter)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="active">Fase: Alle actieve</option>
            <option value="all">Fase: Alles (incl. vrijgegeven)</option>
            <option value="acute">Alleen Acuut</option>
            <option value="rehab">Alleen Revalidatie</option>
            <option value="rtp">Alleen RTP</option>
            <option value="cleared">Alleen Vrijgegeven</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Zoek speler, ploeg, richtlijn of diagnose..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>
      </div>

      {/* Overzicht medische dossiers */}
      {filteredCases.length === 0 ? (
        <div className="glass-card p-10 text-center space-y-2">
          <HeartPulse className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Geen medische dossiers voor deze filter
          </p>
          <p className="text-xs text-slate-500">
            Pas de filters aan of maak een nieuw dossier aan via de knop rechtsboven.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredCases.map((record) => {
            const player = playerMap.get(record.playerId);
            const meta = PHASE_META[record.phase];
            const isOverdue =
              record.phase !== "cleared" &&
              Boolean(record.expectedReturnDate) &&
              (record.expectedReturnDate ?? "") < todayIso;
            const isBusy = busyCaseId === record.id;
            const isConfirmingDelete = confirmDeleteId === record.id;

            return (
              <div
                key={record.id}
                className={`glass-card p-5 border-t-2 ${meta.borderClass} space-y-4`}
              >
                {/* Kaartkop */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-base text-slate-900 dark:text-white">
                        {player
                          ? `${formatJerseyPrefix(player.jerseyNumber)}${player.name}`
                          : "Onbekende speler"}
                      </span>
                      {player && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          {player.teamName} · {player.position}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Gemeld: {formatDateNl(record.reportedDate)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isOverdue ? "text-amber-600 dark:text-amber-400 font-semibold" : ""
                        }`}
                      >
                        Verwachte terugkeer: {formatDateNl(record.expectedReturnDate)}
                        {isOverdue ? " (verstreken)" : ""}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>

                {/* Gescheiden blokken: Privé-diagnose vs Trainer-veilige richtlijn */}
                <div className="grid grid-cols-1 gap-2.5">
                  <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 mb-1">
                      <Lock className="w-3 h-3" />
                      Privé-diagnose (niet zichtbaar voor trainer / TVJO)
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                      {record.diagnosisPrivate || "Nog geen privé-diagnose ingevuld."}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-1">
                      <ShieldCheck className="w-3 h-3" />
                      Trainer-veilige richtlijn (coach_guidance)
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                      {record.coachGuidance || "Geen specifieke richtlijn meegegeven."}
                    </p>
                  </div>
                </div>

                {/* Actiebalk */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {NEXT_PHASE_ACTIONS[record.phase].map((action) => (
                      <button
                        key={action.phase}
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleQuickPhase(record, action.phase)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition disabled:opacity-50 ${
                          action.phase === "cleared"
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                            : "bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white"
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ArrowRight className="w-3 h-3" />
                        )}
                        {action.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(record)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold hover:border-emerald-400 transition"
                    >
                      <Pencil className="w-3 h-3" />
                      Bewerken
                    </button>

                    {isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmDelete(record.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                        >
                          Zeker wissen?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                        >
                          Annuleer
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(record.id)}
                        title="Dossier definitief verwijderen"
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Nieuw / Bewerken medisch dossier */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-rose-500" />
                {editingId ? "Medisch dossier bewerken" : "Nieuw medisch dossier"}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Speler
                </label>
                <select
                  required
                  value={playerId}
                  onChange={(e) => setPlayerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium"
                >
                  <option value="">Kies een speler...</option>
                  {availableTeams.map((team) => (
                    <optgroup key={team.id} label={team.name}>
                      {(playersByTeam[team.id] ?? []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {formatJerseyPrefix(p.jerseyNumber)}
                          {p.name} ({p.position})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Gemeld op
                  </label>
                  <input
                    type="date"
                    required
                    value={reportedDate}
                    onChange={(e) => setReportedDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Verwachte terugkeer (optioneel)
                  </label>
                  <input
                    type="date"
                    value={expectedReturnDate}
                    onChange={(e) => setExpectedReturnDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  Revalidatiefase
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(["acute", "rehab", "rtp", "cleared"] as MedicalPhase[]).map((ph) => {
                    const active = phase === ph;
                    return (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => setPhase(ph)}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-bold transition ${
                          active
                            ? PHASE_META[ph].badgeClass +
                              " ring-2 ring-offset-1 ring-slate-300 dark:ring-slate-600"
                            : "border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        {PHASE_META[ph].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                  <Lock className="w-3.5 h-3.5" />
                  Privé-diagnose (strikt afgeschermd)
                </label>
                <textarea
                  rows={3}
                  value={diagnosisPrivate}
                  onChange={(e) => setDiagnosisPrivate(e.target.value)}
                  placeholder="Medische diagnose, beeldvorming, kinebehandeling... (nooit zichtbaar voor trainers of TVJO)"
                  className="w-full px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Trainer-veilige richtlijn (coach_guidance)
                </label>
                <textarea
                  rows={2}
                  value={coachGuidance}
                  onChange={(e) => setCoachGuidance(e.target.value)}
                  placeholder="Alleen belasting/beperkingen, géén diagnose (bijv. Aangepast trainen zonder duels)"
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncAvailability}
                  onChange={(e) => setSyncAvailability(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  Synchroniseer beschikbaarheid van speler naar{" "}
                  <strong>{PHASE_META[phase].availabilityLabel}</strong> (schrijft{" "}
                  <strong>alleen</strong> de trainer-veilige richtlijn over, nooit de diagnose).
                </span>
              </label>

              <p className="text-[11px] text-slate-400">
                Tip: gebruik de fase <strong>Vrijgegeven</strong> om een herstelde speler fit te
                melden en de historiek te bewaren.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Annuleer
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingId ? "Opslaan" : "Dossier aanmaken"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  MapPin,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  createEmptyDiagram,
  PitchDesigner,
  PitchDiagramData,
  PitchPreview,
  renderDiagramToSvgString,
} from "./PitchDesigner";
import {
  getThemesForCategory,
  RBFA_THEMES,
  resolveThemeCategory,
} from "@/lib/rbfaThemes";
import {
  AcademyState,
  AgeGroup,
  TrainingAttachment,
  TrainingBlock,
  TrainingSession,
} from "@/lib/types";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "webp", "doc", "docx"]);

export interface TrainingUpdatePayload {
  id: string;
  teamId: AgeGroup;
  title: string;
  date: string;
  durationMin: number;
  themeIds: string[];
  blocks: TrainingBlock[];
  attachmentFile?: File | null;
  removeAttachment?: boolean;
}

interface Props {
  teamId: AgeGroup;
  teamName?: string;
  themeCategory?: string;
  coachName: string;
  trainings: AcademyState["trainings"];
  editSessionId?: string | null;
  onClearEditSession?: () => void;
  onCreateTraining: (input: {
    teamId: AgeGroup;
    title: string;
    date: string;
    durationMin: number;
    themeIds: string[];
    blocks: TrainingBlock[];
    attachment?: TrainingAttachment;
    attachmentFile?: File | null;
  }) => void | Promise<void>;
  onUpdateTraining?: (input: TrainingUpdatePayload) => void | Promise<void>;
  onDeleteTraining?: (trainingId: string) => void | Promise<void>;
  onOpenAttachment?: (pathOrUrl: string, fileName: string) => void | Promise<void>;
}

type BuilderView = "create" | "library";

const PART_OPTIONS = ["Opwarming", "Kern 1", "Kern 2", "Spelvorm / Slot"];

const PART_STYLES: Record<string, { badge: string; bar: string }> = {
  Opwarming: {
    badge:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
    bar: "bg-sky-500",
  },
  "Kern 1": {
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    bar: "bg-emerald-500",
  },
  "Kern 2": {
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
    bar: "bg-indigo-500",
  },
  "Spelvorm / Slot": {
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
    bar: "bg-amber-500",
  },
};

function getPartStyle(part: string) {
  return (
    PART_STYLES[part] ?? {
      badge:
        "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      bar: "bg-slate-500",
    }
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cloneDiagram(diagram?: PitchDiagramData): PitchDiagramData {
  if (!diagram) return createEmptyDiagram("half");
  return {
    pitchType: diagram.pitchType,
    items: diagram.items.map((it) => ({ ...it })),
    arrows: diagram.arrows.map((a) => ({ ...a })),
    zones: diagram.zones.map((z) => ({ ...z })),
  };
}

function cloneBlocks(blocks: TrainingBlock[], regenerateIds = false): TrainingBlock[] {
  const stamp = Date.now();
  return blocks.map((blk, idx) => {
    const org = blk.organization ?? blk.description ?? blk.notes ?? "";
    return {
      ...blk,
      id: regenerateIds
        ? `blk-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`
        : blk.id,
      organization: org,
      notes: org,
      description: org,
      diagram: cloneDiagram(blk.diagram),
    };
  });
}

function createInitialBlocks(): TrainingBlock[] {
  const stamp = Date.now();
  return [
    {
      id: `blk-${stamp}-1`,
      part: "Opwarming",
      title: "Rondo 5v2 met snelle omschakeling",
      durationMin: 15,
      fieldSize: "12m × 12m · 7 spelers",
      organization:
        "5 aanvallers op de buitenlijnen, 2 verdedigers in het midden. Max. 2 balcontacten.",
      coachingPoints:
        "Open lichaamshouding aannemen\nScannen voor de balaanname\nDirect druk zetten bij balverlies",
      notes: "5 aanvallers op de buitenlijnen, 2 verdedigers in het midden.",
      description: "5 aanvallers op de buitenlijnen, 2 verdedigers in het midden.",
      diagram: createEmptyDiagram("blank"),
    },
    {
      id: `blk-${stamp}-2`,
      part: "Kern 1",
      title: "Positiespel 4v4 + 2 neutrale jokers",
      durationMin: 25,
      fieldSize: "30m × 22m · 10 spelers",
      organization:
        "Scoor door van de ene neutrale speler naar de overkant te spelen. Verdedigers mogen bij balwinst direct scoren op 2 minidoeltjes.",
      coachingPoints:
        "Driehoeken vormen rond de baldrager\nTussen de linies aanspeelbaar komen\nTempo houden in de balcirculatie",
      notes: "Positiespel met 2 neutrale eindspelers en 4 minidoeltjes.",
      description: "Positiespel met 2 neutrale eindspelers en 4 minidoeltjes.",
      diagram: createEmptyDiagram("half"),
    },
    {
      id: `blk-${stamp}-3`,
      part: "Spelvorm / Slot",
      title: "Thema-wedstrijd 7v7 op half veld",
      durationMin: 25,
      fieldSize: "Half veld · 2 grote doelen",
      organization:
        "Vrij spel waarbij een doelpunt na opbouw via het middenveld dubbel telt.",
      coachingPoints:
        "Durven inspelen in het centrum\nNa balverlies binnen 5 seconden druk op de bal",
      notes: "Wedstrijdvorm gericht op de getrainde spelprincipes.",
      description: "Wedstrijdvorm gericht op de getrainde spelprincipes.",
      diagram: createEmptyDiagram("half"),
    },
  ];
}

export function printVisualTrainingSheet(
  session: {
    title: string;
    date: string;
    teamId: AgeGroup;
    durationMin: number;
    themeIds: string[];
    blocks: TrainingBlock[];
  },
  coachName: string,
  teamLabel?: string
) {
  const displayTeam = teamLabel?.trim() || session.teamId;
  const themes = RBFA_THEMES.filter((t) => session.themeIds.includes(t.id));
  const themeBadges = themes
    .map(
      (th) =>
        `<span style="display:inline-block;padding:3px 8px;border-radius:999px;background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;font-size:11px;font-weight:700;margin-right:6px;margin-bottom:4px;">[${escapeHtml(th.phase)}] ${escapeHtml(th.title)}</span>`
    )
    .join("");

  const blocksHtml = session.blocks
    .map((b, idx) => {
      const org = b.organization || b.description || b.notes || "Geen organisatie ingevuld.";
      const points = (b.coachingPoints || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const svgMarkup = b.diagram
        ? renderDiagramToSvgString(b.diagram)
        : renderDiagramToSvgString(createEmptyDiagram("half"));

      return `
        <div style="page-break-inside:avoid;border:1px solid #CBD5E1;border-radius:12px;padding:14px;margin-bottom:14px;background:#FFFFFF;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E2E8F0;padding-bottom:8px;margin-bottom:12px;">
            <div>
              <span style="display:inline-block;padding:2px 8px;border-radius:6px;background:#0F172A;color:#FFFFFF;font-size:10px;font-weight:700;text-transform:uppercase;margin-right:8px;">
                ${idx + 1}. ${escapeHtml(b.part)}
              </span>
              <strong style="font-size:15px;color:#0F172A;">${escapeHtml(b.title)}</strong>
            </div>
            <div style="font-size:12px;font-weight:700;color:#059669;">
              ${b.durationMin} min${b.fieldSize ? ` · ${escapeHtml(b.fieldSize)}` : ""}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:14px;align-items:start;">
            <div>${svgMarkup}</div>
            <div style="font-size:12px;line-height:1.5;color:#334155;">
              <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#64748B;margin-bottom:4px;">
                Organisatie &amp; Verloop
              </div>
              <p style="margin:0 0 12px 0;white-space:pre-line;">${escapeHtml(org)}</p>
              ${
                points.length > 0
                  ? `<div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#059669;margin-bottom:4px;">
                      Coachingpunten
                    </div>
                    <ul style="margin:0;padding-left:16px;">
                      ${points.map((pt) => `<li style="margin-bottom:3px;">${escapeHtml(pt)}</li>`).join("")}
                    </ul>`
                  : ""
              }
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8" />
  <title>Trainingsfiche — ${escapeHtml(session.title)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; background: #F8FAFC; margin: 0; padding: 16px; }
    @media print { body { background: #FFFFFF; padding: 0; } .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:14px;display:flex;justify-content:flex-end;gap:8px;">
    <button onclick="window.print()" style="background:#0F172A;color:#FFF;border:none;padding:8px 14px;border-radius:8px;font-weight:700;cursor:pointer;">
      Afdrukken / Opslaan als PDF
    </button>
  </div>
  <div style="background:#090E1A;color:#FFFFFF;padding:16px 20px;border-radius:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
    <div>
      <div style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#34D399;font-weight:700;">CAP Academy · Trainingsfiche</div>
      <h1 style="margin:4px 0 0 0;font-size:20px;">${escapeHtml(session.title)}</h1>
    </div>
    <div style="text-align:right;font-size:12px;color:#CBD5E1;">
      <div><strong>${escapeHtml(displayTeam)}</strong> · Coach ${escapeHtml(coachName)}</div>
      <div>${escapeHtml(session.date)} · Totale duur: <strong>${session.durationMin} min</strong></div>
    </div>
  </div>
  ${themeBadges ? `<div style="margin-bottom:14px;">${themeBadges}</div>` : ""}
  ${blocksHtml}
</body>
</html>`;

  const win = window.open("", "_blank");
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    const safeTeamSlug =
      displayTeam
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "ploeg";
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trainingsfiche-${safeTeamSlug}-${session.date}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export function TrainingBuilder({
  teamId,
  teamName,
  themeCategory,
  coachName,
  trainings,
  editSessionId,
  onClearEditSession,
  onCreateTraining,
  onUpdateTraining,
  onDeleteTraining,
  onOpenAttachment,
}: Props) {
  const [view, setView] = useState<BuilderView>("create");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("Opbouw van achteruit & omschakeling");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedThemeIds, setSelectedThemeIds] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<TrainingBlock[]>(() => createInitialBlocks());
  const [activeBlockIdx, setActiveBlockIdx] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingAttachment, setRemoveExistingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [openingAttachmentKey, setOpeningAttachmentKey] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const displayTeamName = teamName?.trim() || teamId;
  const resolvedThemeCategory = useMemo(
    () => resolveThemeCategory(themeCategory ?? displayTeamName),
    [themeCategory, displayTeamName]
  );
  const categoryThemes = useMemo(
    () => getThemesForCategory(resolvedThemeCategory),
    [resolvedThemeCategory]
  );
  const totalMinutes = useMemo(
    () => blocks.reduce((sum, b) => sum + (Number(b.durationMin) || 0), 0),
    [blocks]
  );

  const editingSession = useMemo(
    () => (editingId ? trainings.find((t) => t.id === editingId) ?? null : null),
    [editingId, trainings]
  );

  const savedAttachment = editingSession?.attachment;

  const safeIdx = Math.min(activeBlockIdx, Math.max(0, blocks.length - 1));
  const currentBlock = blocks[safeIdx];

  const resetAttachmentDraft = () => {
    setSelectedFile(null);
    setRemoveExistingAttachment(false);
    setAttachmentError(null);
  };

  const loadSessionIntoEditor = (session: TrainingSession, mode: "edit" | "duplicate") => {
    const nextBlocks =
      session.blocks.length > 0
        ? cloneBlocks(session.blocks, mode === "duplicate")
        : createInitialBlocks();

    if (mode === "edit") {
      setEditingId(session.id);
      setTitle(session.title);
      setDate(session.date);
    } else {
      setEditingId(null);
      setTitle(`${session.title} (kopie)`);
      setDate(new Date().toISOString().slice(0, 10));
    }

    setSelectedThemeIds([...session.themeIds]);
    setBlocks(nextBlocks);
    setActiveBlockIdx(0);
    resetAttachmentDraft();
    setErrorNotice(null);
    setView("create");
    showNotice(
      mode === "edit"
        ? "Bestaande training geladen om te bewerken"
        : "Kopie klaar — pas aan en sla op als nieuwe training"
    );
  };

  useEffect(() => {
    if (!editSessionId) return;
    const found = trainings.find((t) => t.id === editSessionId);
    if (found) {
      loadSessionIntoEditor(found, "edit");
    }
    onClearEditSession?.();
  }, [editSessionId, trainings, onClearEditSession]);

  useEffect(() => {
    if (editingId && !trainings.some((t) => t.id === editingId)) {
      setEditingId(null);
      resetAttachmentDraft();
    }
  }, [teamId, trainings, editingId]);

  const showNotice = (msg: string) => {
    setErrorNotice(null);
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleStartNew = () => {
    setEditingId(null);
    setTitle("Nieuwe training");
    setDate(new Date().toISOString().slice(0, 10));
    setSelectedThemeIds([]);
    setBlocks(createInitialBlocks());
    setActiveBlockIdx(0);
    resetAttachmentDraft();
    setErrorNotice(null);
    setView("create");
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setAttachmentError(null);
    if (file.size <= 0) {
      setAttachmentError("Het gekozen bestand is leeg.");
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachmentError("Bestand is te groot (max. 10 MB).");
      return;
    }

    const lastDot = file.name.lastIndexOf(".");
    const ext = lastDot > 0 ? file.name.slice(lastDot + 1).toLowerCase() : "";
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setAttachmentError("Gebruik een PDF, PNG, JPG, WEBP of Word-bestand (.doc/.docx).");
      return;
    }

    setSelectedFile(file);
    setRemoveExistingAttachment(false);
  };

  const handleOpenAttachmentClick = async (
    attachment: TrainingAttachment,
    keyId: string
  ) => {
    const targetUrl = attachment.dataUrl;
    if (!targetUrl) {
      setErrorNotice("Er is geen bestand gekoppeld aan deze bijlagenaam.");
      return;
    }

    if (
      targetUrl.startsWith("data:") ||
      targetUrl.startsWith("http://") ||
      targetUrl.startsWith("https://")
    ) {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      return;
    }

    if (!onOpenAttachment) {
      setErrorNotice("Bijlage openen is nog niet gekoppeld in app/page.tsx.");
      return;
    }

    setOpeningAttachmentKey(keyId);
    setErrorNotice(null);
    try {
      await onOpenAttachment(targetUrl, attachment.name || "bijlage");
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "Bijlage openen mislukt."
      );
    } finally {
      setOpeningAttachmentKey(null);
    }
  };

  const updateBlock = (index: number, patch: Partial<TrainingBlock>) => {
    setBlocks((prev) =>
      prev.map((blk, idx) => {
        if (idx !== index) return blk;
        if (patch.organization !== undefined) {
          return {
            ...blk,
            ...patch,
            notes: patch.organization,
            description: patch.organization,
          };
        }
        return { ...blk, ...patch };
      })
    );
  };

  const handleAddBlock = () => {
    const nextPart = PART_OPTIONS[Math.min(blocks.length, PART_OPTIONS.length - 1)];
    const newBlock: TrainingBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      part: nextPart,
      title: `Nieuwe oefening ${blocks.length + 1}`,
      durationMin: 15,
      fieldSize: "25m × 20m",
      organization: "",
      coachingPoints: "",
      notes: "",
      description: "",
      diagram: createEmptyDiagram("half"),
    };
    setBlocks((prev) => [...prev, newBlock]);
    setActiveBlockIdx(blocks.length);
  };

  const handleDuplicateBlock = (index: number) => {
    const source = blocks[index];
    if (!source) return;
    const copy: TrainingBlock = {
      ...cloneBlocks([source], true)[0],
      title: `${source.title} (kopie)`,
    };
    setBlocks((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
    setActiveBlockIdx(index + 1);
  };

  const handleMoveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
    setActiveBlockIdx(target);
  };

  const handleRemoveBlock = (index: number) => {
    if (blocks.length <= 1) return;
    setBlocks((prev) => prev.filter((_, idx) => idx !== index));
    setActiveBlockIdx((prev) => Math.max(0, Math.min(prev, blocks.length - 2)));
  };

  const toggleTheme = (id: string) => {
    setSelectedThemeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveSession = async (forceNewCopy = false) => {
    if (isSaving) return;

    const cleanTitle = title.trim() || `Training ${displayTeamName} (${date})`;
    const cleanBlocks = cloneBlocks(blocks, forceNewCopy);
    const payload = {
      teamId,
      title: forceNewCopy && editingId ? `${cleanTitle} (kopie)` : cleanTitle,
      date,
      durationMin: Math.max(15, totalMinutes),
      themeIds: [...selectedThemeIds],
      blocks: cleanBlocks,
      attachmentFile: selectedFile,
    };

    setIsSaving(true);
    setErrorNotice(null);
    setAttachmentError(null);

    try {
      if (!forceNewCopy && editingId && onUpdateTraining) {
        await onUpdateTraining({
          id: editingId,
          ...payload,
          removeAttachment: removeExistingAttachment && !selectedFile,
        });
        resetAttachmentDraft();
        showNotice("Wijzigingen opgeslagen op deze training");
        return;
      }

      await onCreateTraining(payload);
      setEditingId(null);
      resetAttachmentDraft();
      showNotice("Nieuwe training opgeslagen in bibliotheek");
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "Opslaan van de training is mislukt."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setErrorNotice(null);
    try {
      await onDeleteTraining?.(id);
      setConfirmDeleteId(null);
      if (editingId === id) {
        handleStartNew();
      }
      showNotice("Training verwijderd");
    } catch (err) {
      setErrorNotice(
        err instanceof Error ? err.message : "Verwijderen van de training is mislukt."
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigatie: Bouwen vs. Overzicht */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setView("create")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
              view === "create"
                ? "bg-[#0F172A] dark:bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {editingId ? "Training bewerken" : "Nieuwe training samenstellen"}
          </button>
          <button
            type="button"
            onClick={() => setView("library")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
              view === "library"
                ? "bg-[#0F172A] dark:bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Opgeslagen trainingsfiches ({trainings.length})
          </button>
        </div>

        {view === "create" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                printVisualTrainingSheet(
                  {
                    teamId,
                    title: title.trim() || `Training ${displayTeamName}`,
                    date,
                    durationMin: totalMinutes,
                    themeIds: selectedThemeIds,
                    blocks,
                  },
                  coachName,
                  displayTeamName
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" /> Voorbeeld / Print PDF
            </button>

            {editingId && onUpdateTraining && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSaveSession(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                <Copy className="w-3.5 h-3.5" /> Opslaan als kopie
              </button>
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSaveSession(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {isSaving
                ? "Opslaan..."
                : editingId && onUpdateTraining
                  ? "Wijzigingen opslaan"
                  : "Training opslaan"}
            </button>
          </div>
        )}
      </div>

      {/* Meldingen */}
      {savedNotice && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setErrorNotice(null)}
            className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/50"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* WEERGAVE 1: NIEUWE / BESTAANDE TRAINING SAMENSTELLEN */}
      {view === "create" && (
        <div className="space-y-6">
          {/* Bewerk-banner */}
          {editingSession && (
            <div className="glass-card p-3.5 border-l-4 border-l-amber-500 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <Pencil className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  Je bewerkt momenteel:{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {editingSession.title}
                  </strong>{" "}
                  <span className="text-slate-500">({editingSession.date})</span>
                </span>
              </div>
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <X className="w-3.5 h-3.5" /> Stoppen &amp; nieuwe training starten
              </button>
            </div>
          )}

          {/* Stap 1: Sessiegegevens + VV Thema's + Tijdsbalk + Bijlage */}
          <div className="glass-card p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Titel van de training
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Bijv. Opbouw van achteruit & tegenpressing"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm font-medium"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Datum
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-sm"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Totale duur
                </label>
                <div className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-sm font-bold flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                    <Clock className="w-4 h-4" /> {totalMinutes} min
                  </span>
                  <span className="text-[11px] font-normal text-slate-500">
                    {blocks.length} {blocks.length === 1 ? "oefening" : "oefeningen"}
                  </span>
                </div>
              </div>
            </div>

            {/* Proportionele tijdsbalk */}
            <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 gap-0.5">
              {blocks.map((blk, idx) => {
                const pct =
                  totalMinutes > 0
                    ? (blk.durationMin / totalMinutes) * 100
                    : 100 / Math.max(1, blocks.length);
                const style = getPartStyle(blk.part);
                return (
                  <button
                    key={blk.id}
                    type="button"
                    title={`${blk.part}: ${blk.title} (${blk.durationMin}m)`}
                    onClick={() => setActiveBlockIdx(idx)}
                    style={{ width: `${Math.max(8, pct)}%` }}
                    className={`h-full transition-opacity ${style.bar} ${
                      idx === safeIdx ? "opacity-100" : "opacity-55 hover:opacity-85"
                    }`}
                  />
                );
              })}
            </div>

            {/* Officiële VV / RBFA Thema's */}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                Koppel Voetbal Vlaanderen / RBFA-thema&apos;s ({displayTeamName} · leerlijn{" "}
                {resolvedThemeCategory})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categoryThemes.map((th) => {
                  const active = selectedThemeIds.includes(th.id);
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => toggleTheme(th.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                        active
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400"
                      }`}
                    >
                      <span className="font-bold mr-1">[{th.phase}]</span>
                      {th.title}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bijlage (Supabase Storage) */}
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 text-xs">
                  <Paperclip className="w-4 h-4 text-[#10B981] shrink-0" />
                  <div className="min-w-0">
                    {selectedFile ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {selectedFile.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                          Nieuw · {formatFileSize(selectedFile.size)}
                        </span>
                      </div>
                    ) : savedAttachment && !removeExistingAttachment ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {savedAttachment.name || "Bijlage"}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Opgeslagen bijlage
                        </span>
                      </div>
                    ) : savedAttachment && removeExistingAttachment ? (
                      <span className="text-amber-700 dark:text-amber-400 font-medium">
                        Bijlage &ldquo;{savedAttachment.name || "Bijlage"}&rdquo; wordt verwijderd zodra je opslaat.
                      </span>
                    ) : (
                      <span className="text-slate-600 dark:text-slate-400">
                        Optioneel: voeg een eigen PDF, afbeelding of Word-fiche toe (max. 10 MB).
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!selectedFile && savedAttachment && !removeExistingAttachment && (
                    <>
                      <button
                        type="button"
                        disabled={openingAttachmentKey === "editor" || !savedAttachment.dataUrl}
                        onClick={() => handleOpenAttachmentClick(savedAttachment, "editor")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold hover:border-emerald-400 disabled:opacity-50"
                      >
                        {openingAttachmentKey === "editor" ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ExternalLink className="w-3 h-3" />
                        )}
                        Openen
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoveExistingAttachment(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-[11px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3 h-3" /> Verwijderen
                      </button>
                    </>
                  )}

                  {!selectedFile && savedAttachment && removeExistingAttachment && (
                    <button
                      type="button"
                      onClick={() => setRemoveExistingAttachment(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                    >
                      Ongedaan maken
                    </button>
                  )}

                  {selectedFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setAttachmentError(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <X className="w-3 h-3" /> Wissen
                    </button>
                  )}

                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-[11px] font-semibold cursor-pointer transition">
                    <Upload className="w-3 h-3" />
                    {selectedFile || (savedAttachment && !removeExistingAttachment)
                      ? "Vervangen"
                      : "Bestand kiezen"}
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {attachmentError && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  {attachmentError}
                </p>
              )}

              {editingId && savedAttachment && !selectedFile && !removeExistingAttachment && (
                <p className="text-[11px] text-slate-500">
                  Tip: kies je voor <strong>Opslaan als kopie</strong>, dan wordt de bestaande bijlage niet automatisch gedupliceerd.
                </p>
              )}
            </div>
          </div>

          {/* Stap 2: Oefening-selector + Interactieve Editor */}
          <div className="glass-card overflow-hidden">
            {/* Oefening-tabs */}
            <div className="p-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap items-center gap-2">
              {blocks.map((blk, idx) => {
                const active = idx === safeIdx;
                const style = getPartStyle(blk.part);
                return (
                  <button
                    key={blk.id}
                    type="button"
                    onClick={() => setActiveBlockIdx(idx)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      active
                        ? "bg-white dark:bg-slate-900 border-[#10B981] text-slate-900 dark:text-white shadow-sm"
                        : "bg-transparent border-transparent text-slate-500 hover:bg-white/60 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${style.badge}`}
                    >
                      {idx + 1}. {blk.part}
                    </span>
                    <span className="max-w-[140px] truncate">{blk.title}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {blk.durationMin}m
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleAddBlock}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition"
              >
                <Plus className="w-3.5 h-3.5" /> Oefening toevoegen
              </button>
            </div>

            {/* Editor body: Links tekenbord, Rechts oefening-details */}
            {currentBlock && (
              <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7">
                  <PitchDesigner
                    key={currentBlock.id}
                    value={currentBlock.diagram ?? createEmptyDiagram("half")}
                    onChange={(nextDiagram: PitchDiagramData) =>
                      updateBlock(safeIdx, { diagram: nextDiagram })
                    }
                  />
                </div>

                <div className="xl:col-span-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-sm">
                      Oefening {safeIdx + 1} invullen
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveBlock(safeIdx, -1)}
                        disabled={safeIdx === 0}
                        title="Naar links verplaatsen"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveBlock(safeIdx, 1)}
                        disabled={safeIdx === blocks.length - 1}
                        title="Naar rechts verplaatsen"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateBlock(safeIdx)}
                        title="Oefening dupliceren"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" /> Kopie
                      </button>
                      {blocks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveBlock(safeIdx)}
                          title="Oefening verwijderen"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Trainingsdeel
                      </label>
                      <select
                        value={currentBlock.part}
                        onChange={(e) => updateBlock(safeIdx, { part: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      >
                        {PART_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Duur (minuten)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={5}
                          max={90}
                          value={currentBlock.durationMin}
                          onChange={(e) =>
                            updateBlock(safeIdx, {
                              durationMin: Math.max(5, Number(e.target.value) || 5),
                            })
                          }
                          className="w-20 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs font-bold text-center"
                        />
                        {[15, 20, 25].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => updateBlock(safeIdx, { durationMin: m })}
                            className={`px-2 py-2 rounded-lg text-[11px] font-semibold border ${
                              currentBlock.durationMin === m
                                ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-700 dark:text-emerald-300"
                                : "border-slate-200 dark:border-slate-700 text-slate-500"
                            }`}
                          >
                            {m}m
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Naam van de oefening
                    </label>
                    <input
                      type="text"
                      value={currentBlock.title}
                      onChange={(e) => updateBlock(safeIdx, { title: e.target.value })}
                      placeholder="Bijv. Positiespel 4v4 + 2"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Veldafmeting &amp; aantallen
                    </label>
                    <input
                      type="text"
                      value={currentBlock.fieldSize ?? ""}
                      onChange={(e) => updateBlock(safeIdx, { fieldSize: e.target.value })}
                      placeholder="Bijv. 30m × 22m · 4v4 + 2 neutraal · 4 minidoeltjes"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Organisatie &amp; spelregels
                    </label>
                    <textarea
                      rows={3}
                      value={
                        currentBlock.organization ??
                        currentBlock.description ??
                        currentBlock.notes ??
                        ""
                      }
                      onChange={(e) =>
                        updateBlock(safeIdx, { organization: e.target.value })
                      }
                      placeholder="Korte uitleg hoe de oefening verloopt, puntentelling en doordraaien..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Coachingpunten (één punt per regel)
                    </label>
                    <textarea
                      rows={3}
                      value={currentBlock.coachingPoints ?? ""}
                      onChange={(e) =>
                        updateBlock(safeIdx, { coachingPoints: e.target.value })
                      }
                      placeholder={
                        "Open aannemen naar voren\nScannen over schouder\nSnel omschakelen bij balverlies"
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-xs leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Stap 3: Live Overzicht per Oefening */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">
                Live overzicht per oefening ({blocks.length} blokken · {totalMinutes} min)
              </h2>
              <span className="text-xs text-slate-500">
                Klik op een kaart om die oefening te bewerken
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {blocks.map((blk, idx) => {
                const style = getPartStyle(blk.part);
                const points = (blk.coachingPoints ?? "")
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean);
                const org = blk.organization || blk.description || blk.notes || "";

                return (
                  <div
                    key={blk.id}
                    onClick={() => setActiveBlockIdx(idx)}
                    className={`glass-card p-4 cursor-pointer transition border ${
                      idx === safeIdx
                        ? "ring-2 ring-[#10B981]/50 border-[#10B981]"
                        : "hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${style.badge}`}
                        >
                          {idx + 1}. {blk.part}
                        </span>
                        <h3 className="font-bold text-sm truncate">{blk.title}</h3>
                      </div>
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                        {blk.durationMin} min
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                      <div className="sm:col-span-6">
                        <PitchPreview diagram={blk.diagram ?? createEmptyDiagram("half")} />
                      </div>
                      <div className="sm:col-span-6 space-y-2 text-xs">
                        {blk.fieldSize && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                            <MapPin className="w-3 h-3 text-[#10B981]" />
                            {blk.fieldSize}
                          </div>
                        )}
                        {org && (
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                            {org}
                          </p>
                        )}
                        {points.length > 0 && (
                          <ul className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                            {points.slice(0, 3).map((pt, pIdx) => (
                              <li key={pIdx} className="flex items-start gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] mt-1.5 shrink-0" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* WEERGAVE 2: OPGESLAGEN TRAININGSFICHES */}
      {view === "library" && (
        <div className="space-y-4">
          {trainings.length === 0 ? (
            <div className="glass-card p-8 text-center space-y-3">
              <p className="text-sm text-slate-500">
                Nog geen trainingen opgeslagen voor {displayTeamName}.
              </p>
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> Eerste training aanmaken
              </button>
            </div>
          ) : (
            trainings.map((session) => {
              const sessionThemes = RBFA_THEMES.filter((t) =>
                session.themeIds.includes(t.id)
              );
              const confirming = confirmDeleteId === session.id;
              const isOpening = openingAttachmentKey === session.id;
              const sessionAttachment = session.attachment;

              return (
                <div key={session.id} className="glass-card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-base">{session.title}</h3>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {session.date}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          {session.durationMin} min · {session.blocks.length} oefeningen
                        </span>
                      </div>
                      {sessionThemes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {sessionThemes.map((th) => (
                            <span
                              key={th.id}
                              className="px-2 py-0.5 rounded bg-emerald-50/70 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-semibold"
                            >
                              [{th.phase}] {th.title}
                            </span>
                          ))}
                        </div>
                      )}
                      {sessionAttachment && (
                        <div>
                          <button
                            type="button"
                            disabled={isOpening || !sessionAttachment.dataUrl}
                            onClick={() =>
                              handleOpenAttachmentClick(sessionAttachment, session.id)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-400 transition disabled:opacity-50"
                          >
                            {isOpening ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                            <span>{sessionAttachment.name || "Bijlage"}</span>
                            {sessionAttachment.dataUrl && (
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {onUpdateTraining && (
                        <button
                          type="button"
                          onClick={() => loadSessionIntoEditor(session, "edit")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-emerald-400 transition"
                        >
                          <Pencil className="w-3.5 h-3.5 text-emerald-600" /> Bewerken
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => loadSessionIntoEditor(session, "duplicate")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-slate-400 transition"
                      >
                        <Copy className="w-3.5 h-3.5" /> Dupliceren
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          printVisualTrainingSheet(session, coachName, displayTeamName)
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F172A] dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold transition"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print / PDF
                      </button>

                      {onDeleteTraining &&
                        (confirming ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(session.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                            >
                              Zeker wissen?
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            >
                              Annuleer
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(session.id)}
                            title="Training verwijderen"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {session.blocks.map((blk, idx) => {
                      const style = getPartStyle(blk.part);
                      const org =
                        blk.organization || blk.description || blk.notes || "";
                      return (
                        <div
                          key={blk.id}
                          className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${style.badge}`}
                            >
                              {idx + 1}. {blk.part}
                            </span>
                            <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                              {blk.durationMin}m
                            </span>
                          </div>
                          <div className="font-semibold text-xs">{blk.title}</div>
                          {blk.diagram && <PitchPreview diagram={blk.diagram} />}
                          {blk.fieldSize && (
                            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              {blk.fieldSize}
                            </div>
                          )}
                          {org && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                              {org}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
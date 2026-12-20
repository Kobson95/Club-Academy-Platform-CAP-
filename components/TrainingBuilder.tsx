"use client";

import { useState } from "react";
import { Download, FileUp, Plus, Sparkles, Trash2 } from "lucide-react";
import { getThemesForCategory, RBFA_THEMES } from "@/lib/rbfaThemes";
import { exportTrainingSheet } from "@/lib/store";
import { AgeGroup, TrainingAttachment, TrainingBlock, TrainingSession } from "@/lib/types";

interface Props {
  teamId: AgeGroup;
  coachName: string;
  trainings: TrainingSession[];
  onCreateTraining: (input: {
    teamId: AgeGroup;
    title: string;
    date: string;
    durationMin: number;
    themeIds: string[];
    blocks: TrainingBlock[];
    attachment?: TrainingAttachment;
  }) => void;
}

export function TrainingBuilder({ teamId, coachName, trainings, onCreateTraining }: Props) {
  const categoryThemes = getThemesForCategory(teamId);

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedThemes, setSelectedThemes] = useState<string[]>(() =>
    categoryThemes[0] ? [categoryThemes[0].id] : []
  );
  const [attachment, setAttachment] = useState<TrainingAttachment | undefined>(undefined);
  const [blocks, setBlocks] = useState<TrainingBlock[]>([
    {
      id: "b1",
      part: "Opwarming",
      title: "Balgewenning & korte combinaties",
      durationMin: 15,
      coachingPoints: "Kwaliteit van eerste balaanname en tempo.",
    },
    {
      id: "b2",
      part: "Kern 1",
      title: "Positiespel met thema-accent",
      durationMin: 25,
      coachingPoints: "Hoek maken, scannen voor balbezit.",
    },
    {
      id: "b3",
      part: "Wedstrijdvorm",
      title: "Partijspel met scoringsbonus op thema",
      durationMin: 30,
      coachingPoints: "Directe omschakeling toepassen.",
    },
  ]);

  const toggleTheme = (id: string) => {
    setSelectedThemes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        dataUrl: typeof reader.result === "string" ? reader.result : "",
      });
    };
    reader.readAsDataURL(file);
  };

  const totalDuration = blocks.reduce((acc, b) => acc + b.durationMin, 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateTraining({
      teamId,
      title: title.trim() || `Training ${teamId} (${date})`,
      date,
      durationMin: totalDuration,
      themeIds: selectedThemes,
      blocks,
      attachment,
    });
    setTitle("");
    setAttachment(undefined);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      {/* Linker kolom: Builder */}
      <form
        onSubmit={handleSave}
        className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-sm"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Nieuwe training samenstellen</h2>
            <p className="text-xs text-slate-500">Kies officiële VV/RBFA-thema&apos;s, bouw blokken of upload je eigen fiche.</p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            {totalDuration} min
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Titel (bijv. Opbouw tegen hoge druk)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </div>

        {/* VV / RBFA Thema selector */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
            Voetbal Vlaanderen / RBFA Thema&apos;s ({teamId})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {categoryThemes.map((t) => {
              const active = selectedThemes.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTheme(t.id)}
                  className={`p-3 rounded-xl border text-left transition ${
                    active
                      ? "bg-[#10B981]/10 border-[#10B981] text-slate-900 dark:text-white"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#0F172A] text-white dark:bg-slate-700">
                      {t.phase}
                    </span>
                    <span className="text-xs font-semibold">{t.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{t.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Trainingsblokken */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Trainingsopbouw
            </span>
            <button
              type="button"
              onClick={() =>
                setBlocks((prev) => [
                  ...prev,
                  {
                    id: `b-${Date.now()}`,
                    part: "Kern 2",
                    title: "Nieuwe oefenvorm",
                    durationMin: 15,
                    coachingPoints: "",
                  },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> Blok toevoegen
            </button>
          </div>

          {blocks.map((b, idx) => (
            <div
              key={b.id}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={b.part}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, part: e.target.value as TrainingBlock["part"] } : item
                      )
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <option value="Opwarming">Opwarming</option>
                  <option value="Kern 1">Kern 1</option>
                  <option value="Kern 2">Kern 2</option>
                  <option value="Wedstrijdvorm">Wedstrijdvorm</option>
                </select>
                <input
                  type="text"
                  value={b.title}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                    )
                  }
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={b.durationMin}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, durationMin: Number(e.target.value) } : item
                      )
                    )
                  }
                  className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-center font-semibold"
                />
                {blocks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setBlocks((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <input
                type="text"
                placeholder="Coachingpunten..."
                value={b.coachingPoints}
                onChange={(e) =>
                  setBlocks((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, coachingPoints: e.target.value } : item
                    )
                  )
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
          ))}
        </div>

        {/* Upload eigen bestand */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
          <div className="flex items-center gap-2.5 text-xs">
            <FileUp className="w-4 h-4 text-[#10B981]" />
            <span>
              {attachment ? (
                <strong>Bijlage: {attachment.fileName}</strong>
              ) : (
                "Optioneel: upload eigen PDF / afbeelding / Word-fiche"
              )}
            </span>
          </div>
          <label className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-semibold cursor-pointer">
            Bestand kiezen
            <input type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-[#0F172A] font-bold text-sm transition"
        >
          Training opslaan in bibliotheek
        </button>
      </form>

      {/* Rechter kolom: Bibliotheek + Exporteren */}
      <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold">Opgeslagen trainingen ({trainings.length})</h2>
          <p className="text-xs text-slate-500">Download een printklare fiche voor op het veld.</p>
        </div>

        <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
          {trainings.map((tr) => {
            const themes = RBFA_THEMES.filter((t) => tr.themeIds.includes(t.id));
            return (
              <div
                key={tr.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 hover:border-[#10B981]/60 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{tr.title}</div>
                    <div className="text-xs text-slate-500">
                      {tr.date} · {tr.durationMin} min · {tr.blocks.length} blokken
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => exportTrainingSheet(tr, coachName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 text-xs font-semibold shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {themes.map((th) => (
                    <span
                      key={th.id}
                      className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    >
                      [{th.phase}] {th.title}
                    </span>
                  ))}
                </div>

                {tr.attachment && (
                  <div className="text-[11px] text-slate-500">
                    Bijlage: <span className="font-medium">{tr.attachment.fileName}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

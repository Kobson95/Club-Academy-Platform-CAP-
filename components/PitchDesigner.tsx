"use client";

import { useId, useRef, useState } from "react";
import {
  MousePointer2,
  RotateCw,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";

export type PitchType = "half" | "full" | "blank";

export type PitchItemKind =
  | "player_yellow"
  | "player_blue"
  | "player_red"
  | "player_green"
  | "player_gk"
  | "cone"
  | "ball"
  | "mini_goal"
  | "big_goal";

export type PitchArrowKind = "pass" | "run" | "dribble";

export interface PitchItem {
  id: string;
  kind: PitchItemKind;
  x: number;
  y: number;
  label?: string;
  rotation?: number;
}

export interface PitchArrow {
  id: string;
  kind: PitchArrowKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PitchZone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface PitchDiagramData {
  pitchType: PitchType;
  items: PitchItem[];
  arrows: PitchArrow[];
  zones: PitchZone[];
}

export function createEmptyDiagram(pitchType: PitchType = "half"): PitchDiagramData {
  return { pitchType, items: [], arrows: [], zones: [] };
}

type ToolMode =
  | "select"
  | PitchItemKind
  | "arrow_pass"
  | "arrow_run"
  | "arrow_dribble"
  | "zone";

const VIEW_W = 800;
const VIEW_H = 500;

const PLAYER_STYLE: Record<
  "player_yellow" | "player_blue" | "player_red" | "player_green" | "player_gk",
  { fill: string; stroke: string; text: string; short: string; name: string }
> = {
  player_yellow: { fill: "#FACC15", stroke: "#854D0E", text: "#1E293B", short: "G", name: "Geel" },
  player_blue: { fill: "#2563EB", stroke: "#1E3A8A", text: "#FFFFFF", short: "B", name: "Blauw" },
  player_red: { fill: "#EF4444", stroke: "#991B1B", text: "#FFFFFF", short: "R", name: "Rood" },
  player_green: { fill: "#10B981", stroke: "#065F46", text: "#FFFFFF", short: "Gr", name: "Groen" },
  player_gk: { fill: "#F97316", stroke: "#7C2D12", text: "#FFFFFF", short: "GK", name: "Keeper" },
};

const PRESET_TEMPLATES: Array<{ id: string; label: string; data: PitchDiagramData }> = [
  {
    id: "rondo",
    label: "Rondo 5v2",
    data: {
      pitchType: "blank",
      zones: [{ id: "z1", x: 240, y: 110, w: 320, h: 280, color: "#FFFFFF" }],
      items: [
        { id: "c1", kind: "cone", x: 240, y: 110 },
        { id: "c2", kind: "cone", x: 560, y: 110 },
        { id: "c3", kind: "cone", x: 240, y: 390 },
        { id: "c4", kind: "cone", x: 560, y: 390 },
        { id: "p1", kind: "player_yellow", x: 400, y: 105, label: "1" },
        { id: "p2", kind: "player_yellow", x: 565, y: 205, label: "2" },
        { id: "p3", kind: "player_yellow", x: 495, y: 392, label: "3" },
        { id: "p4", kind: "player_yellow", x: 305, y: 392, label: "4" },
        { id: "p5", kind: "player_yellow", x: 235, y: 205, label: "5" },
        { id: "d1", kind: "player_blue", x: 365, y: 235, label: "1" },
        { id: "d2", kind: "player_blue", x: 445, y: 270, label: "2" },
        { id: "b1", kind: "ball", x: 422, y: 122 },
      ],
      arrows: [
        { id: "a1", kind: "pass", x1: 422, y1: 122, x2: 545, y2: 196 },
        { id: "a2", kind: "run", x1: 375, y1: 225, x2: 475, y2: 195 },
      ],
    },
  },
  {
    id: "positiespel",
    label: "Positiespel 4v4+2",
    data: {
      pitchType: "half",
      zones: [{ id: "z1", x: 180, y: 95, w: 440, h: 310, color: "#FACC15" }],
      items: [
        { id: "g1", kind: "mini_goal", x: 140, y: 180, rotation: 90 },
        { id: "g2", kind: "mini_goal", x: 140, y: 320, rotation: 90 },
        { id: "g3", kind: "mini_goal", x: 660, y: 180, rotation: 270 },
        { id: "g4", kind: "mini_goal", x: 660, y: 320, rotation: 270 },
        { id: "n1", kind: "player_red", x: 195, y: 250, label: "J" },
        { id: "n2", kind: "player_red", x: 605, y: 250, label: "J" },
        { id: "y1", kind: "player_yellow", x: 310, y: 155, label: "1" },
        { id: "y2", kind: "player_yellow", x: 445, y: 165, label: "2" },
        { id: "y3", kind: "player_yellow", x: 330, y: 335, label: "3" },
        { id: "y4", kind: "player_yellow", x: 480, y: 315, label: "4" },
        { id: "b1", kind: "player_blue", x: 365, y: 215, label: "1" },
        { id: "b2", kind: "player_blue", x: 485, y: 225, label: "2" },
        { id: "b3", kind: "player_blue", x: 390, y: 295, label: "3" },
        { id: "b4", kind: "player_blue", x: 275, y: 255, label: "4" },
        { id: "bl1", kind: "ball", x: 215, y: 245 },
      ],
      arrows: [
        { id: "a1", kind: "pass", x1: 218, y1: 240, x2: 298, y2: 168 },
        { id: "a2", kind: "pass", x1: 326, y1: 158, x2: 428, y2: 164 },
        { id: "a3", kind: "run", x1: 480, y1: 300, x2: 530, y2: 235 },
      ],
    },
  },
  {
    id: "opbouw",
    label: "Opbouw & Afwerking",
    data: {
      pitchType: "half",
      zones: [],
      items: [
        { id: "gk", kind: "player_gk", x: 400, y: 72, label: "GK" },
        { id: "y1", kind: "player_yellow", x: 260, y: 175, label: "3" },
        { id: "y2", kind: "player_yellow", x: 540, y: 175, label: "4" },
        { id: "y3", kind: "player_yellow", x: 400, y: 245, label: "6" },
        { id: "y4", kind: "player_yellow", x: 210, y: 335, label: "11" },
        { id: "y5", kind: "player_yellow", x: 590, y: 335, label: "7" },
        { id: "b1", kind: "player_blue", x: 350, y: 175, label: "9" },
        { id: "b2", kind: "player_blue", x: 455, y: 195, label: "10" },
        { id: "g1", kind: "mini_goal", x: 220, y: 458, rotation: 0 },
        { id: "g2", kind: "mini_goal", x: 580, y: 458, rotation: 0 },
        { id: "bl", kind: "ball", x: 420, y: 82 },
      ],
      arrows: [
        { id: "a1", kind: "pass", x1: 414, y1: 90, x2: 276, y2: 168 },
        { id: "a2", kind: "dribble", x1: 256, y1: 194, x2: 235, y2: 278 },
        { id: "a3", kind: "pass", x1: 242, y1: 286, x2: 384, y2: 252 },
        { id: "a4", kind: "run", x1: 585, y1: 320, x2: 565, y2: 415 },
      ],
    },
  },
];

function buildDribblePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 12) return `M ${x1} ${y1} L ${x2} ${y2}`;

  const steps = Math.max(4, Math.floor(dist / 16));
  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;
  const amp = 5.5;

  let d = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const prevT = (i - 0.5) / steps;
    const sign = i % 2 === 0 ? 1 : -1;
    const cx = x1 + dx * prevT + px * amp * sign;
    const cy = y1 + dy * prevT + py * amp * sign;
    const ex = x1 + dx * t;
    const ey = y1 + dy * t;
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }
  return d;
}

function PitchFieldLines({ pitchType }: { pitchType: PitchType }) {
  const stripes = Array.from({ length: 10 }, (_, idx) => idx);
  return (
    <g>
      <rect x={0} y={0} width={VIEW_W} height={VIEW_H} fill="#2E7D32" />
      {stripes.map((i) => (
        <rect
          key={i}
          x={i * (VIEW_W / 10)}
          y={0}
          width={VIEW_W / 10}
          height={VIEW_H}
          fill={i % 2 === 0 ? "#2E7D32" : "#348938"}
        />
      ))}

      {/* Buitenlijn */}
      <rect
        x={28}
        y={24}
        width={VIEW_W - 56}
        height={VIEW_H - 48}
        fill="none"
        stroke="rgba(255,255,255,0.88)"
        strokeWidth={2.5}
      />

      {pitchType === "half" && (
        <g stroke="rgba(255,255,255,0.88)" strokeWidth={2.5} fill="none">
          {/* Strafschopgebied bovenaan */}
          <rect x={210} y={24} width={380} height={155} />
          <rect x={305} y={24} width={190} height={58} />
          <rect x={355} y={12} width={90} height={12} fill="rgba(255,255,255,0.18)" />
          <circle cx={400} cy={130} r={3.5} fill="#FFFFFF" />
          <path d="M 332 179 A 76 76 0 0 0 468 179" />
          {/* Middenboog onderaan */}
          <path d="M 315 476 A 85 85 0 0 1 485 476" />
          <circle cx={400} cy={476} r={3.5} fill="#FFFFFF" />
        </g>
      )}

      {pitchType === "full" && (
        <g stroke="rgba(255,255,255,0.88)" strokeWidth={2.5} fill="none">
          <line x1={400} y1={24} x2={400} y2={476} />
          <circle cx={400} cy={250} r={66} />
          <circle cx={400} cy={250} r={3.5} fill="#FFFFFF" />
          {/* Links */}
          <rect x={28} y={115} width={118} height={270} />
          <rect x={28} y={185} width={44} height={130} />
          <rect x={16} y={215} width={12} height={70} fill="rgba(255,255,255,0.18)" />
          <circle cx={112} cy={250} r={3} fill="#FFFFFF" />
          <path d="M 146 196 A 62 62 0 0 1 146 304" />
          {/* Rechts */}
          <rect x={654} y={115} width={118} height={270} />
          <rect x={728} y={185} width={44} height={130} />
          <rect x={772} y={215} width={12} height={70} fill="rgba(255,255,255,0.18)" />
          <circle cx={688} cy={250} r={3} fill="#FFFFFF" />
          <path d="M 654 196 A 62 62 0 0 0 654 304" />
        </g>
      )}
    </g>
  );
}

function PitchElementGlyph({
  item,
  selected,
}: {
  item: PitchItem;
  selected?: boolean;
}) {
  if (
    item.kind === "player_yellow" ||
    item.kind === "player_blue" ||
    item.kind === "player_red" ||
    item.kind === "player_green" ||
    item.kind === "player_gk"
  ) {
    const st = PLAYER_STYLE[item.kind];
    return (
      <g transform={`translate(${item.x}, ${item.y})`}>
        {selected && (
          <circle r={22} fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeDasharray="4 3" />
        )}
        <circle r={16} fill="rgba(0,0,0,0.22)" cy={3} />
        <circle r={16} fill={st.fill} stroke={st.stroke} strokeWidth={2.5} />
        <text
          y={4.5}
          textAnchor="middle"
          fontSize={12}
          fontWeight={800}
          fontFamily="system-ui, sans-serif"
          fill={st.text}
        >
          {item.label || st.short}
        </text>
      </g>
    );
  }

  if (item.kind === "cone") {
    return (
      <g transform={`translate(${item.x}, ${item.y})`}>
        {selected && (
          <circle r={16} fill="none" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="4 3" />
        )}
        <polygon points="0,-10 10,8 -10,8" fill="#FB923C" stroke="#7C2D12" strokeWidth={1.8} />
        <line x1={-5} y1={1} x2={5} y2={1} stroke="#FFFFFF" strokeWidth={1.8} />
      </g>
    );
  }

  if (item.kind === "ball") {
    return (
      <g transform={`translate(${item.x}, ${item.y})`}>
        {selected && (
          <circle r={14} fill="none" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="3 3" />
        )}
        <circle r={8.5} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.8} />
        <polygon points="0,-4 3.5,-1 2,3 -2,3 -3.5,-1" fill="#0F172A" />
      </g>
    );
  }

  if (item.kind === "mini_goal") {
    return (
      <g transform={`translate(${item.x}, ${item.y}) rotate(${item.rotation ?? 0})`}>
        {selected && (
          <rect
            x={-28}
            y={-15}
            width={56}
            height={30}
            rx={4}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}
        <rect
          x={-22}
          y={-9}
          width={44}
          height={18}
          fill="rgba(255,255,255,0.22)"
          stroke="#FFFFFF"
          strokeWidth={2.5}
          rx={2}
        />
        <line x1={-22} y1={9} x2={22} y2={9} stroke="#0F172A" strokeWidth={2} strokeDasharray="4 3" />
      </g>
    );
  }

  // big_goal
  return (
    <g transform={`translate(${item.x}, ${item.y}) rotate(${item.rotation ?? 0})`}>
      {selected && (
        <rect
          x={-52}
          y={-18}
          width={104}
          height={36}
          rx={4}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      )}
      <rect
        x={-45}
        y={-11}
        width={90}
        height={22}
        fill="rgba(255,255,255,0.24)"
        stroke="#FFFFFF"
        strokeWidth={3}
        rx={2}
      />
      <line x1={-45} y1={11} x2={45} y2={11} stroke="#0F172A" strokeWidth={2.5} strokeDasharray="5 4" />
    </g>
  );
}

/** Read-only weergave voor in het trainingsoverzicht */
export function PitchPreview({
  diagram,
  className = "",
}: {
  diagram: PitchDiagramData;
  className?: string;
}) {
  const rawId = useId().replace(/:/g, "");
  const arrowId = `cap-arr-${rawId}`;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={`w-full h-auto rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 block ${className}`}
    >
      <defs>
        <marker
          id={arrowId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#FFFFFF" />
        </marker>
      </defs>

      <PitchFieldLines pitchType={diagram.pitchType} />

      {diagram.zones.map((z) => (
        <rect
          key={z.id}
          x={z.x}
          y={z.y}
          width={z.w}
          height={z.h}
          fill={z.color}
          fillOpacity={0.14}
          stroke={z.color}
          strokeOpacity={0.8}
          strokeWidth={2}
          strokeDasharray="6 4"
          rx={6}
        />
      ))}

      {diagram.arrows.map((a) =>
        a.kind === "dribble" ? (
          <path
            key={a.id}
            d={buildDribblePath(a.x1, a.y1, a.x2, a.y2)}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3}
            markerEnd={`url(#${arrowId})`}
          />
        ) : (
          <line
            key={a.id}
            x1={a.x1}
            y1={a.y1}
            x2={a.x2}
            y2={a.y2}
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeDasharray={a.kind === "run" ? "8 6" : undefined}
            markerEnd={`url(#${arrowId})`}
          />
        )
      )}

      {diagram.items.map((item) => (
        <PitchElementGlyph key={item.id} item={item} />
      ))}
    </svg>
  );
}

/** Exporteert een diagram naar een zuivere SVG-string voor printbare PDF-fiches */
export function renderDiagramToSvgString(diagram: PitchDiagramData): string {
  const stripes = Array.from({ length: 10 }, (_, i) => {
    const fill = i % 2 === 0 ? "#2E7D32" : "#348938";
    return `<rect x="${i * 80}" y="0" width="80" height="500" fill="${fill}" />`;
  }).join("");

  let lines = `<rect x="28" y="24" width="744" height="452" fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="2.5" />`;
  if (diagram.pitchType === "half") {
    lines += `<g stroke="rgba(255,255,255,0.88)" stroke-width="2.5" fill="none">
      <rect x="210" y="24" width="380" height="155" />
      <rect x="305" y="24" width="190" height="58" />
      <rect x="355" y="12" width="90" height="12" fill="rgba(255,255,255,0.18)" />
      <circle cx="400" cy="130" r="3.5" fill="#FFFFFF" />
      <path d="M 332 179 A 76 76 0 0 0 468 179" />
      <path d="M 315 476 A 85 85 0 0 1 485 476" />
    </g>`;
  } else if (diagram.pitchType === "full") {
    lines += `<g stroke="rgba(255,255,255,0.88)" stroke-width="2.5" fill="none">
      <line x1="400" y1="24" x2="400" y2="476" />
      <circle cx="400" cy="250" r="66" />
      <rect x="28" y="115" width="118" height="270" />
      <rect x="28" y="185" width="44" height="130" />
      <rect x="654" y="115" width="118" height="270" />
      <rect x="728" y="185" width="44" height="130" />
    </g>`;
  }

  const zones = diagram.zones
    .map(
      (z) =>
        `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="${z.color}" fill-opacity="0.14" stroke="${z.color}" stroke-width="2" stroke-dasharray="6 4" rx="6" />`
    )
    .join("");

  const arrows = diagram.arrows
    .map((a) =>
      a.kind === "dribble"
        ? `<path d="${buildDribblePath(a.x1, a.y1, a.x2, a.y2)}" fill="none" stroke="#FFFFFF" stroke-width="3" marker-end="url(#capArrow)" />`
        : `<line x1="${a.x1}" y1="${a.y1}" x2="${a.x2}" y2="${a.y2}" stroke="#FFFFFF" stroke-width="3" ${
            a.kind === "run" ? 'stroke-dasharray="8 6"' : ""
          } marker-end="url(#capArrow)" />`
    )
    .join("");

  const items = diagram.items
    .map((item) => {
      if (item.kind.startsWith("player_")) {
        const st = PLAYER_STYLE[item.kind as keyof typeof PLAYER_STYLE];
        return `<g transform="translate(${item.x},${item.y})">
          <circle r="16" fill="${st.fill}" stroke="${st.stroke}" stroke-width="2.5" />
          <text y="4.5" text-anchor="middle" font-size="12" font-weight="800" font-family="system-ui,sans-serif" fill="${st.text}">${item.label || st.short}</text>
        </g>`;
      }
      if (item.kind === "cone") {
        return `<g transform="translate(${item.x},${item.y})"><polygon points="0,-10 10,8 -10,8" fill="#FB923C" stroke="#7C2D12" stroke-width="1.8" /></g>`;
      }
      if (item.kind === "ball") {
        return `<g transform="translate(${item.x},${item.y})"><circle r="8.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.8" /><circle r="3" fill="#0F172A" /></g>`;
      }
      if (item.kind === "mini_goal") {
        return `<g transform="translate(${item.x},${item.y}) rotate(${item.rotation ?? 0})"><rect x="-22" y="-9" width="44" height="18" fill="rgba(255,255,255,0.22)" stroke="#FFFFFF" stroke-width="2.5" rx="2" /></g>`;
      }
      return `<g transform="translate(${item.x},${item.y}) rotate(${item.rotation ?? 0})"><rect x="-45" y="-11" width="90" height="22" fill="rgba(255,255,255,0.24)" stroke="#FFFFFF" stroke-width="3" rx="2" /></g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" style="width:100%;height:auto;border-radius:10px;display:block">
    <defs><marker id="capArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#FFFFFF" /></marker></defs>
    ${stripes}${lines}${zones}${arrows}${items}
  </svg>`;
}

interface DesignerProps {
  value: PitchDiagramData;
  onChange: (next: PitchDiagramData) => void;
}

export function PitchDesigner({ value, onChange }: DesignerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const rawId = useId().replace(/:/g, "");
  const arrowId = `cap-edit-arr-${rawId}`;

  const [tool, setTool] = useState<ToolMode>("player_yellow");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<PitchDiagramData[]>([]);
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [draftArrow, setDraftArrow] = useState<{
    kind: PitchArrowKind;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [draftZone, setDraftZone] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const pushChange = (next: PitchDiagramData) => {
    setHistory((prev) => [...prev.slice(-24), value]);
    onChange(next);
  };

  const getSvgCoords = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 400, y: 250 };
    const rect = svg.getBoundingClientRect();
    const x = Math.max(16, Math.min(VIEW_W - 16, ((e.clientX - rect.left) / rect.width) * VIEW_W));
    const y = Math.max(16, Math.min(VIEW_H - 16, ((e.clientY - rect.top) / rect.height) * VIEW_H));
    return { x: Math.round(x), y: Math.round(y) };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const { x, y } = getSvgCoords(e);

    if (tool === "select") {
      // Kijk of een bestaand item geraakt wordt
      const hit = [...value.items]
        .reverse()
        .find((it) => Math.hypot(it.x - x, it.y - y) <= (it.kind === "big_goal" ? 45 : 22));
      if (hit) {
        setSelectedId(hit.id);
        setDraggingItemId(hit.id);
        setHistory((prev) => [...prev.slice(-24), value]);
        return;
      }
      // Of een pijl geraakt wordt
      const hitArrow = [...value.arrows].reverse().find((a) => {
        const mx = (a.x1 + a.x2) / 2;
        const my = (a.y1 + a.y2) / 2;
        return Math.hypot(mx - x, my - y) <= 24;
      });
      if (hitArrow) {
        setSelectedId(hitArrow.id);
        return;
      }
      // Of een zone
      const hitZone = [...value.zones]
        .reverse()
        .find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
      setSelectedId(hitZone ? hitZone.id : null);
      return;
    }

    if (tool === "arrow_pass" || tool === "arrow_run" || tool === "arrow_dribble") {
      const kind: PitchArrowKind =
        tool === "arrow_pass" ? "pass" : tool === "arrow_run" ? "run" : "dribble";
      setDraftArrow({ kind, x1: x, y1: y, x2: x, y2: y });
      return;
    }

    if (tool === "zone") {
      setDraftZone({ x1: x, y1: y, x2: x, y2: y });
      return;
    }

    // Plaats speler of materiaal
    const sameCount = value.items.filter((i) => i.kind === tool).length;
    const isPlayer = tool.startsWith("player_");
    const newItem: PitchItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: tool,
      x,
      y,
      label: tool === "player_gk" ? "GK" : isPlayer ? String(sameCount + 1) : undefined,
      rotation: 0,
    };
    pushChange({ ...value, items: [...value.items, newItem] });
    setSelectedId(newItem.id);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const { x, y } = getSvgCoords(e);

    if (draggingItemId) {
      onChange({
        ...value,
        items: value.items.map((it) => (it.id === draggingItemId ? { ...it, x, y } : it)),
      });
      return;
    }

    if (draftArrow) {
      setDraftArrow({ ...draftArrow, x2: x, y2: y });
      return;
    }

    if (draftZone) {
      setDraftZone({ ...draftZone, x2: x, y2: y });
    }
  };

  const handlePointerUp = () => {
    if (draggingItemId) {
      setDraggingItemId(null);
      return;
    }

    if (draftArrow) {
      const dist = Math.hypot(draftArrow.x2 - draftArrow.x1, draftArrow.y2 - draftArrow.y1);
      if (dist >= 16) {
        const newArrow: PitchArrow = {
          id: `arr-${Date.now()}`,
          kind: draftArrow.kind,
          x1: draftArrow.x1,
          y1: draftArrow.y1,
          x2: draftArrow.x2,
          y2: draftArrow.y2,
        };
        pushChange({ ...value, arrows: [...value.arrows, newArrow] });
        setSelectedId(newArrow.id);
      }
      setDraftArrow(null);
      return;
    }

    if (draftZone) {
      const x = Math.min(draftZone.x1, draftZone.x2);
      const y = Math.min(draftZone.y1, draftZone.y2);
      const w = Math.abs(draftZone.x2 - draftZone.x1);
      const h = Math.abs(draftZone.y2 - draftZone.y1);
      if (w >= 24 && h >= 24) {
        const newZone: PitchZone = {
          id: `zone-${Date.now()}`,
          x,
          y,
          w,
          h,
          color: "#FACC15",
        };
        pushChange({ ...value, zones: [...value.zones, newZone] });
        setSelectedId(newZone.id);
      }
      setDraftZone(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    onChange(previous);
    setSelectedId(null);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    pushChange({
      ...value,
      items: value.items.filter((i) => i.id !== selectedId),
      arrows: value.arrows.filter((a) => a.id !== selectedId),
      zones: value.zones.filter((z) => z.id !== selectedId),
    });
    setSelectedId(null);
  };

  const handleRotateSelected = () => {
    if (!selectedId) return;
    pushChange({
      ...value,
      items: value.items.map((i) =>
        i.id === selectedId ? { ...i, rotation: ((i.rotation ?? 0) + 90) % 360 } : i
      ),
    });
  };

  const selectedItem = value.items.find((i) => i.id === selectedId);
  const canRotate =
    selectedItem?.kind === "mini_goal" || selectedItem?.kind === "big_goal";

  return (
    <div className="space-y-3">
      {/* Werkbalk: Snelstart & Veldtype */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-500 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" /> Snelstart:
          </span>
          {PRESET_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => pushChange(tpl.data)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#10B981] font-medium transition"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
          {(
            [
              { id: "half", label: "Half veld" },
              { id: "full", label: "Vol veld" },
              { id: "blank", label: "Vlak" },
            ] as Array<{ id: PitchType; label: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pushChange({ ...value, pitchType: p.id })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                value.pitchType === p.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tekengereedschap */}
      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
        {/* Selecteren */}
        <button
          type="button"
          onClick={() => setTool("select")}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
            tool === "select"
              ? "bg-[#0F172A] text-white"
              : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
          }`}
        >
          <MousePointer2 className="w-3.5 h-3.5" /> Versleep
        </button>

        <span className="h-5 w-px bg-slate-200 dark:bg-slate-700" />

        {/* Spelers */}
        {(
          [
            "player_yellow",
            "player_blue",
            "player_red",
            "player_green",
            "player_gk",
          ] as const
        ).map((pk) => {
          const st = PLAYER_STYLE[pk];
          const active = tool === pk;
          return (
            <button
              key={pk}
              type="button"
              onClick={() => setTool(pk)}
              title={`Speler ${st.name}`}
              className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold border transition ${
                active
                  ? "border-[#10B981] bg-emerald-50 dark:bg-emerald-950/60 text-slate-900 dark:text-white"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border shrink-0"
                style={{ backgroundColor: st.fill, borderColor: st.stroke }}
              />
              {st.name}
            </button>
          );
        })}

        <span className="h-5 w-px bg-slate-200 dark:bg-slate-700" />

        {/* Materiaal */}
        {(
          [
            { id: "cone", label: "Kegel" },
            { id: "ball", label: "Bal" },
            { id: "mini_goal", label: "Minidoel" },
            { id: "big_goal", label: "Groot doel" },
          ] as Array<{ id: PitchItemKind; label: string }>
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setTool(m.id)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              tool === m.id
                ? "border-[#10B981] bg-emerald-50 dark:bg-emerald-950/60 text-slate-900 dark:text-white"
                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            {m.label}
          </button>
        ))}

        <span className="h-5 w-px bg-slate-200 dark:bg-slate-700" />

        {/* Lijnen & Zone */}
        {(
          [
            { id: "arrow_pass", label: "→ Pass" },
            { id: "arrow_run", label: "⇢ Looplijn" },
            { id: "arrow_dribble", label: "↝ Dribbel" },
            { id: "zone", label: "▭ Zone" },
          ] as Array<{ id: ToolMode; label: string }>
        ).map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setTool(l.id)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              tool === l.id
                ? "border-[#10B981] bg-emerald-50 dark:bg-emerald-950/60 text-slate-900 dark:text-white"
                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            {l.label}
          </button>
        ))}

        {/* Acties rechts */}
        <div className="ml-auto flex items-center gap-1.5">
          {canRotate && (
            <button
              type="button"
              onClick={handleRotateSelected}
              title="Draai doel 90°"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
            >
              <RotateCw className="w-3.5 h-3.5" /> Draai
            </button>
          )}
          {selectedId && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              title="Verwijder geselecteerd item"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
            >
              <Trash2 className="w-3.5 h-3.5" /> Wis item
            </button>
          )}
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Ongedaan maken"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              pushChange(createEmptyDiagram(value.pitchType));
              setSelectedId(null);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            Leegmaken
          </button>
        </div>
      </div>

      {/* Interactief Veld (SVG) */}
      <div className="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 shadow-inner select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`w-full h-auto block touch-none ${
            tool === "select" ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair"
          }`}
        >
          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#FFFFFF" />
            </marker>
          </defs>

          <PitchFieldLines pitchType={value.pitchType} />

          {/* Zones */}
          {value.zones.map((z) => (
            <rect
              key={z.id}
              x={z.x}
              y={z.y}
              width={z.w}
              height={z.h}
              fill={z.color}
              fillOpacity={0.14}
              stroke={selectedId === z.id ? "#FFFFFF" : z.color}
              strokeOpacity={0.85}
              strokeWidth={selectedId === z.id ? 3 : 2}
              strokeDasharray="6 4"
              rx={6}
            />
          ))}

          {draftZone && (
            <rect
              x={Math.min(draftZone.x1, draftZone.x2)}
              y={Math.min(draftZone.y1, draftZone.y2)}
              width={Math.abs(draftZone.x2 - draftZone.x1)}
              height={Math.abs(draftZone.y2 - draftZone.y1)}
              fill="#FACC15"
              fillOpacity={0.2}
              stroke="#FACC15"
              strokeWidth={2}
              strokeDasharray="6 4"
              rx={6}
            />
          )}

          {/* Pijlen */}
          {value.arrows.map((a) =>
            a.kind === "dribble" ? (
              <path
                key={a.id}
                d={buildDribblePath(a.x1, a.y1, a.x2, a.y2)}
                fill="none"
                stroke={selectedId === a.id ? "#FACC15" : "#FFFFFF"}
                strokeWidth={selectedId === a.id ? 4 : 3}
                markerEnd={`url(#${arrowId})`}
              />
            ) : (
              <line
                key={a.id}
                x1={a.x1}
                y1={a.y1}
                x2={a.x2}
                y2={a.y2}
                stroke={selectedId === a.id ? "#FACC15" : "#FFFFFF"}
                strokeWidth={selectedId === a.id ? 4 : 3}
                strokeDasharray={a.kind === "run" ? "8 6" : undefined}
                markerEnd={`url(#${arrowId})`}
              />
            )
          )}

          {draftArrow &&
            (draftArrow.kind === "dribble" ? (
              <path
                d={buildDribblePath(draftArrow.x1, draftArrow.y1, draftArrow.x2, draftArrow.y2)}
                fill="none"
                stroke="#FACC15"
                strokeWidth={3}
                markerEnd={`url(#${arrowId})`}
              />
            ) : (
              <line
                x1={draftArrow.x1}
                y1={draftArrow.y1}
                x2={draftArrow.x2}
                y2={draftArrow.y2}
                stroke="#FACC15"
                strokeWidth={3}
                strokeDasharray={draftArrow.kind === "run" ? "8 6" : undefined}
                markerEnd={`url(#${arrowId})`}
              />
            ))}

          {/* Spelers & materiaal */}
          {value.items.map((item) => (
            <PitchElementGlyph key={item.id} item={item} selected={selectedId === item.id} />
          ))}
        </svg>
      </div>

      <p className="text-[11px] text-slate-500">
        Tip: Klik op het veld om spelers of materiaal te plaatsen. Kies <strong>Pass / Looplijn / Dribbel / Zone</strong> om te slepen, en gebruik <strong>Versleep</strong> om items te verplaatsen, te draaien of te verwijderen.
      </p>
    </div>
  );
}

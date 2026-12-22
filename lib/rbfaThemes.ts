import { AgeGroup, RbfaTheme } from "./types";

export const RBFA_THEMES: RbfaTheme[] = [
  // U13 — Onderbouw / Middenbouw (t/m U13, 8v8)
  {
    id: "u13-bplus-1",
    category: "U13",
    phase: "B+",
    title: "Opbouw van achteruit (breed & diep)",
    description: "Veld groot maken bij balbezit doelman en eerste aanspeelpunten creëren.",
  },
  {
    id: "u13-bplus-2",
    category: "U13",
    phase: "B+",
    title: "1v1 aanvallend & schijnbewegingen",
    description: "Durven passeren op snelheid en juiste keuze maken tussen dribbel en pass.",
  },
  {
    id: "u13-bmin-1",
    category: "U13",
    phase: "B-",
    title: "Druk op de baldrager & rugdekking",
    description: "Direct druk zetten zonder uitgespeeld te worden, ploegmaat geeft dekking.",
  },
  {
    id: "u13-omin-1",
    category: "U13",
    phase: "O-",
    title: "5-seconden regel na balverlies",
    description: "Meteen omschakelen en bal heroveren of passlijn naar voren afsluiten.",
  },
  {
    id: "u13-oplus-1",
    category: "U13",
    phase: "O+",
    title: "Snel diep kijken na balwinst",
    description: "Eerste blik vooruit na recuperatie om ruimte achter de verdediging te benutten.",
  },

  // U15 — Bovenbouw (U14-U15, overgang naar 11v11)
  {
    id: "u15-bplus-1",
    category: "U15",
    phase: "B+",
    title: "Driehoeksspel & tussen de linies",
    description: "Vrijlopen in de tussenruimte met open lichaamshouding (scannen voor aanname).",
  },
  {
    id: "u15-bplus-2",
    category: "U15",
    phase: "B+",
    title: "Diepgang zonder bal & flankwissel",
    description: "Loopacties achter de laatste linie timen en tempo verleggen naar zwakke zijde.",
  },
  {
    id: "u15-bmin-1",
    category: "U15",
    phase: "B-",
    title: "Compactheid & kantelen in blok",
    description: "Onderlinge linie-afstanden bewaren en samen schuiven richting balzijde.",
  },
  {
    id: "u15-oplus-1",
    category: "U15",
    phase: "O+",
    title: "Snelle tegenstoot over 3 zones",
    description: "Binnen 3 passes van eigen helft tot doelkans komen na balverovering.",
  },
  {
    id: "u15-omin-1",
    category: "U15",
    phase: "O-",
    title: "Restverdediging & vertragen",
    description: "Centrale as sluiten bij balverlies en omschakeling tegenstander afremmen.",
  },

  // U17 — Pre-competitie / Postformatie (U16-U21, 11v11)
  {
    id: "u17-bplus-1",
    category: "U17",
    phase: "B+",
    title: "Halfspaces bezetten & overtal creëren",
    description: "Dynamisch positiewisselen tussen middenveld en flanken in de aanvalszone.",
  },
  {
    id: "u17-bplus-2",
    category: "U17",
    phase: "B+",
    title: "Stilstaande fases aanvallend",
    description: "Vaste looplijnen en blokken bij hoekschoppen en vrije trappen.",
  },
  {
    id: "u17-bmin-1",
    category: "U17",
    phase: "B-",
    title: "Hoge druk & pressing-triggers",
    description: "Collectief jagen bij slechte aanname, terugspeelbal of pass naar de zijlijn.",
  },
  {
    id: "u17-oplus-1",
    category: "U17",
    phase: "O+",
    title: "Keuze counter vs. balbezit houden",
    description: "Wedstrijdmanagement: versnellen bij ruimte of rust brengen onder druk.",
  },
  {
    id: "u17-omin-1",
    category: "U17",
    phase: "O-",
    title: "Gegenpressing & compactheid bewaren",
    description: "Directe druk rond de bal met strakke restverdediging op de middenlijn.",
  },
];

export function resolveThemeCategory(value?: string | null): "U13" | "U15" | "U17" {
  if (!value) return "U15";
  const upper = value.trim().toUpperCase();
  const match = upper.match(/\bU\s*(\d{1,2})(?!\d)/);
  if (match) {
    const age = Number(match[1]);
    if (age <= 13) return "U13";
    if (age <= 15) return "U15";
    return "U17";
  }
  if (upper.includes("ONDERBOUW") || upper.includes("MIDDENBOUW")) return "U13";
  if (upper.includes("BOVENBOUW")) return "U15";
  if (upper.includes("POSTFORMATIE") || upper.includes("BELOFTEN") || upper.includes("SENIOR")) {
    return "U17";
  }
  return "U15";
}

export function getThemesForCategory(category?: AgeGroup | null): RbfaTheme[] {
  const resolved = resolveThemeCategory(category);
  return RBFA_THEMES.filter((t) => t.category === resolved);
}
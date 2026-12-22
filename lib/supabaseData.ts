import type { SupabaseClient } from "@supabase/supabase-js";
import { RBFA_THEMES, resolveThemeCategory } from "./rbfaThemes";
import type {
  AcademyState,
  AgeGroup,
  AttendanceRecord,
  AttendanceStatus,
  MatchRecord,
  Player,
  PlayerEvaluation,
  PlayerPosition,
  Team,
  TrainingAttachment,
  TrainingBlock,
  TrainingSession,
} from "./types";

export { resolveThemeCategory };

// Komt overeen met Postgres CHECK-constraint players_availability_status_check:
// ('available', 'modified', 'unavailable')
const AVAILABILITY_FIT = "available" as const;
const AVAILABILITY_INJURED = "unavailable" as const;

export const TRAINING_ATTACHMENTS_BUCKET = "training-attachments";
export const MAX_TRAINING_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_ATTACHMENT_MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const ALLOWED_ATTACHMENT_MIMES = new Set(Object.values(ALLOWED_ATTACHMENT_MIME_BY_EXT));

// Komt overeen met Postgres CHECK-constraint medical_cases_phase_check:
// ('acute', 'rehab', 'rtp', 'cleared')
export type MedicalPhase = "acute" | "rehab" | "rtp" | "cleared";

export interface MedicalCaseRecord {
  id: string;
  clubId: string;
  playerId: string;
  reportedDate: string;
  expectedReturnDate: string | null;
  phase: MedicalPhase;
  diagnosisPrivate: string | null;
  coachGuidance: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MedicalPlayerSummary {
  id: string;
  teamId: AgeGroup;
  teamUuid: string;
  teamName: string;
  ageGroup?: string;
  name: string;
  jerseyNumber: number;
  position: PlayerPosition;
  availabilityStatus: "available" | "modified" | "unavailable";
  availabilityNote: string | null;
}

export interface MedicalWorkspaceData {
  players: MedicalPlayerSummary[];
  cases: MedicalCaseRecord[];
}

export interface SaveMedicalCaseInput {
  id?: string;
  playerId: string;
  reportedDate: string;
  expectedReturnDate?: string | null;
  phase: MedicalPhase;
  diagnosisPrivate?: string | null;
  coachGuidance?: string | null;
  syncAvailability?: boolean;
}

export interface MedicalMutationResult {
  availabilitySynced: boolean;
  warning?: string;
}

export interface TeamMapping {
  uuidByAgeGroup: Partial<Record<AgeGroup, string>>;
  ageGroupByUuid: Record<string, AgeGroup>;
  uuidByTeamId: Record<string, string>;
  teamNameByUuid: Record<string, string>;
  ageGroupLabelByUuid: Record<string, string>;
  // Multi-team koppelingen uit public.team_players (optioneel voor compatibiliteit)
  playerIdsByTeamUuid?: Record<string, string[]>;
  teamUuidsByPlayerId?: Record<string, string[]>;
  primaryTeamUuidByPlayerId?: Record<string, string>;
}

export interface ThemeMapping {
  uuidByFrontendId: Record<string, string>;
  frontendIdByUuid: Record<string, string>;
}

export interface LoadedAcademyData {
  state: AcademyState;
  teamMapping: TeamMapping;
  themeMapping: ThemeMapping;
}

export interface SavePlayerInput {
  id?: string;
  teamId: AgeGroup;
  name: string;
  jerseyNumber: number;
  position: PlayerPosition;
  minutesPlayedSeason: number;
  injuryNote?: string;
  promotionReady: boolean;
}

export interface CreateTrainingInput {
  teamId: AgeGroup;
  title: string;
  date: string;
  durationMin: number;
  themeIds: string[];
  blocks: TrainingBlock[];
  attachment?: TrainingAttachment;
  attachmentFile?: File | null;
}

export interface UpdateTrainingInput {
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

export interface UpdateMatchInput {
  id: string;
  date: string;
  opponent: string;
  isHome: boolean;
  scoreFor: number;
  scoreAgainst: number;
}

interface MatchStatView {
  playerId: string;
  starter: boolean;
  minutes: number;
  goals: number;
  assists: number;
}

type HydratedMatchRecord = MatchRecord & {
  isHome: boolean;
  stats: MatchStatView[];
};

interface DbTeamRow {
  id: string;
  age_group: string;
  name: string;
  coach_name: string | null;
  match_duration_minutes: number;
  season_matches_played: number;
  last_updated_at: string;
}

interface DbPlayerRow {
  id: string;
  team_id: string;
  full_name: string;
  jersey_number: number | null;
  position: string;
  minutes_played_season: number;
  availability_status: string;
  availability_note: string | null;
  promotion_ready: boolean;
}

interface DbTeamPlayerRow {
  team_id: string;
  player_id: string;
  is_primary: boolean;
}

interface DbThemeRow {
  id: string;
  age_group: string;
  phase: string;
  title: string;
}

interface DbTrainingRow {
  id: string;
  team_id: string;
  training_date: string;
  title: string;
  duration_min: number;
  blocks: unknown;
  attachment_path: string | null;
  attachment_name: string | null;
  created_at: string;
}

interface DbTrainingThemeRow {
  training_id: string;
  theme_id: string;
}

interface DbAttendanceRow {
  training_id: string;
  player_id: string;
  status: string;
  rpe: number;
}

interface DbMatchRow {
  id: string;
  team_id: string;
  match_date: string;
  opponent: string;
  is_home: boolean;
  score_for: number;
  score_against: number;
  duration_minutes: number;
}

interface DbMatchStatRow {
  match_id: string;
  player_id: string;
  starter: boolean;
  minutes: number;
  goals: number;
  assists: number;
}

interface DbEvaluationRow {
  id: string;
  player_id: string;
  eval_date: string;
  technical: number;
  tactical: number;
  physical: number;
  mental: number;
  focus_point: string;
  notes: string | null;
  created_at: string;
}

interface DbMedicalCaseRow {
  id: string;
  club_id: string;
  player_id: string;
  reported_date: string;
  expected_return_date: string | null;
  phase: string;
  diagnosis_private: string | null;
  coach_guidance: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function parseAgeGroup(value?: string | null): "U13" | "U15" | "U17" | undefined {
  if (!value) return undefined;
  const upper = value.trim().toUpperCase();
  if (upper.includes("U13")) return "U13";
  if (upper.includes("U15")) return "U15";
  if (upper.includes("U17")) return "U17";
  return undefined;
}

function extractAgeNumber(value?: string | null): number | null {
  if (!value) return null;
  const match = value.trim().toUpperCase().match(/\bU\s*(\d{1,2})(?!\d)/);
  return match ? Number(match[1]) : null;
}

export function compareTeamLabels(
  aName: string,
  bName: string,
  aAge?: string | null,
  bAge?: string | null
): number {
  const aNum = extractAgeNumber(aAge) ?? extractAgeNumber(aName) ?? 999;
  const bNum = extractAgeNumber(bAge) ?? extractAgeNumber(bName) ?? 999;
  if (aNum !== bNum) return aNum - bNum;

  const aIsGirls = /meisjes|dames|girls|vrouwen/i.test(`${aAge ?? ""} ${aName}`);
  const bIsGirls = /meisjes|dames|girls|vrouwen/i.test(`${bAge ?? ""} ${bName}`);
  if (aIsGirls !== bIsGirls) return aIsGirls ? 1 : -1;

  return aName.localeCompare(bName, "nl", { numeric: true, sensitivity: "base" });
}

export function resolveTeamUuid(
  teamIdOrGroup: string,
  teamMapping: TeamMapping
): string | undefined {
  if (teamMapping.uuidByTeamId[teamIdOrGroup]) {
    return teamMapping.uuidByTeamId[teamIdOrGroup];
  }
  if (isUuid(teamIdOrGroup)) {
    return teamIdOrGroup;
  }
  return teamMapping.uuidByAgeGroup[teamIdOrGroup];
}

function comparePlayersByJerseyThenName(a: Player, b: Player): number {
  const jerseyA = a.jerseyNumber > 0 ? a.jerseyNumber : 999;
  const jerseyB = b.jerseyNumber > 0 ? b.jerseyNumber : 999;
  if (jerseyA !== jerseyB) return jerseyA - jerseyB;
  return a.name.localeCompare(b.name, "nl", { sensitivity: "base" });
}

export function getPlayerTeamUuids(
  player: Pick<Player, "id" | "teamId">,
  teamMapping?: TeamMapping
): string[] {
  const mapped = teamMapping?.teamUuidsByPlayerId?.[player.id];
  if (mapped && mapped.length > 0) {
    return Array.from(new Set(mapped));
  }
  const resolved = teamMapping
    ? resolveTeamUuid(player.teamId, teamMapping) ?? player.teamId
    : player.teamId;
  return resolved ? [resolved] : [];
}

export function isPlayerInTeam(
  player: Pick<Player, "id" | "teamId">,
  teamId: AgeGroup,
  teamMapping?: TeamMapping
): boolean {
  if (!teamId) return false;
  const targetUuid = teamMapping
    ? resolveTeamUuid(teamId, teamMapping) ?? teamId
    : teamId;

  const teamPlayerIds = teamMapping?.playerIdsByTeamUuid?.[targetUuid];
  if (teamPlayerIds) {
    if (teamPlayerIds.includes(player.id)) return true;
  }

  const playerTeamUuids = teamMapping?.teamUuidsByPlayerId?.[player.id];
  if (playerTeamUuids && playerTeamUuids.length > 0) {
    return playerTeamUuids.includes(targetUuid);
  }

  return player.teamId === targetUuid || player.teamId === teamId;
}

export function isPrimaryTeamForPlayer(
  player: Pick<Player, "id" | "teamId">,
  teamId: AgeGroup,
  teamMapping?: TeamMapping
): boolean {
  if (!teamId) return false;
  const targetUuid = teamMapping
    ? resolveTeamUuid(teamId, teamMapping) ?? teamId
    : teamId;

  const primaryUuid = teamMapping?.primaryTeamUuidByPlayerId?.[player.id];
  if (primaryUuid) {
    return primaryUuid === targetUuid;
  }

  return player.teamId === targetUuid || player.teamId === teamId;
}

export function getTeamPlayers(
  players: Player[],
  teamId: AgeGroup,
  teamMapping?: TeamMapping
): Player[] {
  if (!teamId) return [];
  const seen = new Set<string>();
  const result: Player[] = [];
  for (const player of players) {
    if (seen.has(player.id)) continue;
    if (isPlayerInTeam(player, teamId, teamMapping)) {
      seen.add(player.id);
      result.push(player);
    }
  }
  result.sort(comparePlayersByJerseyThenName);
  return result;
}

function normalizePosition(value: string): PlayerPosition {
  const upper = value.trim().toUpperCase();
  if (upper === "GK" || upper === "DEF" || upper === "MID" || upper === "FWD") {
    return upper;
  }
  return "MID";
}

function normalizeAttendanceStatus(value: string): AttendanceStatus {
  if (value === "present" || value === "injury" || value === "sick" || value === "school") {
    return value;
  }
  return "present";
}

function normalizeMedicalPhase(value: string): MedicalPhase {
  const lower = value.trim().toLowerCase();
  if (lower === "acute" || lower === "rehab" || lower === "rtp" || lower === "cleared") {
    return lower;
  }
  return "rehab";
}

function normalizeAvailabilityStatus(
  value?: string | null
): "available" | "modified" | "unavailable" {
  const lower = (value ?? "").trim().toLowerCase();
  if (lower === "modified") return "modified";
  if (lower === "unavailable" || lower === "injured") return "unavailable";
  return "available";
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function isInjuredStatus(status?: string | null): boolean {
  if (!status) return false;
  const lower = status.trim().toLowerCase();
  return lower !== "available" && lower !== "fit";
}

function sanitizeStorageFileName(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf(".");
  const rawBase = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  const rawExt = lastDot > 0 ? trimmed.slice(lastDot + 1).toLowerCase() : "";

  const safeBase =
    rawBase
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "bijlage";

  const safeExt = rawExt.replace(/[^a-z0-9]+/g, "").slice(0, 10);
  return safeExt ? `${safeBase}.${safeExt}` : safeBase;
}

function validateAndResolveAttachmentMime(file: File): string {
  if (file.size <= 0) {
    throw new Error("Het gekozen bestand is leeg.");
  }
  if (file.size > MAX_TRAINING_ATTACHMENT_BYTES) {
    throw new Error("De bijlage is groter dan 10 MB. Kies een kleiner bestand.");
  }

  const lastDot = file.name.lastIndexOf(".");
  const ext = lastDot > 0 ? file.name.slice(lastDot + 1).toLowerCase() : "";
  const fallbackMime = ALLOWED_ATTACHMENT_MIME_BY_EXT[ext];

  if (file.type && ALLOWED_ATTACHMENT_MIMES.has(file.type)) {
    return file.type;
  }
  if (fallbackMime) {
    return fallbackMime;
  }

  throw new Error(
    "Bestandstype wordt niet ondersteund. Kies een PDF, PNG, JPG, WEBP of Word-bestand (.doc/.docx)."
  );
}

export async function uploadTrainingAttachment(
  supabase: SupabaseClient,
  clubId: string,
  teamUuid: string,
  trainingId: string,
  file: File
): Promise<{ path: string; name: string }> {
  const contentType = validateAndResolveAttachmentMime(file);
  const safeName = sanitizeStorageFileName(file.name);
  const storagePath = `${clubId}/${teamUuid}/${trainingId}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from(TRAINING_ATTACHMENTS_BUCKET)
    .upload(storagePath, file, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Bijlage uploaden mislukt: ${error.message}`);
  }

  return {
    path: storagePath,
    name: file.name.trim() || safeName,
  };
}

export async function removeTrainingAttachment(
  supabase: SupabaseClient,
  storagePath?: string | null
): Promise<void> {
  if (!storagePath || !storagePath.trim()) return;
  if (
    storagePath.startsWith("data:") ||
    storagePath.startsWith("http://") ||
    storagePath.startsWith("https://")
  ) {
    return;
  }

  try {
    const { error } = await supabase.storage
      .from(TRAINING_ATTACHMENTS_BUCKET)
      .remove([storagePath]);
    if (error) {
      console.warn("Oude bijlage opruimen mislukt:", error.message);
    }
  } catch (err) {
    console.warn("Oude bijlage opruimen gaf een fout:", err);
  }
}

export async function getTrainingAttachmentSignedUrl(
  supabase: SupabaseClient,
  storagePath: string,
  expiresInSec = 300
): Promise<string> {
  if (!storagePath.trim()) {
    throw new Error("Geen geldig bestandspad gevonden voor deze bijlage.");
  }

  const { data, error } = await supabase.storage
    .from(TRAINING_ATTACHMENTS_BUCKET)
    .createSignedUrl(storagePath, expiresInSec);

  if (error || !data?.signedUrl) {
    throw new Error(
      `Bijlage openen mislukt: ${error?.message ?? "kon geen tijdelijke downloadlink maken"}`
    );
  }

  return data.signedUrl;
}

function buildThemeMapping(rows: DbThemeRow[]): ThemeMapping {
  const uuidByFrontendId: Record<string, string> = {};
  const frontendIdByUuid: Record<string, string> = {};

  for (const row of rows) {
    const rowGroup = parseAgeGroup(row.age_group);
    const rowTitle = row.title.trim().toLowerCase();
    const rowPhase = row.phase.trim().toUpperCase();

    const exact = RBFA_THEMES.find((t) => {
      const cat = t.category ?? t.ageGroups?.[0] ?? t.categories?.[0];
      return (
        cat === rowGroup &&
        t.phase.trim().toUpperCase() === rowPhase &&
        t.title.trim().toLowerCase() === rowTitle
      );
    });

    const fallback =
      exact ??
      RBFA_THEMES.find((t) => {
        const cat = t.category ?? t.ageGroups?.[0] ?? t.categories?.[0];
        return cat === rowGroup && t.title.trim().toLowerCase() === rowTitle;
      });

    if (fallback) {
      uuidByFrontendId[fallback.id] = row.id;
      frontendIdByUuid[row.id] = fallback.id;
    } else {
      frontendIdByUuid[row.id] = row.id;
    }
  }

  return { uuidByFrontendId, frontendIdByUuid };
}

function resolveThemeUuids(themeIds: string[], themeMapping: ThemeMapping): string[] {
  const unique = new Set<string>();
  for (const id of themeIds) {
    const mapped = themeMapping.uuidByFrontendId[id];
    if (mapped) {
      unique.add(mapped);
    } else if (isUuid(id)) {
      unique.add(id);
    }
  }
  return Array.from(unique);
}

function getCurrentPeriodLabel(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "Evaluatie";
  const month = d.getUTCMonth() + 1;
  const year = d.getUTCFullYear();
  const quarter = Math.ceil(month / 3);
  return `Q${quarter} ${year}`;
}

async function touchTeamTimestamp(supabase: SupabaseClient, teamUuid: string): Promise<void> {
  await supabase
    .from("teams")
    .update({ last_updated_at: new Date().toISOString() })
    .eq("id", teamUuid);
}

export async function loadAcademyData(
  supabase: SupabaseClient,
  clubId: string
): Promise<LoadedAcademyData> {
  const [
    teamsRes,
    playersRes,
    teamPlayersRes,
    themesRes,
    trainingsRes,
    attendanceRes,
    matchesRes,
    matchStatsRes,
    evalsRes,
  ] = await Promise.all([
    supabase
      .from("teams")
      .select(
        "id, age_group, name, coach_name, match_duration_minutes, season_matches_played, last_updated_at"
      )
      .eq("club_id", clubId)
      .order("age_group", { ascending: true }),
    supabase
      .from("players")
      .select(
        "id, team_id, full_name, jersey_number, position, minutes_played_season, availability_status, availability_note, promotion_ready"
      )
      .eq("club_id", clubId)
      .order("jersey_number", { ascending: true, nullsFirst: false }),
    supabase
      .from("team_players")
      .select("team_id, player_id, is_primary")
      .eq("club_id", clubId),
    supabase
      .from("development_themes")
      .select("id, age_group, phase, title")
      .or(`club_id.is.null,club_id.eq.${clubId}`),
    supabase
      .from("trainings")
      .select(
        "id, team_id, training_date, title, duration_min, blocks, attachment_path, attachment_name, created_at"
      )
      .eq("club_id", clubId)
      .order("training_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("attendance_records")
      .select("training_id, player_id, status, rpe")
      .eq("club_id", clubId),
    supabase
      .from("matches")
      .select(
        "id, team_id, match_date, opponent, is_home, score_for, score_against, duration_minutes"
      )
      .eq("club_id", clubId)
      .order("match_date", { ascending: false }),
    supabase
      .from("match_stats")
      .select("match_id, player_id, starter, minutes, goals, assists")
      .eq("club_id", clubId),
    supabase
      .from("player_evaluations")
      .select(
        "id, player_id, eval_date, technical, tactical, physical, mental, focus_point, notes, created_at"
      )
      .eq("club_id", clubId)
      .order("eval_date", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (teamsRes.error) throw new Error(`Ploegen laden mislukt: ${teamsRes.error.message}`);
  if (playersRes.error) throw new Error(`Spelers laden mislukt: ${playersRes.error.message}`);
  if (teamPlayersRes.error) {
    throw new Error(`Ploegkoppelingen laden mislukt: ${teamPlayersRes.error.message}`);
  }
  if (themesRes.error) throw new Error(`Thema's laden mislukt: ${themesRes.error.message}`);
  if (trainingsRes.error) throw new Error(`Trainingen laden mislukt: ${trainingsRes.error.message}`);
  if (attendanceRes.error) {
    throw new Error(`Aanwezigheden laden mislukt: ${attendanceRes.error.message}`);
  }
  if (matchesRes.error) throw new Error(`Wedstrijden laden mislukt: ${matchesRes.error.message}`);
  if (matchStatsRes.error) {
    throw new Error(`Wedstrijdstatistieken laden mislukt: ${matchStatsRes.error.message}`);
  }
  if (evalsRes.error) throw new Error(`Evaluaties laden mislukt: ${evalsRes.error.message}`);

  const dbTeams = (teamsRes.data ?? []) as DbTeamRow[];
  const dbPlayers = (playersRes.data ?? []) as DbPlayerRow[];
  const dbTeamPlayers = (teamPlayersRes.data ?? []) as DbTeamPlayerRow[];
  const dbThemes = (themesRes.data ?? []) as DbThemeRow[];
  const dbTrainings = (trainingsRes.data ?? []) as DbTrainingRow[];
  const dbAttendance = (attendanceRes.data ?? []) as DbAttendanceRow[];
  const dbMatches = (matchesRes.data ?? []) as DbMatchRow[];
  const dbMatchStats = (matchStatsRes.data ?? []) as DbMatchStatRow[];
  const dbEvals = (evalsRes.data ?? []) as DbEvaluationRow[];

  // Optionele coaching-aanwijzing uit medical_cases (nooit diagnosis_private ophalen in trainer-UI)
  const coachGuidanceByPlayer = new Map<string, string>();
  const medicalRes = await supabase
    .from("medical_cases")
    .select("player_id, phase, coach_guidance")
    .eq("club_id", clubId);
  if (!medicalRes.error && medicalRes.data) {
    for (const row of medicalRes.data as Array<{
      player_id: string;
      phase: string;
      coach_guidance: string | null;
    }>) {
      const lowerPhase = row.phase.toLowerCase();
      if (
        row.coach_guidance &&
        !lowerPhase.includes("cleared") &&
        !lowerPhase.includes("fit") &&
        !lowerPhase.includes("hersteld")
      ) {
        coachGuidanceByPlayer.set(row.player_id, row.coach_guidance);
      }
    }
  }

  const teamMapping: TeamMapping = {
    uuidByAgeGroup: {},
    ageGroupByUuid: {},
    uuidByTeamId: {},
    teamNameByUuid: {},
    ageGroupLabelByUuid: {},
    playerIdsByTeamUuid: {},
    teamUuidsByPlayerId: {},
    primaryTeamUuidByPlayerId: {},
  };

  const teams: Team[] = [];
  const teamByUuid = new Map<string, Team>();

  for (const row of dbTeams) {
    const rawAgeLabel = (row.age_group ?? "").trim() || row.name;
    const legacyGroup = parseAgeGroup(row.age_group) ?? parseAgeGroup(row.name);

    teamMapping.uuidByTeamId[row.id] = row.id;
    teamMapping.teamNameByUuid[row.id] = row.name;
    teamMapping.ageGroupLabelByUuid[row.id] = rawAgeLabel;
    teamMapping.ageGroupByUuid[row.id] = row.id;

    if (legacyGroup && !teamMapping.uuidByAgeGroup[legacyGroup]) {
      teamMapping.uuidByAgeGroup[legacyGroup] = row.id;
    }

    const team: Team = {
      id: row.id,
      name: row.name,
      ageGroup: rawAgeLabel,
      themeCategory: resolveThemeCategory(rawAgeLabel || row.name),
      coachName: row.coach_name || "Hoofdtrainer",
      seasonMatchesPlayed: Number(row.season_matches_played ?? 0),
      seasonMinutesPerMatch: Number(row.match_duration_minutes ?? 80),
      lastUpdatedIso: row.last_updated_at || new Date().toISOString(),
    };

    teams.push(team);
    teamByUuid.set(row.id, team);
  }

  teams.sort((a, b) => compareTeamLabels(a.name, b.name, a.ageGroup, b.ageGroup));

  const themeMapping = buildThemeMapping(dbThemes);

  const evalsByPlayer = new Map<string, PlayerEvaluation[]>();
  for (const row of dbEvals) {
    const list = evalsByPlayer.get(row.player_id) ?? [];
    list.push({
      id: row.id,
      date: row.eval_date,
      technical: Number(row.technical),
      tactical: Number(row.tactical),
      physical: Number(row.physical),
      mental: Number(row.mental),
      focusPoint: row.focus_point,
      notes: row.notes ?? undefined,
    });
    evalsByPlayer.set(row.player_id, list);
  }

  const goalsByPlayer = new Map<string, number>();
  const assistsByPlayer = new Map<string, number>();
  const statsByMatch = new Map<string, MatchStatView[]>();

  for (const row of dbMatchStats) {
    const goals = Number(row.goals ?? 0);
    const assists = Number(row.assists ?? 0);
    goalsByPlayer.set(row.player_id, (goalsByPlayer.get(row.player_id) ?? 0) + goals);
    assistsByPlayer.set(row.player_id, (assistsByPlayer.get(row.player_id) ?? 0) + assists);

    const list = statsByMatch.get(row.match_id) ?? [];
    list.push({
      playerId: row.player_id,
      starter: Boolean(row.starter),
      minutes: Number(row.minutes ?? 0),
      goals,
      assists,
    });
    statsByMatch.set(row.match_id, list);
  }

  // Hoofdploeg altijd baseren op players.team_id (bron van waarheid voor RLS en trigger)
  const primaryTeamUuidByPlayerId: Record<string, string> = {};
  for (const row of dbPlayers) {
    primaryTeamUuidByPlayerId[row.id] = row.team_id;
  }

  // Alle toegankelijke ploegkoppelingen verzamelen uit public.team_players
  const teamSetByPlayer = new Map<string, Set<string>>();
  const playerSetByTeam = new Map<string, Set<string>>();

  for (const link of dbTeamPlayers) {
    if (!teamByUuid.has(link.team_id)) continue;

    const pTeams = teamSetByPlayer.get(link.player_id) ?? new Set<string>();
    pTeams.add(link.team_id);
    teamSetByPlayer.set(link.player_id, pTeams);

    const tPlayers = playerSetByTeam.get(link.team_id) ?? new Set<string>();
    tPlayers.add(link.player_id);
    playerSetByTeam.set(link.team_id, tPlayers);

    if (link.is_primary && !primaryTeamUuidByPlayerId[link.player_id]) {
      primaryTeamUuidByPlayerId[link.player_id] = link.team_id;
    }
  }

  const teamUuidsByPlayerId: Record<string, string[]> = {};
  const players: Player[] = [];

  for (const row of dbPlayers) {
    const hasPrimaryTeamAccess = teamByUuid.has(row.team_id);
    const pTeams = teamSetByPlayer.get(row.id) ?? new Set<string>();

    // Fallback als een speler in een toegankelijke hoofdploeg nog geen team_players-rij heeft
    if (hasPrimaryTeamAccess) {
      pTeams.add(row.team_id);
      const tPlayers = playerSetByTeam.get(row.team_id) ?? new Set<string>();
      tPlayers.add(row.id);
      playerSetByTeam.set(row.team_id, tPlayers);
    }

    if (pTeams.size === 0) continue;

    const primaryUuid = primaryTeamUuidByPlayerId[row.id];
    const sortedTeamUuids = Array.from(pTeams).sort((aUuid, bUuid) => {
      if (aUuid === primaryUuid && bUuid !== primaryUuid) return -1;
      if (bUuid === primaryUuid && aUuid !== primaryUuid) return 1;
      const teamA = teamByUuid.get(aUuid);
      const teamB = teamByUuid.get(bUuid);
      return compareTeamLabels(
        teamA?.name ?? "",
        teamB?.name ?? "",
        teamA?.ageGroup,
        teamB?.ageGroup
      );
    });

    teamUuidsByPlayerId[row.id] = sortedTeamUuids;

    // Als een trainer alleen een secundaire ploeg mag zien (bv. U15 B),
    // moet player.teamId verwijzen naar een toegankelijke ploeg voor berekeningen zoals getPlayerMinutesPercentage.
    // De echte hoofdploeg blijft bewaard in teamMapping.primaryTeamUuidByPlayerId.
    const accessibleTeamId = hasPrimaryTeamAccess ? row.team_id : sortedTeamUuids[0];

    const note =
      row.availability_note?.trim() ||
      (isInjuredStatus(row.availability_status)
        ? coachGuidanceByPlayer.get(row.id) || "Blessure / RTP-opvolging"
        : undefined);

    players.push({
      id: row.id,
      teamId: accessibleTeamId,
      name: row.full_name,
      jerseyNumber: Number(row.jersey_number ?? 0),
      position: normalizePosition(row.position),
      minutesPlayedSeason: Number(row.minutes_played_season ?? 0),
      goals: goalsByPlayer.get(row.id) ?? 0,
      assists: assistsByPlayer.get(row.id) ?? 0,
      injuryNote: note || undefined,
      promotionReady: Boolean(row.promotion_ready),
      evaluations: evalsByPlayer.get(row.id) ?? [],
    });
  }

  players.sort((a, b) => {
    const teamA = teamByUuid.get(a.teamId);
    const teamB = teamByUuid.get(b.teamId);
    const teamCmp = compareTeamLabels(
      teamA?.name ?? "",
      teamB?.name ?? "",
      teamA?.ageGroup,
      teamB?.ageGroup
    );
    if (teamCmp !== 0) return teamCmp;
    return comparePlayersByJerseyThenName(a, b);
  });

  const playerById = new Map<string, Player>(players.map((p) => [p.id, p]));
  const playerIdsByTeamUuid: Record<string, string[]> = {};
  for (const team of teams) {
    const idSet = playerSetByTeam.get(team.id);
    if (!idSet) {
      playerIdsByTeamUuid[team.id] = [];
      continue;
    }
    const sortedPlayers: Player[] = [];
    for (const pid of idSet) {
      const player = playerById.get(pid);
      if (player) sortedPlayers.push(player);
    }
    sortedPlayers.sort(comparePlayersByJerseyThenName);
    playerIdsByTeamUuid[team.id] = sortedPlayers.map((p) => p.id);
  }

  teamMapping.playerIdsByTeamUuid = playerIdsByTeamUuid;
  teamMapping.teamUuidsByPlayerId = teamUuidsByPlayerId;
  teamMapping.primaryTeamUuidByPlayerId = primaryTeamUuidByPlayerId;

  const trainingIds = dbTrainings.map((t) => t.id);
  const themeIdsByTraining = new Map<string, string[]>();
  if (trainingIds.length > 0) {
    const ttRes = await supabase
      .from("training_themes")
      .select("training_id, theme_id")
      .in("training_id", trainingIds);
    if (ttRes.error) {
      throw new Error(`Trainingsthema's laden mislukt: ${ttRes.error.message}`);
    }
    for (const row of (ttRes.data ?? []) as DbTrainingThemeRow[]) {
      const mapped = themeMapping.frontendIdByUuid[row.theme_id] ?? row.theme_id;
      const list = themeIdsByTraining.get(row.training_id) ?? [];
      list.push(mapped);
      themeIdsByTraining.set(row.training_id, list);
    }
  }

  const attendanceByTraining = new Map<string, AttendanceRecord[]>();
  for (const row of dbAttendance) {
    const list = attendanceByTraining.get(row.training_id) ?? [];
    list.push({
      playerId: row.player_id,
      status: normalizeAttendanceStatus(row.status),
      rpe: Number(row.rpe ?? 6),
    });
    attendanceByTraining.set(row.training_id, list);
  }

  const trainings: TrainingSession[] = [];
  for (const row of dbTrainings) {
    if (!teamByUuid.has(row.team_id)) continue;

    const blocks = Array.isArray(row.blocks) ? (row.blocks as TrainingBlock[]) : [];
    const attachment: TrainingAttachment | undefined = row.attachment_name
      ? {
          name: row.attachment_name,
          dataUrl: row.attachment_path || "",
        }
      : undefined;

    trainings.push({
      id: row.id,
      teamId: row.team_id,
      title: row.title,
      date: row.training_date,
      durationMin: Number(row.duration_min ?? 75),
      themeIds: themeIdsByTraining.get(row.id) ?? [],
      blocks,
      records: attendanceByTraining.get(row.id) ?? [],
      attachment,
    });
  }

  const matches: HydratedMatchRecord[] = [];
  for (const row of dbMatches) {
    if (!teamByUuid.has(row.team_id)) continue;

    const matchStats = statsByMatch.get(row.id) ?? [];
    const minutesByPlayer: Record<string, number> = {};
    const starterIds: string[] = [];
    const goalScorerIds: string[] = [];
    const assistProviderIds: string[] = [];

    for (const s of matchStats) {
      minutesByPlayer[s.playerId] = s.minutes;
      if (s.starter) starterIds.push(s.playerId);
      if (s.goals > 0) goalScorerIds.push(s.playerId);
      if (s.assists > 0) assistProviderIds.push(s.playerId);
    }

    matches.push({
      id: row.id,
      teamId: row.team_id,
      date: row.match_date,
      opponent: row.opponent,
      isHome: Boolean(row.is_home),
      scoreFor: Number(row.score_for ?? 0),
      scoreAgainst: Number(row.score_against ?? 0),
      durationMinutes: Number(row.duration_minutes ?? 80),
      durationMin: Number(row.duration_minutes ?? 80),
      starterIds,
      goalScorerIds,
      assistProviderIds,
      goalScorerId: goalScorerIds[0],
      assistProviderId: assistProviderIds[0],
      minutesByPlayer,
      stats: matchStats,
    });
  }

  return {
    state: { teams, players, trainings, matches },
    teamMapping,
    themeMapping,
  };
}

// ============================================================================
// MEDISCH & KINESITHERAPIE (medical_cases) — uitsluitend voor club_admin & medical
// ============================================================================

export async function loadMedicalCases(
  supabase: SupabaseClient,
  clubId: string
): Promise<MedicalCaseRecord[]> {
  const { data, error } = await supabase
    .from("medical_cases")
    .select(
      "id, club_id, player_id, reported_date, expected_return_date, phase, diagnosis_private, coach_guidance, created_by, created_at, updated_at"
    )
    .eq("club_id", clubId)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(`Medische dossiers laden mislukt: ${error.message}`);
  }

  return ((data ?? []) as DbMedicalCaseRow[]).map((row) => ({
    id: row.id,
    clubId: row.club_id,
    playerId: row.player_id,
    reportedDate: row.reported_date,
    expectedReturnDate: row.expected_return_date ?? null,
    phase: normalizeMedicalPhase(row.phase),
    diagnosisPrivate: row.diagnosis_private ?? null,
    coachGuidance: row.coach_guidance ?? null,
    createdBy: row.created_by ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function loadMedicalWorkspaceData(
  supabase: SupabaseClient,
  clubId: string
): Promise<MedicalWorkspaceData> {
  const [teamsRes, playersRes, cases] = await Promise.all([
    supabase
      .from("teams")
      .select("id, age_group, name")
      .eq("club_id", clubId)
      .order("age_group", { ascending: true }),
    supabase
      .from("players")
      .select(
        "id, team_id, full_name, jersey_number, position, availability_status, availability_note"
      )
      .eq("club_id", clubId)
      .order("jersey_number", { ascending: true, nullsFirst: false }),
    loadMedicalCases(supabase, clubId),
  ]);

  if (teamsRes.error) {
    throw new Error(`Ploegen laden mislukt: ${teamsRes.error.message}`);
  }
  if (playersRes.error) {
    throw new Error(`Spelers laden mislukt: ${playersRes.error.message}`);
  }

  const teamByUuid = new Map<string, { ageGroup: string; name: string }>();
  for (const row of (teamsRes.data ?? []) as Array<{
    id: string;
    age_group: string;
    name: string;
  }>) {
    teamByUuid.set(row.id, {
      ageGroup: (row.age_group ?? "").trim() || row.name,
      name: row.name,
    });
  }

  const players: MedicalPlayerSummary[] = [];
  for (const row of (playersRes.data ?? []) as Array<{
    id: string;
    team_id: string;
    full_name: string;
    jersey_number: number | null;
    position: string;
    availability_status: string;
    availability_note: string | null;
  }>) {
    const team = teamByUuid.get(row.team_id);
    if (!team) continue;
    players.push({
      id: row.id,
      teamId: row.team_id,
      teamUuid: row.team_id,
      teamName: team.name,
      ageGroup: team.ageGroup,
      name: row.full_name,
      jerseyNumber: Number(row.jersey_number ?? 0),
      position: normalizePosition(row.position),
      availabilityStatus: normalizeAvailabilityStatus(row.availability_status),
      availabilityNote: row.availability_note ?? null,
    });
  }

  players.sort((a, b) => {
    const teamCmp = compareTeamLabels(a.teamName, b.teamName, a.ageGroup, b.ageGroup);
    if (teamCmp !== 0) return teamCmp;
    const jerseyA = a.jerseyNumber > 0 ? a.jerseyNumber : 999;
    const jerseyB = b.jerseyNumber > 0 ? b.jerseyNumber : 999;
    if (jerseyA !== jerseyB) return jerseyA - jerseyB;
    return a.name.localeCompare(b.name, "nl", { sensitivity: "base" });
  });

  return { players, cases };
}

export async function saveMedicalCaseInDb(
  supabase: SupabaseClient,
  clubId: string,
  userId: string,
  input: SaveMedicalCaseInput
): Promise<MedicalMutationResult> {
  const cleanReportedDate = input.reportedDate.trim() || new Date().toISOString().slice(0, 10);
  const cleanExpectedReturn = input.expectedReturnDate?.trim() || null;
  const cleanDiagnosis = input.diagnosisPrivate?.trim() || null;
  const cleanGuidance = input.coachGuidance?.trim() || null;
  const nowIso = new Date().toISOString();

  let savedCaseId: string;

  if (input.id) {
    const { data, error } = await supabase
      .from("medical_cases")
      .update({
        player_id: input.playerId,
        reported_date: cleanReportedDate,
        expected_return_date: cleanExpectedReturn,
        phase: input.phase,
        diagnosis_private: cleanDiagnosis,
        coach_guidance: cleanGuidance,
        updated_at: nowIso,
      })
      .eq("id", input.id)
      .eq("club_id", clubId)
      .select("id")
      .single();

    if (error || !data) {
      throw new Error(
        `Medisch dossier bijwerken mislukt: ${error?.message ?? "geen schrijfrechten op dit dossier"}`
      );
    }
    savedCaseId = String(data.id);
  } else {
    const { data, error } = await supabase
      .from("medical_cases")
      .insert({
        club_id: clubId,
        player_id: input.playerId,
        reported_date: cleanReportedDate,
        expected_return_date: cleanExpectedReturn,
        phase: input.phase,
        diagnosis_private: cleanDiagnosis,
        coach_guidance: cleanGuidance,
        created_by: userId,
        updated_at: nowIso,
      })
      .select("id")
      .single();

    if (error || !data) {
      throw new Error(
        `Medisch dossier aanmaken mislukt: ${error?.message ?? "geen schrijfrechten"}`
      );
    }
    savedCaseId = String(data.id);
  }

  if (!input.syncAvailability) {
    return { availabilitySynced: false };
  }

  const { error: syncErr } = await supabase.rpc("sync_medical_case_availability", {
    target_case_id: savedCaseId,
  });

  if (syncErr) {
    return {
      availabilitySynced: false,
      warning: `Het medisch dossier is opgeslagen, maar de beschikbaarheidsstatus op de spelerskaart kon niet automatisch worden bijgewerkt (${syncErr.message}).`,
    };
  }

  return { availabilitySynced: true };
}

export async function deleteMedicalCaseInDb(
  supabase: SupabaseClient,
  clubId: string,
  caseId: string
): Promise<void> {
  const { data, error } = await supabase
    .from("medical_cases")
    .delete()
    .eq("id", caseId)
    .eq("club_id", clubId)
    .select("id");

  if (error || !data || data.length === 0) {
    throw new Error(
      `Medisch dossier verwijderen mislukt: ${error?.message ?? "dossier niet gevonden of geen rechten"}`
    );
  }
}

export async function savePlayerInDb(
  supabase: SupabaseClient,
  clubId: string,
  teamMapping: TeamMapping,
  input: SavePlayerInput
): Promise<void> {
  const teamUuid = resolveTeamUuid(input.teamId, teamMapping);
  if (!teamUuid) {
    throw new Error(`Geen ploeg-ID gevonden in Supabase voor ${input.teamId}.`);
  }

  const cleanNote = input.injuryNote?.trim() || null;
  const normalizedJersey =
    Number.isFinite(input.jerseyNumber) && input.jerseyNumber > 0
      ? Math.min(99, Math.round(input.jerseyNumber))
      : null;

  const basePayload = {
    full_name: input.name.trim(),
    jersey_number: normalizedJersey,
    position: input.position,
    minutes_played_season: Math.max(0, Math.round(input.minutesPlayedSeason)),
    availability_status: cleanNote ? AVAILABILITY_INJURED : AVAILABILITY_FIT,
    availability_note: cleanNote,
    promotion_ready: Boolean(input.promotionReady),
  };

  if (input.id) {
    // team_id bewust weglaten bij UPDATE zodat de hoofdploeg intact blijft
    // en trigger trg_prevent_unauthorized_player_team_change nooit afgaat voor 2e-ploegtrainers.
    const { data, error } = await supabase
      .from("players")
      .update(basePayload)
      .eq("id", input.id)
      .eq("club_id", clubId)
      .select("id");

    if (error) throw new Error(`Speler opslaan mislukt: ${error.message}`);
    if (!data || data.length === 0) {
      throw new Error(
        "Speler opslaan mislukt: speler niet gevonden of je hebt geen schrijfrechten."
      );
    }
  } else {
    const { data: inserted, error } = await supabase
      .from("players")
      .insert({ ...basePayload, club_id: clubId, team_id: teamUuid })
      .select("id")
      .single();

    if (error || !inserted) {
      throw new Error(`Speler toevoegen mislukt: ${error?.message ?? "onbekende fout"}`);
    }

    // Expliciete koppeling in public.team_players (er is geen auto-insert trigger op players)
    const { error: linkErr } = await supabase
      .from("team_players")
      .upsert(
        {
          club_id: clubId,
          team_id: teamUuid,
          player_id: inserted.id,
          is_primary: true,
        },
        { onConflict: "team_id,player_id", ignoreDuplicates: true }
      );

    if (linkErr) {
      // Eventuele losse spelerrij weer opruimen
      await supabase
        .from("players")
        .delete()
        .eq("id", inserted.id)
        .eq("club_id", clubId);
      throw new Error(`Speler koppelen aan ploeg mislukt: ${linkErr.message}`);
    }
  }

  await touchTeamTimestamp(supabase, teamUuid);
}

export async function linkPlayerToTeamInDb(
  supabase: SupabaseClient,
  clubId: string,
  teamMapping: TeamMapping,
  teamId: AgeGroup,
  playerId: string
): Promise<void> {
  const teamUuid = resolveTeamUuid(teamId, teamMapping);
  if (!teamUuid) {
    throw new Error(`Geen ploeg-ID gevonden in Supabase voor ${teamId}.`);
  }

  const { error } = await supabase
    .from("team_players")
    .upsert(
      {
        club_id: clubId,
        team_id: teamUuid,
        player_id: playerId,
        is_primary: false,
      },
      { onConflict: "team_id,player_id", ignoreDuplicates: true }
    );

  if (error) {
    throw new Error(`Speler koppelen aan ploeg mislukt: ${error.message}`);
  }

  await touchTeamTimestamp(supabase, teamUuid);
}

export async function unlinkPlayerFromTeamInDb(
  supabase: SupabaseClient,
  clubId: string,
  teamMapping: TeamMapping,
  teamId: AgeGroup,
  playerId: string
): Promise<void> {
  const teamUuid = resolveTeamUuid(teamId, teamMapping);
  if (!teamUuid) {
    throw new Error(`Geen ploeg-ID gevonden in Supabase voor ${teamId}.`);
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("team_players")
    .select("id, is_primary")
    .eq("club_id", clubId)
    .eq("team_id", teamUuid)
    .eq("player_id", playerId)
    .maybeSingle();

  if (fetchErr) {
    throw new Error(`Ploegkoppeling controleren mislukt: ${fetchErr.message}`);
  }
  if (!existing) {
    throw new Error("Deze speler is niet gekoppeld aan deze ploeg.");
  }
  if (existing.is_primary) {
    throw new Error(
      "Je kunt een speler niet ontkoppelen uit zijn hoofdploeg. Verwijder de speler definitief of wijzig eerst de hoofdploeg."
    );
  }

  const { data: deleted, error: delErr } = await supabase
    .from("team_players")
    .delete()
    .eq("id", existing.id)
    .eq("club_id", clubId)
    .select("id");

  if (delErr || !deleted || deleted.length === 0) {
    throw new Error(
      `Speler ontkoppelen mislukt: ${delErr?.message ?? "geen rechten op deze ploeg"}`
    );
  }

  await touchTeamTimestamp(supabase, teamUuid);
}

export async function deletePlayerInDb(
  supabase: SupabaseClient,
  clubId: string,
  playerId: string
): Promise<void> {
  const { data, error } = await supabase
    .from("players")
    .delete()
    .eq("id", playerId)
    .eq("club_id", clubId)
    .select("id");

  if (error) throw new Error(`Speler verwijderen mislukt: ${error.message}`);
  if (!data || data.length === 0) {
    throw new Error(
      "Speler verwijderen mislukt: alleen de hoofdploegtrainer, TVJO of clubbeheerder mag een speler definitief verwijderen."
    );
  }
}

export async function updateAttendanceInDb(
  supabase: SupabaseClient,
  clubId: string,
  trainingId: string,
  playerId: string,
  status: AttendanceStatus,
  rpe: number,
  teamUuid?: string
): Promise<void> {
  const safeRpe = Math.max(1, Math.min(10, Math.round(rpe)));
  const nowIso = new Date().toISOString();

  const { data: existing, error: findErr } = await supabase
    .from("attendance_records")
    .select("id")
    .eq("training_id", trainingId)
    .eq("player_id", playerId)
    .maybeSingle();

  if (findErr) throw new Error(`Aanwezigheid opzoeken mislukt: ${findErr.message}`);

  if (existing?.id) {
    const { error: updErr } = await supabase
      .from("attendance_records")
      .update({ status, rpe: safeRpe, updated_at: nowIso })
      .eq("id", existing.id)
      .eq("club_id", clubId);
    if (updErr) throw new Error(`Aanwezigheid bijwerken mislukt: ${updErr.message}`);
  } else {
    const { error: insErr } = await supabase.from("attendance_records").insert({
      club_id: clubId,
      training_id: trainingId,
      player_id: playerId,
      status,
      rpe: safeRpe,
      updated_at: nowIso,
    });
    if (insErr) throw new Error(`Aanwezigheid opslaan mislukt: ${insErr.message}`);
  }

  // Status van de speler netjes mee synchroniseren (blessure ↔ fit; team_id blijft ongewijzigd)
  if (status === "injury") {
    const { data: playerRow } = await supabase
      .from("players")
      .select("availability_note")
      .eq("id", playerId)
      .maybeSingle();

    await supabase
      .from("players")
      .update({
        availability_status: AVAILABILITY_INJURED,
        availability_note: playerRow?.availability_note || "Blessure gemeld op training",
      })
      .eq("id", playerId)
      .eq("club_id", clubId);
  } else if (status === "present") {
    const { data: playerRow } = await supabase
      .from("players")
      .select("availability_status, availability_note")
      .eq("id", playerId)
      .maybeSingle();

    if (
      playerRow &&
      (isInjuredStatus(playerRow.availability_status) || Boolean(playerRow.availability_note))
    ) {
      await supabase
        .from("players")
        .update({
          availability_status: AVAILABILITY_FIT,
          availability_note: null,
        })
        .eq("id", playerId)
        .eq("club_id", clubId);
    }
  }

  if (teamUuid) {
    await touchTeamTimestamp(supabase, teamUuid);
  }
}

export async function createTrainingInDb(
  supabase: SupabaseClient,
  clubId: string,
  userId: string,
  teamMapping: TeamMapping,
  themeMapping: ThemeMapping,
  currentPlayers: Player[],
  input: CreateTrainingInput
): Promise<void> {
  const teamUuid = resolveTeamUuid(input.teamId, teamMapping);
  if (!teamUuid) {
    throw new Error(`Geen ploeg-ID gevonden in Supabase voor ${input.teamId}.`);
  }

  const { data: inserted, error: trErr } = await supabase
    .from("trainings")
    .insert({
      club_id: clubId,
      team_id: teamUuid,
      training_date: input.date,
      title: input.title.trim() || "Trainingssessie",
      duration_min: Math.max(15, Math.round(input.durationMin)),
      blocks: input.blocks,
      attachment_name: null,
      attachment_path: null,
      created_by: userId,
    })
    .select("id")
    .single();

  if (trErr || !inserted) {
    throw new Error(`Training opslaan mislukt: ${trErr?.message ?? "onbekende fout"}`);
  }

  const themeUuids = resolveThemeUuids(input.themeIds, themeMapping);
  if (themeUuids.length > 0) {
    const { error: ttErr } = await supabase.from("training_themes").insert(
      themeUuids.map((themeId) => ({
        training_id: inserted.id,
        theme_id: themeId,
      }))
    );
    if (ttErr) {
      throw new Error(`Thema's koppelen mislukt: ${ttErr.message}`);
    }
  }

  // Inclusief dubbelspelers uit public.team_players
  const teamPlayers = getTeamPlayers(currentPlayers, teamUuid, teamMapping);
  if (teamPlayers.length > 0) {
    const nowIso = new Date().toISOString();
    const { error: attErr } = await supabase.from("attendance_records").insert(
      teamPlayers.map((p) => ({
        club_id: clubId,
        training_id: inserted.id,
        player_id: p.id,
        status: p.injuryNote ? "injury" : "present",
        rpe: p.injuryNote ? 2 : 6,
        updated_at: nowIso,
      }))
    );
    if (attErr) {
      throw new Error(`Aanwezigheidslijst aanmaken mislukt: ${attErr.message}`);
    }
  }

  if (input.attachmentFile) {
    let uploaded: { path: string; name: string };
    try {
      uploaded = await uploadTrainingAttachment(
        supabase,
        clubId,
        teamUuid,
        inserted.id,
        input.attachmentFile
      );
    } catch (err) {
      await touchTeamTimestamp(supabase, teamUuid);
      const reason = err instanceof Error ? err.message : "onbekende uploadfout";
      throw new Error(
        `Training is opgeslagen, maar de bijlage kon niet worden geüpload (${reason}). Open de training via Bewerken om het opnieuw te proberen.`
      );
    }

    const { error: attUpdErr } = await supabase
      .from("trainings")
      .update({
        attachment_path: uploaded.path,
        attachment_name: uploaded.name,
      })
      .eq("id", inserted.id)
      .eq("club_id", clubId);

    if (attUpdErr) {
      await removeTrainingAttachment(supabase, uploaded.path);
      throw new Error(`Bijlage koppelen aan training mislukt: ${attUpdErr.message}`);
    }
  }

  await touchTeamTimestamp(supabase, teamUuid);
}

export async function updateTrainingInDb(
  supabase: SupabaseClient,
  clubId: string,
  teamMapping: TeamMapping,
  themeMapping: ThemeMapping,
  input: UpdateTrainingInput
): Promise<void> {
  const { data: currentRow, error: fetchErr } = await supabase
    .from("trainings")
    .select("team_id, attachment_path")
    .eq("id", input.id)
    .eq("club_id", clubId)
    .single();

  if (fetchErr || !currentRow) {
    throw new Error(`Training opzoeken mislukt: ${fetchErr?.message ?? "niet gevonden"}`);
  }

  const teamUuid = currentRow.team_id || resolveTeamUuid(input.teamId, teamMapping);
  const oldAttachmentPath = (currentRow.attachment_path as string | null) ?? null;

  let uploaded: { path: string; name: string } | null = null;
  if (input.attachmentFile) {
    if (!teamUuid) {
      throw new Error(`Geen ploeg-ID gevonden voor ${input.teamId}.`);
    }
    uploaded = await uploadTrainingAttachment(
      supabase,
      clubId,
      teamUuid,
      input.id,
      input.attachmentFile
    );
  }

  const updatePayload: {
    title: string;
    training_date: string;
    duration_min: number;
    blocks: TrainingBlock[];
    attachment_path?: string | null;
    attachment_name?: string | null;
  } = {
    title: input.title.trim() || "Trainingssessie",
    training_date: input.date,
    duration_min: Math.max(15, Math.round(input.durationMin)),
    blocks: input.blocks,
  };

  if (uploaded) {
    updatePayload.attachment_path = uploaded.path;
    updatePayload.attachment_name = uploaded.name;
  } else if (input.removeAttachment) {
    updatePayload.attachment_path = null;
    updatePayload.attachment_name = null;
  }

  const { error: updErr } = await supabase
    .from("trainings")
    .update(updatePayload)
    .eq("id", input.id)
    .eq("club_id", clubId);

  if (updErr) {
    if (uploaded) {
      await removeTrainingAttachment(supabase, uploaded.path);
    }
    throw new Error(`Training bijwerken mislukt: ${updErr.message}`);
  }

  if (oldAttachmentPath && (uploaded || input.removeAttachment)) {
    await removeTrainingAttachment(supabase, oldAttachmentPath);
  }

  const { error: delThemesErr } = await supabase
    .from("training_themes")
    .delete()
    .eq("training_id", input.id);
  if (delThemesErr) {
    throw new Error(`Oude thema's bijwerken mislukt: ${delThemesErr.message}`);
  }

  const themeUuids = resolveThemeUuids(input.themeIds, themeMapping);
  if (themeUuids.length > 0) {
    const { error: insThemesErr } = await supabase.from("training_themes").insert(
      themeUuids.map((themeId) => ({
        training_id: input.id,
        theme_id: themeId,
      }))
    );
    if (insThemesErr) {
      throw new Error(`Nieuwe thema's koppelen mislukt: ${insThemesErr.message}`);
    }
  }

  if (teamUuid) {
    await touchTeamTimestamp(supabase, teamUuid);
  }
}

export async function deleteTrainingInDb(
  supabase: SupabaseClient,
  clubId: string,
  trainingId: string
): Promise<void> {
  const { data: existing } = await supabase
    .from("trainings")
    .select("attachment_path")
    .eq("id", trainingId)
    .eq("club_id", clubId)
    .maybeSingle();

  const attachmentPath = (existing?.attachment_path as string | null) ?? null;

  await supabase.from("training_themes").delete().eq("training_id", trainingId);
  await supabase
    .from("attendance_records")
    .delete()
    .eq("training_id", trainingId)
    .eq("club_id", clubId);

  const { error } = await supabase
    .from("trainings")
    .delete()
    .eq("id", trainingId)
    .eq("club_id", clubId);
  if (error) throw new Error(`Training verwijderen mislukt: ${error.message}`);

  if (attachmentPath) {
    await removeTrainingAttachment(supabase, attachmentPath);
  }
}

export async function logMatchInDb(
  supabase: SupabaseClient,
  clubId: string,
  userId: string,
  teamMapping: TeamMapping,
  currentState: AcademyState,
  input: {
    teamId: AgeGroup;
    opponent: string;
    scoreFor: number;
    scoreAgainst: number;
    durationMinutes: number;
    starterIds: string[];
    goalScorerId?: string;
    assistProviderId?: string;
  }
): Promise<void> {
  const teamUuid = resolveTeamUuid(input.teamId, teamMapping);
  if (!teamUuid) {
    throw new Error(`Geen ploeg-ID gevonden in Supabase voor ${input.teamId}.`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: matchRow, error: matchErr } = await supabase
    .from("matches")
    .insert({
      club_id: clubId,
      team_id: teamUuid,
      match_date: today,
      opponent: input.opponent.trim() || "Tegenstander",
      is_home: true,
      score_for: Math.max(0, Math.round(input.scoreFor)),
      score_against: Math.max(0, Math.round(input.scoreAgainst)),
      duration_minutes: Math.max(10, Math.round(input.durationMinutes)),
      created_by: userId,
    })
    .select("id")
    .single();

  if (matchErr || !matchRow) {
    throw new Error(`Wedstrijd opslaan mislukt: ${matchErr?.message ?? "onbekende fout"}`);
  }

  // Inclusief dubbelspelers uit public.team_players
  const teamPlayers = getTeamPlayers(currentState.players, teamUuid, teamMapping);
  if (teamPlayers.length > 0) {
    const statRows = teamPlayers.map((p) => {
      const isStarter = input.starterIds.includes(p.id);
      const minutes = isStarter
        ? Math.round(input.durationMinutes * 0.8)
        : Math.round(input.durationMinutes * 0.25);
      return {
        club_id: clubId,
        match_id: matchRow.id,
        player_id: p.id,
        starter: isStarter,
        minutes,
        goals: p.id === input.goalScorerId ? 1 : 0,
        assists: p.id === input.assistProviderId ? 1 : 0,
      };
    });

    const { error: statsErr } = await supabase.from("match_stats").insert(statRows);
    if (statsErr) {
      throw new Error(`Speelminuten opslaan mislukt: ${statsErr.message}`);
    }

    await Promise.all(
      teamPlayers.map((p, idx) =>
        supabase
          .from("players")
          .update({
            minutes_played_season: p.minutesPlayedSeason + statRows[idx].minutes,
          })
          .eq("id", p.id)
          .eq("club_id", clubId)
      )
    );
  }

  const team = currentState.teams.find((t) => t.id === teamUuid || t.id === input.teamId);
  await supabase
    .from("teams")
    .update({
      season_matches_played: (team?.seasonMatchesPlayed ?? 0) + 1,
      last_updated_at: new Date().toISOString(),
    })
    .eq("id", teamUuid)
    .eq("club_id", clubId);
}

export async function updateMatchInDb(
  supabase: SupabaseClient,
  clubId: string,
  input: UpdateMatchInput
): Promise<void> {
  const { error } = await supabase
    .from("matches")
    .update({
      match_date: input.date,
      opponent: input.opponent.trim() || "Tegenstander",
      is_home: input.isHome,
      score_for: Math.max(0, Math.round(input.scoreFor)),
      score_against: Math.max(0, Math.round(input.scoreAgainst)),
    })
    .eq("id", input.id)
    .eq("club_id", clubId);
  if (error) throw new Error(`Wedstrijd bijwerken mislukt: ${error.message}`);
}

export async function deleteMatchInDb(
  supabase: SupabaseClient,
  clubId: string,
  currentState: AcademyState,
  teamMapping: TeamMapping,
  matchId: string
): Promise<void> {
  const targetMatch = currentState.matches.find((m) => m.id === matchId);

  const { data: statRows } = await supabase
    .from("match_stats")
    .select("player_id, minutes")
    .eq("match_id", matchId)
    .eq("club_id", clubId);

  if (statRows && statRows.length > 0) {
    await Promise.all(
      (statRows as Array<{ player_id: string; minutes: number }>).map(async (s) => {
        const player = currentState.players.find((p) => p.id === s.player_id);
        if (!player) return;
        const nextMinutes = Math.max(0, player.minutesPlayedSeason - Number(s.minutes ?? 0));
        await supabase
          .from("players")
          .update({ minutes_played_season: nextMinutes })
          .eq("id", s.player_id)
          .eq("club_id", clubId);
      })
    );
  }

  await supabase.from("match_stats").delete().eq("match_id", matchId).eq("club_id", clubId);

  const { error: delErr } = await supabase
    .from("matches")
    .delete()
    .eq("id", matchId)
    .eq("club_id", clubId);
  if (delErr) throw new Error(`Wedstrijd verwijderen mislukt: ${delErr.message}`);

  if (targetMatch) {
    const teamUuid = resolveTeamUuid(targetMatch.teamId, teamMapping);
    const team = currentState.teams.find((t) => t.id === teamUuid || t.id === targetMatch.teamId);
    if (teamUuid && team) {
      await supabase
        .from("teams")
        .update({
          season_matches_played: Math.max(0, team.seasonMatchesPlayed - 1),
          last_updated_at: new Date().toISOString(),
        })
        .eq("id", teamUuid)
        .eq("club_id", clubId);
    }
  }
}

export async function addEvaluationInDb(
  supabase: SupabaseClient,
  clubId: string,
  userId: string,
  teamMapping: TeamMapping,
  currentState: AcademyState,
  playerId: string,
  evalInput: Omit<PlayerEvaluation, "id" | "date">,
  contextTeamId?: AgeGroup
): Promise<void> {
  const player = currentState.players.find((p) => p.id === playerId);
  const teamUuid =
    (contextTeamId ? resolveTeamUuid(contextTeamId, teamMapping) : undefined) ??
    (player ? resolveTeamUuid(player.teamId, teamMapping) : undefined) ??
    null;
  const evalDate = new Date().toISOString().slice(0, 10);

  const { error } = await supabase.from("player_evaluations").insert({
    club_id: clubId,
    player_id: playerId,
    team_id: teamUuid,
    eval_date: evalDate,
    period_label: getCurrentPeriodLabel(evalDate),
    technical: Math.max(1, Math.min(5, Math.round(evalInput.technical))),
    tactical: Math.max(1, Math.min(5, Math.round(evalInput.tactical))),
    physical: Math.max(1, Math.min(5, Math.round(evalInput.physical))),
    mental: Math.max(1, Math.min(5, Math.round(evalInput.mental))),
    focus_point: evalInput.focusPoint?.trim() || "Algemene ontwikkeling",
    notes: evalInput.notes?.trim() || null,
    created_by: userId,
  });

  if (error) throw new Error(`Evaluatie opslaan mislukt: ${error.message}`);

  if (teamUuid) {
    await touchTeamTimestamp(supabase, teamUuid);
  }
}
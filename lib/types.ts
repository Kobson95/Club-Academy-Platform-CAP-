import type { PitchDiagramData } from "@/components/PitchDesigner";

export type UserRole = "trainer" | "tvjo";

export type AgeGroup = string;

export type PlayerPosition = "GK" | "DEF" | "MID" | "FWD";

export type AttendanceStatus = "present" | "injury" | "sick" | "school";

export interface UserAccount {
  id: string;
  name: string;
  email?: string;
  password?: string;
  pin?: string;
  role: UserRole;
  title: string;
  teamId?: AgeGroup;
}

export interface PlayerEvaluation {
  id: string;
  date: string;
  technical: number;
  tactical: number;
  physical: number;
  mental: number;
  focusPoint: string;
  notes?: string;
}

export interface Player {
  id: string;
  teamId: AgeGroup;
  name: string;
  jerseyNumber: number;
  position: PlayerPosition;
  minutesPlayedSeason: number;
  minutesPlayed?: number;
  goals?: number;
  assists?: number;
  injuryNote?: string;
  promotionReady?: boolean;
  evaluations: PlayerEvaluation[];
}

export interface AttendanceRecord {
  playerId: string;
  status: AttendanceStatus;
  rpe: number;
}

export interface TrainingAttachment {
  name?: string;
  dataUrl?: string;
  fileName?: string;
  fileType?: string;
  type?: string;
  mimeType?: string;
  size?: number;
  sizeKb?: number;
}

export interface TrainingBlock {
  id: string;
  part: string;
  title: string;
  durationMin: number;
  notes?: string;
  description?: string;
  fieldSize?: string;
  organization?: string;
  coachingPoints?: string;
  diagram?: PitchDiagramData;
}

export interface TrainingSession {
  id: string;
  teamId: AgeGroup;
  title: string;
  date: string;
  durationMin: number;
  themeIds: string[];
  blocks: TrainingBlock[];
  records: AttendanceRecord[];
  attachment?: TrainingAttachment;
}

export interface MatchPlayerStat {
  playerId: string;
  starter: boolean;
  minutes: number;
  goals: number;
  assists: number;
}

export interface MatchRecord {
  id: string;
  teamId: AgeGroup;
  date: string;
  opponent: string;
  isHome?: boolean;
  scoreFor: number;
  scoreAgainst: number;
  durationMinutes?: number;
  durationMin?: number;
  starterIds?: string[];
  goalScorerId?: string;
  assistProviderId?: string;
  goalScorerIds?: string[];
  assistProviderIds?: string[];
  minutesByPlayer?: Record<string, number>;
  stats?: MatchPlayerStat[];
}

export interface Team {
  id: AgeGroup;
  name: string;
  ageGroup?: string;
  themeCategory?: "U13" | "U15" | "U17";
  coachName: string;
  seasonMatchesPlayed: number;
  seasonMinutesPerMatch: number;
  lastUpdatedIso: string;
}

export interface RbfaTheme {
  id: string;
  category?: AgeGroup;
  phase: string;
  title: string;
  description?: string;
  ageGroups?: AgeGroup[];
  categories?: AgeGroup[];
}

export interface AcademyState {
  teams: Team[];
  players: Player[];
  trainings: TrainingSession[];
  matches: MatchRecord[];
}
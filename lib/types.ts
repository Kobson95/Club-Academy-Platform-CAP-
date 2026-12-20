import type { PitchDiagramData } from "@/components/PitchDesigner";

export type UserRole = "trainer" | "tvjo";

export type AgeGroup = "U13" | "U15" | "U17";

export type PlayerPosition = "GK" | "DEF" | "MID" | "FWD";

export type AttendanceStatus = "present" | "injury" | "sick" | "school";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string;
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
  injuryNote?: string;
  promotionReady: boolean;
  evaluations: PlayerEvaluation[];
}

export interface AttendanceRecord {
  playerId: string;
  status: AttendanceStatus;
  rpe: number;
}

export interface TrainingAttachment {
  fileName: string;
  dataUrl: string;
  mimeType?: string;
  sizeKb?: number;
  name?: string;
  type?: string;
  size?: number;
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
  isHome: boolean;
  scoreFor: number;
  scoreAgainst: number;
  durationMinutes: number;
  stats: MatchPlayerStat[];
  starterIds?: string[];
  goalScorerId?: string;
  assistProviderId?: string;
}

export interface Team {
  id: AgeGroup;
  name: string;
  coachName: string;
  seasonMatchesPlayed: number;
  seasonMinutesPerMatch: number;
  lastUpdatedIso: string;
}

export interface RbfaTheme {
  id: string;
  category: AgeGroup;
  phase: string;
  title: string;
  description: string;
}

export interface AcademyState {
  teams: Team[];
  players: Player[];
  trainings: TrainingSession[];
  matches: MatchRecord[];
}

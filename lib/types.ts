export type Role = "trainer" | "tvjo";

export type AgeGroup = "U13" | "U15" | "U17";

export type AttendanceStatus = "present" | "injury" | "sick" | "school";

export type RbfaPhase = "B+" | "B-" | "O+" | "O-";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  teamId?: AgeGroup; // Alleen voor trainers
  title: string;
}

export interface RbfaTheme {
  id: string;
  category: AgeGroup;
  phase: RbfaPhase;
  title: string;
  description: string;
}

export interface TrainingBlock {
  id: string;
  part: "Opwarming" | "Kern 1" | "Kern 2" | "Wedstrijdvorm";
  title: string;
  durationMin: number;
  coachingPoints: string;
}

export interface TrainingAttachment {
  fileName: string;
  fileType: string;
  dataUrl: string;
}

export interface Team {
  id: AgeGroup;
  name: string;
  coachName: string;
  lastUpdatedIso: string;
  seasonMatchesPlayed: number;
  seasonMinutesPerMatch: number;
}

export interface PlayerEvaluation {
  id: string;
  date: string;
  technical: number; // 1-5
  tactical: number;  // 1-5
  physical: number;  // 1-5
  mental: number;    // 1-5
  focusPoint: string;
}

export interface Player {
  id: string;
  teamId: AgeGroup;
  name: string;
  position: "GK" | "DEF" | "MID" | "FWD";
  jerseyNumber: number;
  minutesPlayedSeason: number;
  injuryNote?: string;
  promotionReady: boolean;
  evaluations: PlayerEvaluation[];
}

export interface AttendanceRecord {
  playerId: string;
  status: AttendanceStatus;
  rpe: number; // 1-10
}

export interface TrainingSession {
  id: string;
  teamId: AgeGroup;
  date: string;
  title: string;
  durationMin: number;
  themeIds: string[];
  blocks: TrainingBlock[];
  attachment?: TrainingAttachment;
  records: AttendanceRecord[];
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
}

export interface AcademyState {
  teams: Team[];
  players: Player[];
  trainings: TrainingSession[];
  matches: MatchRecord[];
}

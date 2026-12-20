import {
  AcademyState,
  AgeGroup,
  AttendanceStatus,
  Player,
  Team,
  TrainingSession,
  UserAccount,
} from "./types";

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: "usr-tvjo",
    name: "Jan De Ridder",
    email: "tvjo@clubcap.be",
    password: "demo",
    role: "tvjo",
    title: "TVJO (Technisch Verantwoordelijke)",
  },
  {
    id: "usr-u15",
    name: "Kevin De Smet",
    email: "u15@clubcap.be",
    password: "demo",
    role: "trainer",
    teamId: "U15",
    title: "Hoofdtrainer U15 IP",
  },
  {
    id: "usr-u13",
    name: "Bart Van den Broeck",
    email: "u13@clubcap.be",
    password: "demo",
    role: "trainer",
    teamId: "U13",
    title: "Hoofdtrainer U13 Elite",
  },
  {
    id: "usr-u17",
    name: "Pieter Vermeulen",
    email: "u17@clubcap.be",
    password: "demo",
    role: "trainer",
    teamId: "U17",
    title: "Hoofdtrainer U17 Gewestelijk",
  },
];

const NAMES_U13 = [
  "Liam Peeters", "Noah Janssens", "Lucas Maes", "Arthur Jacobs", "Louis Willems",
  "Milan Claes", "Finn Goossens", "Seppe Wouters", "Daan De Smet", "Sander Vermeulen",
  "Bram Mertens", "Viktor Peeters", "Jules Bakker", "Mats Van Der Berg"
];

const NAMES_U15 = [
  "Kobe Van Damme", "Senna De Vries", "Tibo Hermans", "Cédric Laurent", "Xander Bogaert",
  "Niels De Pauw", "Quinten Smets", "Rayan El Amrani", "Jorne Segers", "Matteo Rossi",
  "Casper Hendriks", "Stan Verhoeven", "Youssef Haddad", "Lukas Dubois"
];

const NAMES_U17 = [
  "Robbe Claessens", "Dries Van Der Linden", "Elias Martens", "Timo Janssen", "Amir Benali",
  "Gilles Declercq", "Joppe Kuipers", "Wout Reynders", "Senne Lambrechts", "Ruben Vos",
  "Nolan Simons", "Cedric De Meyer", "Mikael Kaya", "Thijs Meijer"
];

const POSITIONS: Array<Player["position"]> = [
  "GK", "DEF", "DEF", "DEF", "DEF",
  "MID", "MID", "MID", "MID", "MID",
  "FWD", "FWD", "FWD", "FWD"
];

function buildTeamPlayers(
  teamId: AgeGroup,
  names: string[],
  matchesPlayed: number,
  duration: number
): Player[] {
  const totalPossible = matchesPlayed * duration;
  return names.map((name, idx) => {
    const ratio =
      idx === 0 ? 0.92 :
      idx < 10 ? 0.72 + ((idx * 7) % 24) / 100 :
      0.38 + ((idx * 11) % 35) / 100;

    const baseTech = 3 + ((idx + (teamId === "U17" ? 1 : 0)) % 2);
    const baseTac = 2 + ((idx * 2) % 3);
    const basePhy = 3 + ((idx + 1) % 2);
    const baseMen = 3 + ((idx * 3) % 2);

    const growthBoost = idx === 5 || idx === 10 ? 1 : 0;
    const isInjured = (teamId === "U15" && idx === 6) || (teamId === "U17" && idx === 3);

    return {
      id: `${teamId.toLowerCase()}-p${idx + 1}`,
      teamId,
      name,
      position: POSITIONS[idx],
      jerseyNumber: idx + 1,
      minutesPlayedSeason: Math.round(totalPossible * Math.min(1, ratio)),
      injuryNote: isInjured
        ? teamId === "U15"
          ? "Hamstringverrekking (verwacht: 10 dagen)"
          : "Enkelverstuiking (revalidatie op veld)"
        : undefined,
      promotionReady: (teamId === "U15" && (idx === 5 || idx === 10)) || (teamId === "U13" && idx === 6),
      evaluations: [
        {
          id: `${teamId.toLowerCase()}-e1-${idx + 1}`,
          date: "2026-09-15",
          technical: Math.min(5, baseTech),
          tactical: Math.min(5, baseTac),
          physical: Math.min(5, basePhy),
          mental: Math.min(5, baseMen),
          focusPoint: "Eerste balaanname onder druk voorwaarts richten",
        },
        {
          id: `${teamId.toLowerCase()}-e2-${idx + 1}`,
          date: "2026-12-01",
          technical: Math.min(5, baseTech + (idx % 2 === 0 ? 1 : 0)),
          tactical: Math.min(5, baseTac + growthBoost),
          physical: Math.min(5, basePhy + (idx % 3 === 0 ? 1 : 0)),
          mental: Math.min(5, baseMen + growthBoost),
          focusPoint:
            idx % 2 === 0
              ? "Sneller omschakelen van balverlies naar druk"
              : "Communicatie en coaching in de rug van de linie",
        },
      ],
    };
  });
}

export function createSeedState(): AcademyState {
  const teams: Team[] = [
    {
      id: "U13",
      name: "U13 Elite",
      coachName: "Bart Van den Broeck",
      lastUpdatedIso: "2026-12-19T18:30:00Z",
      seasonMatchesPlayed: 10,
      seasonMinutesPerMatch: 60,
    },
    {
      id: "U15",
      name: "U15 IP",
      coachName: "Kevin De Smet",
      lastUpdatedIso: "2026-12-18T19:15:00Z",
      seasonMatchesPlayed: 10,
      seasonMinutesPerMatch: 80,
    },
    {
      id: "U17",
      name: "U17 Gewestelijk",
      coachName: "Pieter Vermeulen",
      lastUpdatedIso: "2026-12-10T17:00:00Z",
      seasonMatchesPlayed: 10,
      seasonMinutesPerMatch: 90,
    },
  ];

  const players: Player[] = [
    ...buildTeamPlayers("U13", NAMES_U13, 10, 60),
    ...buildTeamPlayers("U15", NAMES_U15, 10, 80),
    ...buildTeamPlayers("U17", NAMES_U17, 10, 90),
  ];

  const trainings: TrainingSession[] = (["U13", "U15", "U17"] as AgeGroup[]).map((teamId) => {
    const teamPlayers = players.filter((p) => p.teamId === teamId);
    const defaultThemes =
      teamId === "U13"
        ? ["u13-bplus-1", "u13-omin-1"]
        : teamId === "U15"
        ? ["u15-bplus-1", "u15-oplus-1"]
        : ["u17-bmin-1", "u17-omin-1"];

    return {
      id: `tr-${teamId.toLowerCase()}-1`,
      teamId,
      date: "2026-12-18",
      title: "Opbouw & Omschakeling",
      durationMin: 75,
      themeIds: defaultThemes,
      blocks: [
        {
          id: `blk-${teamId}-1`,
          part: "Opwarming",
          title: "Rondo 5v2 met omschakelprikkel",
          durationMin: 15,
          coachingPoints: "Open lichaamshouding, 1-2 raken, direct jagen bij balverlies.",
        },
        {
          id: `blk-${teamId}-2`,
          part: "Kern 1",
          title: "Positiespel 6v6 + 2 neutrale spelers",
          durationMin: 25,
          coachingPoints: "Driehoeken vormen en tussen de linies aanspelen.",
        },
        {
          id: `blk-${teamId}-3`,
          part: "Wedstrijdvorm",
          title: "8v8 op half veld met 5-seconden regel",
          durationMin: 35,
          coachingPoints: "Snel diep kijken na recuperatie, restverdediging bewaken.",
        },
      ],
      records: teamPlayers.map((p, i) => {
        const status: AttendanceStatus = p.injuryNote
          ? "injury"
          : i === 12
          ? "school"
          : "present";
        return {
          playerId: p.id,
          status,
          rpe: p.injuryNote ? 2 : 5 + (i % 4),
        };
      }),
    };
  });

  const matches = (["U13", "U15", "U17"] as AgeGroup[]).map((teamId) => {
    const team = teams.find((t) => t.id === teamId)!;
    const teamPlayers = players.filter((p) => p.teamId === teamId);
    return {
      id: `m-${teamId.toLowerCase()}-1`,
      teamId,
      date: "2026-12-19",
      opponent: teamId === "U13" ? "KVC Westerlo" : teamId === "U15" ? "OH Leuven" : "Lierse Kempenzonen",
      isHome: true,
      scoreFor: 3,
      scoreAgainst: 1,
      durationMinutes: team.seasonMinutesPerMatch,
      stats: teamPlayers.map((p, i) => ({
        playerId: p.id,
        starter: i < 11,
        minutes: i < 11 ? team.seasonMinutesPerMatch - 15 : 25,
        goals: i === 10 ? 2 : i === 7 ? 1 : 0,
        assists: i === 6 ? 1 : i === 11 ? 1 : 0,
      })),
    };
  });

  return { teams, players, trainings, matches };
}

import type { LeaderboardResponse, LeaderboardType } from '../quiz/types';

interface Rival { id: string; name: string; allTime: number; weekly: number; }

const RIVALS: Rival[] = [
  { id: 'rival-mira', name: 'Mira-chan', allTime: 18450, weekly: 4210 },
  { id: 'rival-ren', name: 'Ren.exe', allTime: 16380, weekly: 3890 },
  { id: 'rival-neko', name: 'NekoJack', allTime: 14920, weekly: 4520 },
  { id: 'rival-yuki', name: 'Yuki_0w0', allTime: 13110, weekly: 3360 },
  { id: 'rival-aiko', name: 'Aiko', allTime: 11840, weekly: 2980 },
  { id: 'rival-kaito', name: 'Kaito', allTime: 10640, weekly: 4870 },
  { id: 'rival-hikari', name: 'Hikari_99', allTime: 9540, weekly: 2510 },
  { id: 'rival-kaze', name: 'Kaze', allTime: 8420, weekly: 2180 },
  { id: 'rival-momo', name: 'Momo', allTime: 7310, weekly: 1940 },
  { id: 'rival-zed', name: 'ZedSensei', allTime: 6290, weekly: 1730 },
  { id: 'rival-tsuki', name: 'Tsuki', allTime: 5280, weekly: 1480 },
  { id: 'rival-kira', name: 'Kira', allTime: 4310, weekly: 1260 },
  { id: 'rival-nori', name: 'Nori', allTime: 3420, weekly: 980 },
  { id: 'rival-umi', name: 'Umi', allTime: 2580, weekly: 740 },
  { id: 'rival-aki', name: 'Aki', allTime: 1760, weekly: 520 },
  { id: 'rival-pon', name: 'Pon', allTime: 980, weekly: 310 },
];

/** Offline ranking for Mode Découverte; scores are explicitly simulated, never presented as official. */
export function buildDemoLeaderboard(type: LeaderboardType, bestScore: number, userName: string): LeaderboardResponse {
  const mode = type === 'weekly' ? 'weekly' : 'allTime';
  const rows = RIVALS.map(rival => ({ id: rival.id, name: rival.name, score: rival[mode] }));
  if (bestScore > 0) rows.push({ id: 'me', name: userName, score: bestScore });
  rows.sort((a, b) => b.score - a.score);
  const entries = rows.map((row, index) => ({
    rank: index + 1, user_id: row.id, username: row.name, avatar_url: null, score: row.score,
  }));
  const myIndex = rows.findIndex(row => row.id === 'me');
  const me = myIndex < 0 ? undefined : {
    user_id: 'me', rank: myIndex + 1, score: rows[myIndex].score,
    points_to_next: myIndex > 0 ? rows[myIndex - 1].score - rows[myIndex].score : null,
  };
  return { type, entries, me };
}

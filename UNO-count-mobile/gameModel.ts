import type { Language, TranslationKey } from './i18n';

export type Mode = 'penalty' | 'classic';
export type Screen = 'setup' | 'game';
export type GameStatus = 'playing' | 'over-limit' | 'finished';

export type BurnAnnouncement = {
  playerNames: { id: string; name: string; color: string }[];
  targetScore: number;
};

export type Player = {
  id: string;
  name: string;
  color: string;
};

export type Round = {
  id: string;
  winnerId: string;
  scores: Record<string, number>;
};

export type GameState = {
  screen: Screen;
  mode: Mode;
  targetScore: number;
  startingTargetScore: number;
  players: Player[];
  rounds: Round[];
  status: GameStatus;
  winnerId: string | null;
};

export type PlayerStanding = Player & {
  total: number;
  wins: number;
  burns: number;
  toBurn: number;
};

export const STORAGE_KEY = 'uno_count_mobile_game_v1';
export const PREFERENCES_STORAGE_KEY = 'roundkeeper_preferences_v1';

export const LANGUAGES: Language[] = ['en', 'uk', 'de', 'es', 'fr'];
export const LANGUAGE_LABEL_KEYS: Record<Language, TranslationKey> = {
  en: 'english',
  uk: 'ukrainian',
  de: 'german',
  es: 'spanish',
  fr: 'french',
};

export const darkPalette = {
  background: '#10131b',
  surface: '#1b2030',
  elevated: '#171b27',
  mutedSurface: '#252b3d',
  input: '#11141d',
  border: '#292f42',
  text: '#ffffff',
  muted: '#9da3b4',
};

export const lightPalette = {
  background: '#f3f5fa',
  surface: '#ffffff',
  elevated: '#ffffff',
  mutedSurface: '#e8ebf2',
  input: '#f8f9fc',
  border: '#d8dce6',
  text: '#202431',
  muted: '#656d7d',
};

export type ThemePalette = typeof darkPalette;

export const COLORS = [
  '#e53935',
  '#1976d2',
  '#2e7d32',
  '#fbc02d',
  '#8e24aa',
  '#f57c00',
  '#00897b',
  '#d81b60',
  '#3949ab',
  '#7cb342',
  '#ff8f00',
  '#ff5722',
];

export const initialState: GameState = {
  screen: 'setup',
  mode: 'penalty',
  targetScore: 500,
  startingTargetScore: 500,
  players: [],
  rounds: [],
  status: 'playing',
  winnerId: null,
};

export function getStats(source: GameState) {
  const totals: Record<string, number> = {};
  const wins: Record<string, number> = {};
  const burns: Record<string, number> = {};
  source.players.forEach((player) => {
    totals[player.id] = 0;
    wins[player.id] = 0;
    burns[player.id] = 0;
  });

  source.rounds.forEach((round) => {
    if (round.winnerId in wins) {
      wins[round.winnerId] += 1;
    }

    source.players.forEach((player) => {
      const total = totals[player.id] + (round.scores[player.id] || 0);
      if (source.mode === 'penalty' && total === source.targetScore) {
        totals[player.id] = 0;
        burns[player.id] += 1;
      } else {
        totals[player.id] = total;
      }
    });
  });

  return [...source.players]
    .map((player): PlayerStanding => ({
      ...player,
      total: totals[player.id] || 0,
      wins: wins[player.id] || 0,
      burns: burns[player.id] || 0,
      toBurn: source.targetScore - (totals[player.id] || 0),
    }))
    .sort(
      (a, b) =>
        (source.mode === 'penalty' ? a.total - b.total : b.total - a.total) ||
        b.wins - a.wins,
    );
}

export function getRoundBurns(source: GameState): Record<string, Record<string, boolean>> {
  const totals: Record<string, number> = {};
  const roundBurns: Record<string, Record<string, boolean>> = {};
  source.players.forEach((player) => {
    totals[player.id] = 0;
  });

  source.rounds.forEach((round) => {
    const burnsInRound: Record<string, boolean> = {};
    source.players.forEach((player) => {
      const total = totals[player.id] + (round.scores[player.id] || 0);
      if (source.mode === 'penalty' && total === source.targetScore) {
        totals[player.id] = 0;
        burnsInRound[player.id] = true;
      } else {
        totals[player.id] = total;
      }
    });
    roundBurns[round.id] = burnsInRound;
  });
  return roundBurns;
}

export function getProgressColor(progressPercent: number): string {
  const progress = Math.max(0, Math.min(1, progressPercent / 100));
  const start = { red: 46, green: 125, blue: 50 };
  const end = { red: 211, green: 47, blue: 47 };
  const red = Math.round(start.red + (end.red - start.red) * progress);
  const green = Math.round(start.green + (end.green - start.green) * progress);
  const blue = Math.round(start.blue + (end.blue - start.blue) * progress);
  return `rgb(${red}, ${green}, ${blue})`;
}

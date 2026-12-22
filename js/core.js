/**
 * UNO SCORE TRACKER
 * Повнофункціональний веб-додаток для підрахунку балів у грі UNO
 */

// ==========================================================================
// КОНФІГУРАЦІЯ ТА КОЛЬОРИ
// ==========================================================================

const PLAYER_COLORS = [
  { name: 'Червоний', hex: '#e53935', icon: '🔴' },
  { name: 'Синій', hex: '#1976d2', icon: '🔵' },
  { name: 'Зелений', hex: '#2e7d32', icon: '🟢' },
  { name: 'Жовтий', hex: '#fbc02d', icon: '🟡' },
  { name: 'Фіолетовий', hex: '#8e24aa', icon: '🟣' },
  { name: 'Помаранчевий', hex: '#f57c00', icon: '🟠' },
  { name: 'Бірюзовий', hex: '#00897b', icon: '🩵' },
  { name: 'Рожевий', hex: '#d81b60', icon: '🩷' },
  { name: 'Індиго', hex: '#3949ab', icon: '🔷' },
  { name: 'Лайм', hex: '#7cb342', icon: '🍏' },
  { name: 'Бурштиновий', hex: '#ff8f00', icon: '🔶' },
  { name: 'Кораловий', hex: '#ff5722', icon: '🪸' }
];

const STORAGE_KEYS = {
  CURRENT_GAME: 'uno_current_game_v1',
  SAVED_GAMES: 'uno_saved_games_v1',
  RECENT_PLAYERS: 'uno_recent_players_v1'
};

// ==========================================================================
// СТАН ДОДАТКУ
// ==========================================================================

let appState = {
  // Налаштування гри
  mode: 'penalty', // 'penalty' або 'classic'
  targetScore: 500,
  startingTargetScore: 500,
  players: [], // [{ id, name, color, icon }]
  rounds: [],  // [{ id, roundNum, winnerId, scores: { playerId: number }, timestamp }]
  status: 'setup', // 'setup', 'playing', 'gameover'
  winnerId: null,
  activeView: 'cards', // 'cards' або 'table'
  currentScreen: 'setupScreen',
  screenScrollY: 0,
  screenScrollPositions: {},
  currentModal: null
};

// Тимчасовий стан модальних вікон
let roundModalState = {
  isEditing: false,
  editingRoundId: null,
  selectedWinnerId: null,
  scores: {} // { playerId: number }
};

let calcState = {
  playerId: null,
  cards: [], // [{ val: number, label: string }]
  total: 0
};

let modalScrollPosition = null;

let currentColorIndex = 0;

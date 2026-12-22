import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { getLocales } from 'expo-localization';
import { useEffect, useMemo, useState } from 'react';
import { Alert, SafeAreaView, Share, useColorScheme } from 'react-native';
import GameScreen from './components/GameScreen';
import SettingsModal from './components/SettingsModal';
import SetupScreen from './components/SetupScreen';
import {
  COLORS,
  darkPalette,
  getStats,
  initialState,
  LANGUAGES,
  lightPalette,
  PREFERENCES_STORAGE_KEY,
  STORAGE_KEY,
  type BurnAnnouncement,
  type GameState,
  type Mode,
} from './gameModel';
import {
  translate,
  type Language,
  type LanguagePreference,
  type ThemePreference,
  type TranslationKey,
} from './i18n';
import { createStyles } from './styles';

export default function App() {
  const [game, setGame] = useState<GameState>(initialState);
  const [languagePreference, setLanguagePreference] =
    useState<LanguagePreference>('system');
  const [themePreference, setThemePreference] = useState<ThemePreference>('system');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [colorPickerPlayerId, setColorPickerPlayerId] = useState<string | null>(null);
  const [burnAnnouncement, setBurnAnnouncement] = useState<BurnAnnouncement | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const systemColorScheme = useColorScheme();
  const systemLanguage = getLocales()[0]?.languageCode?.toLowerCase();
  const supportedSystemLanguage = LANGUAGES.includes(systemLanguage as Language)
    ? (systemLanguage as Language)
    : 'en';
  const language =
    languagePreference === 'system' ? supportedSystemLanguage : languagePreference;
  const isDark =
    themePreference === 'system'
      ? systemColorScheme === 'dark'
      : themePreference === 'dark';
  const palette = isDark ? darkPalette : lightPalette;
  const styles = useMemo(() => createStyles(palette), [palette]);
  const t = (key: TranslationKey, values?: Record<string, string | number>) =>
    translate(language, key, values);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(PREFERENCES_STORAGE_KEY),
    ]).then(([value, storedPreferences]) => {
      if (value) {
        try {
          const stored = JSON.parse(value) as Partial<GameState>;
          const usedColors = new Set<string>();
          const players = (Array.isArray(stored.players) ? stored.players : []).map(
            (player, index) => {
              const color =
                COLORS.includes(player.color) && !usedColors.has(player.color)
                  ? player.color
                  : COLORS.find((candidate) => !usedColors.has(candidate)) ??
                    COLORS[index % COLORS.length];
              usedColors.add(color);
              return { ...player, color };
            },
          );
          const storedStartingTargetScore = stored.startingTargetScore;
          const startingTargetScore =
            typeof storedStartingTargetScore === 'number' &&
            Number.isSafeInteger(storedStartingTargetScore) &&
            storedStartingTargetScore > 0
              ? storedStartingTargetScore
              : stored.screen === 'setup'
                ? stored.targetScore ?? initialState.targetScore
                : initialState.targetScore;
          setGame({
            ...initialState,
            ...stored,
            players,
            startingTargetScore,
            status: stored.status ?? 'playing',
            winnerId: stored.winnerId ?? null,
          });
        } catch {
          setGame(initialState);
        }
      }

      if (storedPreferences) {
        try {
          const preferences = JSON.parse(storedPreferences) as {
            language?: LanguagePreference;
            theme?: ThemePreference;
          };
          if (
            preferences.language === 'system' ||
            LANGUAGES.includes(preferences.language as Language)
          ) {
            setLanguagePreference(preferences.language as LanguagePreference);
          }
          if (
            preferences.theme === 'system' ||
            preferences.theme === 'light' ||
            preferences.theme === 'dark'
          ) {
            setThemePreference(preferences.theme);
          }
        } catch {
          setLanguagePreference('system');
          setThemePreference('system');
        }
      }
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (hydrated) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(game)).catch(() => {});
      AsyncStorage.setItem(
        PREFERENCES_STORAGE_KEY,
        JSON.stringify({ language: languagePreference, theme: themePreference }),
      ).catch(() => {});
    }
  }, [game, hydrated, languagePreference, themePreference]);

  const addPlayer = () => {
    const name = playerName.trim();
    if (!name) return;
    if (game.players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
      Alert.alert(t('duplicatePlayerTitle'), t('duplicatePlayerMessage'));
      return;
    }
    if (game.players.length >= 12) {
      Alert.alert(t('maxPlayersTitle'), t('maxPlayersMessage'));
      return;
    }

    const availableColor = COLORS.find(
      (color) => !game.players.some((player) => player.color === color),
    );
    if (!availableColor) {
      Alert.alert(t('noColorsTitle'), t('noColorsMessage'));
      return;
    }

    setGame((current) => ({
      ...current,
      players: [
        ...current.players,
        {
          id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name,
          color: availableColor,
        },
      ],
    }));
    setPlayerName('');
  };

  const removePlayer = (playerId: string) => {
    setGame((current) => ({
      ...current,
      players: current.players.filter((player) => player.id !== playerId),
    }));
  };

  const updatePlayerColor = (playerId: string, color: string) => {
    if (game.players.some((player) => player.id !== playerId && player.color === color)) {
      return;
    }

    setGame((current) => ({
      ...current,
      players: current.players.map((player) =>
        player.id === playerId ? { ...player, color } : player,
      ),
    }));
    setColorPickerPlayerId(null);
  };

  const startGame = () => {
    if (game.players.length < 2) {
      Alert.alert(t('minPlayersTitle'), t('minPlayersMessage'));
      return;
    }
    setGame((current) => ({
      ...current,
      screen: 'game',
      targetScore: current.startingTargetScore,
      rounds: [],
      status: 'playing',
      winnerId: null,
    }));
  };

  const saveRound = (
    winnerId: string | null,
    roundScores: Record<string, number>,
    editingRoundId: string | null,
  ): boolean => {
    if (!editingRoundId && game.status !== 'playing') return false;
    if (editingRoundId && !game.rounds.some((round) => round.id === editingRoundId)) {
      return false;
    }
    if (!winnerId) {
      Alert.alert(t('chooseWinnerTitle'), t('chooseWinnerMessage'));
      return false;
    }

    const scores = { ...roundScores };
    if (game.mode === 'penalty') {
      scores[winnerId] =
        roundScores[winnerId] && roundScores[winnerId] < 0
          ? roundScores[winnerId]
          : 0;
    } else {
      scores[winnerId] = game.players.reduce(
        (sum, player) => (player.id === winnerId ? sum : sum + (scores[player.id] || 0)),
        0,
      );
    }

    const updatedRound = {
      id: editingRoundId ?? `r_${Date.now()}`,
      winnerId,
      scores,
    };
    const nextRounds = editingRoundId
      ? game.rounds.map((round) =>
          round.id === editingRoundId ? updatedRound : round,
        )
      : [...game.rounds, updatedRound];
    const nextGame: GameState = {
      ...game,
      rounds: nextRounds,
    };

    const burnedPlayers =
      !editingRoundId && game.mode === 'penalty'
        ? game.players.filter((player) => {
            const scoreBeforeRound = game.rounds.reduce((total, round) => {
              const nextTotal = total + (round.scores[player.id] || 0);
              return nextTotal === game.targetScore ? 0 : nextTotal;
            }, 0);
            return scoreBeforeRound + (updatedRound.scores[player.id] || 0) ===
              game.targetScore;
          })
        : [];

    const ranked = getStats(nextGame);
    if (game.mode === 'penalty') {
      nextGame.status = ranked.some((player) => player.total > game.targetScore)
        ? 'over-limit'
        : 'playing';
      nextGame.winnerId = null;
    } else {
      const winner = ranked.find((player) => player.total >= game.targetScore);
      nextGame.status = winner ? 'finished' : 'playing';
      nextGame.winnerId = winner?.id ?? null;
    }

    setGame(nextGame);
    if (burnedPlayers.length > 0) {
      setBurnAnnouncement({
        playerNames: burnedPlayers,
        targetScore: game.targetScore,
      });
    }
    return true;
  };

  const continueAfterLimit = (extensionAmount: number) => {
    const targetScore = game.targetScore + extensionAmount;
    if (
      !Number.isSafeInteger(extensionAmount) ||
      extensionAmount <= 0 ||
      !Number.isSafeInteger(targetScore)
    ) {
      return;
    }

    const nextGame: GameState = {
      ...game,
      targetScore,
      status: 'playing',
    };
    if (getStats(nextGame).some((player) => player.total > nextGame.targetScore)) {
      nextGame.status = 'over-limit';
    }
    setGame(nextGame);
  };

  const finishAfterLimit = () => {
    const winner = getStats(game)[0];
    if (!winner) return;
    setGame((current) => ({
      ...current,
      status: 'finished',
      winnerId: winner.id,
    }));
  };

  const undoRound = () => {
    if (!game.rounds.length) return;
    setGame((current) => ({
      ...current,
      rounds: current.rounds.slice(0, -1),
    }));
  };

  const newGame = () => {
    Alert.alert(t('newGameTitle'), t('newGameMessage'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('newGame'),
        style: 'destructive',
        onPress: () =>
          setGame((current) => ({
            ...current,
            screen: 'setup',
            targetScore: current.startingTargetScore,
            rounds: [],
            status: 'playing',
            winnerId: null,
          })),
      },
    ]);
  };

  const shareResults = async () => {
    const ranked = getStats(game);
    const text =
      `${t('resultsTitle')}\n\n` +
      ranked
        .map((player, index) => `${index + 1}. ${player.name}: ${player.total} ${t('pointsUnit')}`)
        .join('\n') +
      `\n\n${t('roundsPlayed', { count: game.rounds.length })}`;
    await Share.share({ title: t('resultsTitle'), message: text });
  };

  return (
    <>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        {game.screen === 'setup' ? (
          <SetupScreen
            game={game}
            playerName={playerName}
            colorPickerPlayerId={colorPickerPlayerId}
            mutedTextColor={palette.muted}
            styles={styles}
            t={t}
            onPlayerNameChange={setPlayerName}
            onModeChange={(mode: Mode) =>
              setGame((current) => ({ ...current, mode }))
            }
            onTargetScoreChange={(targetScore) =>
              setGame((current) => ({
                ...current,
                targetScore,
                startingTargetScore: targetScore,
              }))
            }
            onAddPlayer={addPlayer}
            onRemovePlayer={removePlayer}
            onStartGame={startGame}
            onOpenSettings={() => setSettingsVisible(true)}
            onOpenColorPicker={setColorPickerPlayerId}
            onCloseColorPicker={() => setColorPickerPlayerId(null)}
            onUpdatePlayerColor={updatePlayerColor}
          />
        ) : (
          <GameScreen
            game={game}
            burnAnnouncement={burnAnnouncement}
            styles={styles}
            t={t}
            onOpenSettings={() => setSettingsVisible(true)}
            onNewGame={newGame}
            onUndoRound={undoRound}
            onShareResults={shareResults}
            onSaveRound={saveRound}
            onContinueAfterLimit={continueAfterLimit}
            onFinishAfterLimit={finishAfterLimit}
            onDismissBurn={() => setBurnAnnouncement(null)}
          />
        )}
      </SafeAreaView>
      <SettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        languagePreference={languagePreference}
        setLanguagePreference={setLanguagePreference}
        themePreference={themePreference}
        setThemePreference={setThemePreference}
        t={t}
        styles={styles}
      />
    </>
  );
}

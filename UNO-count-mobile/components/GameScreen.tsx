import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ConfettiPiece from './ConfettiPiece';
import {
  getProgressColor,
  getRoundBurns,
  getStats,
  type BurnAnnouncement,
  type GameState,
  type Round,
} from '../gameModel';
import type { Translate } from '../i18n';
import type { AppStyles } from '../styles';

type GameScreenProps = {
  game: GameState;
  burnAnnouncement: BurnAnnouncement | null;
  styles: AppStyles;
  t: Translate;
  onOpenSettings: () => void;
  onNewGame: () => void;
  onUndoRound: () => void;
  onShareResults: () => Promise<void>;
  onSaveRound: (
    winnerId: string | null,
    roundScores: Record<string, number>,
    editingRoundId: string | null,
  ) => boolean;
  onContinueAfterLimit: (extensionAmount: number) => void;
  onFinishAfterLimit: () => void;
  onDismissBurn: () => void;
};

export default function GameScreen({
  game,
  burnAnnouncement,
  styles,
  t,
  onOpenSettings,
  onNewGame,
  onUndoRound,
  onShareResults,
  onSaveRound,
  onContinueAfterLimit,
  onFinishAfterLimit,
  onDismissBurn,
}: GameScreenProps) {
  const [roundModal, setRoundModal] = useState(false);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [roundScores, setRoundScores] = useState<Record<string, number>>({});
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [dismissedFinishedKey, setDismissedFinishedKey] = useState<string | null>(null);
  const [dismissedOverLimitKey, setDismissedOverLimitKey] = useState<string | null>(null);
  const [extensionInput, setExtensionInput] = useState({ historyKey: '', value: '' });
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [focusedScorePlayerId, setFocusedScorePlayerId] = useState<string | null>(null);
  const scoreInputRefs = useRef<Record<string, ComponentRef<typeof TextInput> | null>>({});
  const [trophyScale] = useState(() => new Animated.Value(1));
  const [burnScale] = useState(() => new Animated.Value(1));
  const ranked = getStats(game);
  const roundBurns = getRoundBurns(game);
  const historyKey = `${game.winnerId}:${game.rounds.map((round) => round.id).join(',')}`;
  const extensionAmount = extensionInput.historyKey === historyKey ? extensionInput.value : '';
  const extensionValue = Number(extensionAmount);
  const isExtensionAmountValid =
    Number.isSafeInteger(extensionValue) &&
    extensionValue > 0 &&
    Number.isSafeInteger(game.targetScore + extensionValue);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
      setFocusedScorePlayerId(null);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (game.status !== 'finished') {
      trophyScale.setValue(1);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(trophyScale, {
          toValue: 1.16,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(trophyScale, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [game.status, trophyScale]);

  useEffect(() => {
    if (!burnAnnouncement) {
      burnScale.setValue(1);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(burnScale, {
          toValue: 1.16,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(burnScale, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [burnAnnouncement, burnScale]);

  const openRoundModal = (round?: Round) => {
    setEditingRoundId(round?.id ?? null);
    setWinnerId(round?.winnerId ?? null);
    setRoundScores(
      round
        ? { ...round.scores }
        : Object.fromEntries(game.players.map((player) => [player.id, 0])),
    );
    setRoundModal(true);
  };

  const setScore = (playerId: string, value: string) => {
    const score = Number.parseInt(value, 10);
    setRoundScores((current) => ({
      ...current,
      [playerId]: Number.isNaN(score) ? 0 : score,
    }));
  };

  const focusNextScoreInput = () => {
    const editablePlayerIds = game.players
      .filter((player) => player.id !== winnerId)
      .map((player) => player.id);
    const currentIndex = focusedScorePlayerId
      ? editablePlayerIds.indexOf(focusedScorePlayerId)
      : -1;
    const nextPlayerId = editablePlayerIds[currentIndex + 1];

    if (nextPlayerId) {
      scoreInputRefs.current[nextPlayerId]?.focus();
    } else {
      Keyboard.dismiss();
    }
  };

  const handleSaveRound = () => {
    if (onSaveRound(winnerId, roundScores, editingRoundId)) {
      setRoundModal(false);
      setEditingRoundId(null);
    }
  };

  return (
    <View style={styles.gameContainer}>
      <View style={styles.gameHeader}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.gameHeaderLabel}>
            {t('round', { round: game.rounds.length + 1 })}
          </Text>
          <Text numberOfLines={1} style={styles.gameHeaderTitle}>
            {game.mode === 'penalty' ? t('penalty') : t('classic')} · {game.targetScore}
          </Text>
        </View>
        <TouchableOpacity style={styles.headerActionButton} onPress={onNewGame}>
          <Text style={styles.headerAction}>↻ {t('newGame')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.gameContent}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('settings')}
          style={styles.settingsInlineButton}
          onPress={onOpenSettings}
        >
          <Text style={styles.settingsInlineButtonText}>⚙️ {t('settings')}</Text>
        </TouchableOpacity>
        {ranked.map((player, index) => {
          const progressPercent = Math.min(
            100,
            Math.max(0, Math.round((player.total / game.targetScore) * 100)),
          );
          const medal = ['🥇', '🥈', '🥉'][index];
          return (
            <View key={player.id} style={styles.scoreCard}>
              <View style={styles.scoreCardMain}>
                <View
                  style={[styles.rankBadge, index === 0 && styles.rankBadgeWinner]}
                >
                  <Text
                    style={[
                      styles.rankText,
                      index === 0 && styles.rankTextWinner,
                    ]}
                  >
                    {medal ? `${medal} ${index + 1}` : `#${index + 1}`}
                  </Text>
                </View>
                <View style={[styles.avatar, { backgroundColor: player.color }]}>
                  <Text style={styles.avatarText}>{player.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.scoreInfo}>
                  <Text style={styles.scoreName}>{player.name}</Text>
                  <Text style={styles.scoreMeta}>
                    {t('roundsWon', { count: player.wins })}
                  </Text>
                </View>
                <Text style={styles.scoreValue}>
                  {player.total} {t('pointsUnit')}
                </Text>
              </View>
              <View style={styles.burnProgressHeader}>
                <Text style={styles.burnProgressLabel}>
                  {t(game.mode === 'penalty' ? 'toBurn' : 'toTarget')}{' '}
                  {Math.max(0, player.toBurn)} {t('pointsUnit')}
                </Text>
                <Text style={styles.burnProgressPercent}>{progressPercent}%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${progressPercent}%`,
                      backgroundColor: getProgressColor(progressPercent),
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}

        {game.rounds.length > 0 && (
          <View style={styles.roundTableCard}>
            <Text style={styles.roundTableTitle}>{t('roundHistory')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View>
                <View style={styles.roundTableRow}>
                  <Text style={styles.roundTableRoundCell}>#</Text>
                  {game.players.map((player) => (
                    <Text
                      key={player.id}
                      numberOfLines={1}
                      style={styles.roundTableHeaderCell}
                    >
                      {player.name}
                    </Text>
                  ))}
                  <View style={styles.roundTableActionCell} />
                </View>
                {game.rounds.map((round, index) => (
                  <View key={round.id} style={styles.roundTableRow}>
                    <Text style={styles.roundTableRoundCell}>{index + 1}</Text>
                    {game.players.map((player) => {
                      const score = round.scores[player.id] ?? 0;
                      const isWinner = round.winnerId === player.id;
                      const burned = roundBurns[round.id]?.[player.id];
                      return (
                        <Text
                          key={player.id}
                          style={[
                            styles.roundTableScoreCell,
                            isWinner && styles.roundTableWinnerScore,
                          ]}
                        >
                          {isWinner ? '🏆 ' : ''}
                          {score}
                          {burned ? ' 🔥' : ''}
                        </Text>
                      );
                    })}
                    <View style={styles.roundTableActionCell}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={t('editRound')}
                        style={styles.roundTableEditButton}
                        onPress={() => openRoundModal(round)}
                      >
                        <Text style={styles.roundTableEditText}>✏️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.roundButton,
            game.status !== 'playing' && styles.secondaryDisabled,
          ]}
          onPress={() => openRoundModal()}
          disabled={game.status !== 'playing'}
        >
          <Text style={styles.roundButtonText}>⚡ {t('recordRound')}</Text>
        </TouchableOpacity>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.secondaryButton, !game.rounds.length && styles.secondaryDisabled]}
            onPress={onUndoRound}
            disabled={!game.rounds.length || game.status === 'finished'}
          >
            <Text style={styles.secondaryButtonText}>↩️ {t('undoRound')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={onShareResults}>
            <Text style={styles.secondaryButtonText}>📤 {t('shareWithFriends')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={roundModal}
        animationType="slide"
        transparent
        onRequestClose={() => setRoundModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingRoundId
                ? `${t('editRound')} · ${t('round', {
                    round: game.rounds.findIndex((round) => round.id === editingRoundId) + 1,
                  })}`
                : t('round', { round: game.rounds.length + 1 })}
            </Text>
            <Text style={styles.sectionLabel}>{t('chooseWinner')}</Text>
            <View style={styles.winnerGrid}>
              {game.players.map((player) => (
                <TouchableOpacity
                  key={player.id}
                  style={[
                    styles.winnerButton,
                    winnerId === player.id && styles.winnerButtonActive,
                  ]}
                  onPress={() => setWinnerId(player.id)}
                >
                  <Text
                    style={[
                      styles.winnerButtonText,
                      winnerId === player.id && styles.winnerButtonTextActive,
                    ]}
                  >
                    {player.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.sectionLabel}>{t('playerPoints')}</Text>
            {keyboardVisible && (
              <View style={styles.keyboardActions}>
                <TouchableOpacity
                  style={styles.keyboardActionButton}
                  onPress={focusNextScoreInput}
                >
                  <Text style={styles.keyboardActionText}>{t('nextField')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.keyboardActionButton}
                  onPress={() => Keyboard.dismiss()}
                >
                  <Text style={styles.keyboardActionText}>{t('hideKeyboard')}</Text>
                </TouchableOpacity>
              </View>
            )}
            <ScrollView
              style={styles.scoreInputs}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            >
              {game.players.map((player) => (
                <View key={player.id} style={styles.scoreInputRow}>
                  <Text style={styles.scoreInputName}>
                    {player.id === winnerId ? '🏆 ' : ''}
                    {player.name}
                  </Text>
                  {player.id === winnerId && game.mode === 'penalty' ? (
                    <View style={styles.bonusRow}>
                      {[0, -50, -100, -150].map((value) => (
                        <TouchableOpacity
                          key={value}
                          style={[
                            styles.bonusButton,
                            roundScores[player.id] === value && styles.bonusButtonActive,
                          ]}
                          onPress={() => setScore(player.id, String(value))}
                        >
                          <Text style={styles.bonusButtonText}>{value}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <TextInput
                      ref={(input) => {
                        scoreInputRefs.current[player.id] = input;
                      }}
                      style={styles.scoreInput}
                      value={String(roundScores[player.id] ?? 0)}
                      onChangeText={(value) => setScore(player.id, value)}
                      selectTextOnFocus
                      keyboardType="numeric"
                      returnKeyType="next"
                      onFocus={() => setFocusedScorePlayerId(player.id)}
                      onSubmitEditing={focusNextScoreInput}
                      editable={!(player.id === winnerId && game.mode === 'classic')}
                    />
                  )}
                </View>
              ))}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setRoundModal(false)}
              >
                <Text style={styles.modalCancelText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSave} onPress={handleSaveRound}>
                <Text style={styles.modalSaveText}>{t('saveRound')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={burnAnnouncement !== null}
        animationType="fade"
        transparent
        onRequestClose={onDismissBurn}
      >
        <View style={styles.burnBackdrop}>
          <View style={styles.burnCard}>
            <View style={styles.burnAccent} />
            <Text style={styles.burnKicker}>{t('burnMoment')}</Text>
            <Animated.Text style={[styles.burnIcon, { transform: [{ scale: burnScale }] }]}>
              🔥
            </Animated.Text>
            <Text style={styles.burnTitle}>{t('pointsBurned')}</Text>
            <Text style={styles.burnSubtitle}>
              {t('exactBurn', { score: burnAnnouncement?.targetScore ?? 0 })}
            </Text>
            <View style={styles.burnPlayers}>
              {burnAnnouncement?.playerNames.map((player) => (
                <View key={player.id} style={styles.burnPlayerChip}>
                  <View style={[styles.burnPlayerDot, { backgroundColor: player.color }]} />
                  <Text style={styles.burnPlayerName}>{player.name}</Text>
                </View>
              ))}
            </View>
            <View style={styles.burnScoreTransition}>
              <View style={styles.burnScoreValue}>
                <Text style={styles.burnScoreNumber}>{burnAnnouncement?.targetScore}</Text>
                <Text style={styles.burnScoreLabel}>{t('was')}</Text>
              </View>
              <Text style={styles.burnArrow}>➜</Text>
              <View style={[styles.burnScoreValue, styles.burnScoreReset]}>
                <Text style={styles.burnScoreNumber}>0</Text>
                <Text style={styles.burnScoreLabel}>{t('now')}</Text>
              </View>
            </View>
            <Text style={styles.burnMessage}>{t('gameContinues')}</Text>
            <TouchableOpacity style={styles.burnButton} onPress={onDismissBurn}>
              <Text style={styles.burnButtonText}>{t('keepPlaying')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={
          game.status === 'over-limit' &&
          burnAnnouncement === null &&
          dismissedOverLimitKey !== historyKey
        }
        animationType="fade"
        transparent
        onRequestClose={() => setDismissedOverLimitKey(historyKey)}
      >
        <View style={styles.endModalBackdrop}>
          <View style={styles.endModalCard}>
            <Text style={styles.endModalIcon}>⚠️</Text>
            <Text style={styles.endModalTitle}>{t('limitExceeded')}</Text>
            <Text style={styles.endModalText}>
              {t('limitExceededMessage', { score: game.targetScore })}
            </Text>
            <TextInput
              accessibilityLabel={t('extensionAmount')}
              style={[styles.scoreInput, { marginTop: 12 }]}
              value={extensionAmount}
              onChangeText={(value) => setExtensionInput({ historyKey, value })}
              placeholder={t('extensionAmount')}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={[
                styles.continueButton,
                !isExtensionAmountValid && styles.secondaryDisabled,
              ]}
              onPress={() => onContinueAfterLimit(extensionValue)}
              disabled={!isExtensionAmountValid}
            >
              <Text style={styles.modalSaveText}>
                {t('continueGame', { points: extensionAmount || '—' })}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.finishButton} onPress={onFinishAfterLimit}>
              <Text style={styles.modalCancelText}>{t('finishGame')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.finishButton}
              onPress={() => setDismissedOverLimitKey(historyKey)}
            >
              <Text style={styles.modalCancelText}>{t('editRoundHistory')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={game.status === 'finished' && dismissedFinishedKey !== historyKey}
        animationType="fade"
        transparent
        onRequestClose={() => setDismissedFinishedKey(historyKey)}
      >
        <View style={styles.endModalBackdrop}>
          <View style={styles.confettiOverlay} pointerEvents="none">
            {Array.from({ length: 18 }, (_, index) => (
              <ConfettiPiece key={index} index={index} />
            ))}
          </View>
          <View style={styles.endModalCard}>
            <Animated.Text style={[styles.endModalIcon, { transform: [{ scale: trophyScale }] }]}>
              🏆
            </Animated.Text>
            <Text style={styles.endModalTitle}>{t('gameFinished')}</Text>
            <Text style={styles.winnerName}>
              {game.players.find((player) => player.id === game.winnerId)?.name}
            </Text>
            <Text style={styles.endModalText}>
              {game.mode === 'classic'
                ? t('reachedTarget', { score: game.targetScore })
                : t('winnerByStandings')}
            </Text>
            <ScrollView
              style={styles.finalStandings}
              nestedScrollEnabled
              showsVerticalScrollIndicator
            >
              {ranked.map((player, index) => (
                <View key={player.id} style={styles.finalStandingRow}>
                  <Text style={styles.finalStandingName}>
                    {index + 1}. {player.name}
                  </Text>
                  <Text style={styles.finalStandingScore}>
                    {player.total} {t('pointsUnit')}
                  </Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.finishButton}
              onPress={() => setDismissedFinishedKey(historyKey)}
            >
              <Text style={styles.modalCancelText}>{t('editRoundHistory')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalSave, styles.endShareButton]}
              onPress={onShareResults}
            >
              <Text style={styles.modalSaveText}>{t('shareResult')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.finishButton} onPress={onNewGame}>
              <Text style={styles.modalCancelText}>{t('newGame')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

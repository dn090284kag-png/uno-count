import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS, type GameState, type Mode } from '../gameModel';
import type { Translate } from '../i18n';
import type { AppStyles } from '../styles';

type SetupScreenProps = {
  game: GameState;
  playerName: string;
  colorPickerPlayerId: string | null;
  mutedTextColor: string;
  styles: AppStyles;
  t: Translate;
  onPlayerNameChange: (name: string) => void;
  onModeChange: (mode: Mode) => void;
  onTargetScoreChange: (score: number) => void;
  onAddPlayer: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartGame: () => void;
  onOpenSettings: () => void;
  onOpenColorPicker: (playerId: string) => void;
  onCloseColorPicker: () => void;
  onUpdatePlayerColor: (playerId: string, color: string) => void;
};

export default function SetupScreen({
  game,
  playerName,
  colorPickerPlayerId,
  mutedTextColor,
  styles,
  t,
  onPlayerNameChange,
  onModeChange,
  onTargetScoreChange,
  onAddPlayer,
  onRemovePlayer,
  onStartGame,
  onOpenSettings,
  onOpenColorPicker,
  onCloseColorPicker,
  onUpdatePlayerColor,
}: SetupScreenProps) {
  return (
    <View style={styles.setupScreen}>
      <ScrollView contentContainerStyle={styles.setupContent}>
        <Text style={styles.title}>🎮 {t('setupTitle')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('settings')}
          style={styles.settingsInlineButton}
          onPress={onOpenSettings}
        >
          <Text style={styles.settingsInlineButtonText}>⚙️ {t('settings')}</Text>
        </TouchableOpacity>

        <Text style={styles.sectionLabel}>{t('gameMode')}</Text>
        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeCard, game.mode === 'penalty' && styles.modeCardActive]}
            onPress={() => onModeChange('penalty')}
          >
            <Text style={styles.modeName}>🛡️ {t('penalty')}</Text>
            <Text style={styles.modeDescription}>{t('penaltyDescription')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeCard, game.mode === 'classic' && styles.modeCardActive]}
            onPress={() => onModeChange('classic')}
          >
            <Text style={styles.modeName}>🏆 {t('classic')}</Text>
            <Text style={styles.modeDescription}>{t('classicDescription')}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>{t('targetScore')}</Text>
        <View style={styles.presetRow}>
          {[100, 250, 500].map((value) => (
            <TouchableOpacity
              key={value}
              style={[styles.presetButton, game.targetScore === value && styles.presetActive]}
              onPress={() => onTargetScoreChange(value)}
            >
              <Text
                style={[
                  styles.presetText,
                  game.targetScore === value && styles.presetTextActive,
                ]}
              >
                {value}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t('playersCount', { count: game.players.length })}</Text>
        <View style={styles.playerInputRow}>
          <TextInput
            value={playerName}
            onChangeText={onPlayerNameChange}
            onSubmitEditing={onAddPlayer}
            style={styles.input}
            placeholder={t('playerNamePlaceholder')}
            placeholderTextColor={mutedTextColor}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('addPlayer')}
            style={styles.addButton}
            onPress={onAddPlayer}
          >
            <Text style={styles.addButtonText}>＋</Text>
          </TouchableOpacity>
        </View>

        {game.players.map((player) => (
          <View key={player.id} style={styles.playerRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('changePlayerColor', { name: player.name })}
              onPress={() => onOpenColorPicker(player.id)}
              style={[
                styles.playerDot,
                styles.playerColorButton,
                { backgroundColor: player.color },
              ]}
            />
            <Text style={styles.playerName}>{player.name}</Text>
            <TouchableOpacity onPress={() => onRemovePlayer(player.id)}>
              <Text style={styles.removeText}>{t('removePlayer')}</Text>
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity
          style={[styles.primaryButton, game.players.length < 2 && styles.primaryButtonDisabled]}
          onPress={onStartGame}
        >
          <Text style={styles.primaryButtonText}>🚀 {t('startGame')}</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={colorPickerPlayerId !== null}
        transparent
        animationType="fade"
        onRequestClose={onCloseColorPicker}
      >
        <View style={styles.colorModalBackdrop}>
          <View style={styles.colorModalCard}>
            <Text style={styles.modalTitle}>{t('pickColor')}</Text>
            <View style={styles.colorOptions}>
              {COLORS.map((color) => (
                <TouchableOpacity
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={t('chooseColor', { color })}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    game.players.find((player) => player.id === colorPickerPlayerId)?.color ===
                      color && styles.selectedColorOption,
                    game.players.some(
                      (player) => player.id !== colorPickerPlayerId && player.color === color,
                    ) && styles.unavailableColorOption,
                  ]}
                  disabled={game.players.some(
                    (player) => player.id !== colorPickerPlayerId && player.color === color,
                  )}
                  onPress={() => {
                    if (colorPickerPlayerId) onUpdatePlayerColor(colorPickerPlayerId, color);
                  }}
                />
              ))}
            </View>
            <TouchableOpacity style={styles.colorModalCancel} onPress={onCloseColorPicker}>
              <Text style={styles.modalCancelText}>{t('cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

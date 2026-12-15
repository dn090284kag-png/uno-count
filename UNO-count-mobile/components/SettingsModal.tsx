import type { Dispatch, SetStateAction } from 'react';
import { Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import {
  LANGUAGES,
  LANGUAGE_LABEL_KEYS,
} from '../gameModel';
import type { LanguagePreference, ThemePreference, Translate } from '../i18n';
import type { AppStyles } from '../styles';

type SettingsModalProps = {
  visible: boolean;
  onClose: () => void;
  languagePreference: LanguagePreference;
  setLanguagePreference: Dispatch<SetStateAction<LanguagePreference>>;
  themePreference: ThemePreference;
  setThemePreference: Dispatch<SetStateAction<ThemePreference>>;
  t: Translate;
  styles: AppStyles;
};

const THEME_OPTIONS = [
  ['system', 'useDeviceSetting'],
  ['light', 'lightTheme'],
  ['dark', 'darkTheme'],
] as const;

export default function SettingsModal({
  visible,
  onClose,
  languagePreference,
  setLanguagePreference,
  themePreference,
  setThemePreference,
  t,
  styles,
}: SettingsModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.settingsBackdrop}>
        <View style={styles.settingsCard}>
          <View style={styles.settingsHeader}>
            <Text style={styles.settingsTitle}>{t('settings')}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('cancel')}
              onPress={onClose}
            >
              <Text style={styles.settingsClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.settingsContent}>
            <Text style={styles.settingsSectionTitle}>{t('language')}</Text>
            <View style={styles.settingsOptions}>
              <TouchableOpacity
                style={[
                  styles.settingsOption,
                  languagePreference === 'system' && styles.settingsOptionSelected,
                ]}
                onPress={() => setLanguagePreference('system')}
              >
                <Text
                  style={[
                    styles.settingsOptionText,
                    languagePreference === 'system' && styles.settingsOptionSelectedText,
                  ]}
                >
                  {t('systemLanguage')}
                </Text>
              </TouchableOpacity>
              {LANGUAGES.map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.settingsOption,
                    languagePreference === option && styles.settingsOptionSelected,
                  ]}
                  onPress={() => setLanguagePreference(option)}
                >
                  <Text
                    style={[
                      styles.settingsOptionText,
                      languagePreference === option && styles.settingsOptionSelectedText,
                    ]}
                  >
                    {t(LANGUAGE_LABEL_KEYS[option])}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.settingsSectionTitle}>{t('theme')}</Text>
            <View style={styles.settingsOptions}>
              {THEME_OPTIONS.map(([option, labelKey]) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.settingsOption,
                    themePreference === option && styles.settingsOptionSelected,
                  ]}
                  onPress={() => setThemePreference(option)}
                >
                  <Text
                    style={[
                      styles.settingsOptionText,
                      themePreference === option && styles.settingsOptionSelectedText,
                    ]}
                  >
                    {t(labelKey)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

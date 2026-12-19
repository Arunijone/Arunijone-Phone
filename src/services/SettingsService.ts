import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppSettingsState} from '../types';

const SETTINGS_KEY = '@phone_dialer_settings_v1';

export const DEFAULT_SETTINGS: AppSettingsState = {
  theme: 'system',
  dynamicColor: true,
  sortOrder: 'givenFirst',
  nameFormat: 'givenFirst',
  preferNicknames: true,
  hiddenAccounts: [],
  defaultAccount: null,
  dialpadTones: true,
  dialpadVibration: true,
  blockCommercialCalls: false,
  hiddenMessagingApps: [],
  backupEnabled: false,
  backupFolderUri: null,
  backupFolderName: null,
  backupKeep: 30,
  lastBackupTime: null,
  lastBackupCount: 0,
  lastBackupFile: null,
  lastBackupError: null,
  contactDefaultSim: {},
  quickResponses: [
    "Can't talk right now. What's up?",
    "I'll call you right back.",
    "I'm in a meeting, text me.",
  ],
  autoRecordUnknown: false,
  recordRetentionDays: 0,
};

export async function loadSettings(): Promise<AppSettingsState> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }
    return {...DEFAULT_SETTINGS, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettingsState): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage write errors
  }
}

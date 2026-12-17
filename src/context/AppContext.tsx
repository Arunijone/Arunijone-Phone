import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {AppState, ToastAndroid} from 'react-native';
import {
  AppSettingsState,
  AudioState,
  BlockedNumber,
  CallUi,
  ContactSummary,
  RecentCall,
  SimAccount,
} from '../types';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from '../services/SettingsService';
import {
  BlockedBridge,
  CallBridge,
  CallLogBridge,
  ContactsBridge,
  DialerBridge,
  callEventEmitter,
} from '../services/NativeBridges';
import {
  hasCallLogPermission,
  hasContactsPermissions,
  requestCallPhonePermission,
} from '../services/PermissionsService';

interface AppContextValue {
  settings: AppSettingsState;
  updateSettings: (patch: Partial<AppSettingsState>) => void;
  hasContactsAccess: boolean;
  hasCallLogAccess: boolean;
  isDefaultDialer: boolean;
  contacts: ContactSummary[] | null;
  recents: RecentCall[];
  blockedNumbers: BlockedNumber[];
  activeCalls: CallUi[];
  audioState: AudioState;
  simAccounts: SimAccount[];
  simPickerNumber: string | null;
  dismissSimPicker: () => void;
  placeCall: (number: string, accountId?: string | null, contactId?: string | null) => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshPermissions: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [settings, setSettings] = useState<AppSettingsState>(DEFAULT_SETTINGS);
  const [hasContactsAccess, setHasContactsAccess] = useState(false);
  const [hasCallLogAccess, setHasCallLogAccess] = useState(false);
  const [isDefaultDialer, setIsDefaultDialer] = useState(false);
  const [contacts, setContacts] = useState<ContactSummary[] | null>(null);
  const [recents, setRecents] = useState<RecentCall[]>([]);
  const [blockedNumbers, setBlockedNumbers] = useState<BlockedNumber[]>([]);
  const [activeCalls, setActiveCalls] = useState<CallUi[]>([]);
  const [audioState, setAudioState] = useState<AudioState>({
    isMuted: false,
    route: 'earpiece',
    supportedRoutes: ['earpiece', 'speaker'],
  });
  const [simAccounts, setSimAccounts] = useState<SimAccount[]>([]);
  const [simPickerNumber, setSimPickerNumber] = useState<string | null>(null);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettingsState>) => {
    setSettings(prev => {
      const next = {...prev, ...patch};
      saveSettings(next);
      return next;
    });
  }, []);

  const refreshPermissions = useCallback(async () => {
    const [cOk, lOk, dOk] = await Promise.all([
      hasContactsPermissions(),
      hasCallLogPermission(),
      DialerBridge.isDefaultDialer(),
    ]);
    setHasContactsAccess(cOk);
    setHasCallLogAccess(lOk);
    setIsDefaultDialer(dOk);
    return;
  }, []);

  const refreshAll = useCallback(async () => {
    const [cOk, lOk, dOk] = await Promise.all([
      hasContactsPermissions(),
      hasCallLogPermission(),
      DialerBridge.isDefaultDialer(),
    ]);
    setHasContactsAccess(cOk);
    setHasCallLogAccess(lOk);
    setIsDefaultDialer(dOk);

    if (cOk) {
      const list = await ContactsBridge.getContacts(
        settings.sortOrder,
        settings.nameFormat,
        settings.preferNicknames,
        settings.hiddenAccounts,
      );
      setContacts(list);
    }
    if (lOk) {
      const log = await CallLogBridge.getRecents(false);
      setRecents(log);
    }
    if (dOk) {
      const blocked = await BlockedBridge.getBlockedNumbers();
      setBlockedNumbers(blocked);
    }
    const sims = await CallBridge.getSimAccounts();
    setSimAccounts(sims);
  }, [
    settings.sortOrder,
    settings.nameFormat,
    settings.preferNicknames,
    settings.hiddenAccounts,
  ]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refreshAll();
      }
    });
    return () => sub.remove();
  }, [refreshAll]);

  useEffect(() => {
    CallBridge.getCalls().then(setActiveCalls);
    CallBridge.getAudioState().then(setAudioState);

    if (!callEventEmitter) {
      return;
    }
    const s1 = callEventEmitter.addListener('onCallsChanged', (calls: any) => {
      setActiveCalls((calls as CallUi[]) || []);
    });
    const s2 = callEventEmitter.addListener('onAudioStateChanged', (audio: any) => {
      if (audio) {
        setAudioState(audio as AudioState);
      }
    });
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  const placeCall = useCallback(
    async (number: string, accountId?: string | null, contactId?: string | null) => {
      const trimmed = number.trim();
      if (!trimmed) {
        return;
      }
      const granted = await requestCallPhonePermission();
      if (!granted) {
        ToastAndroid.show('Phone permission is required to place calls', ToastAndroid.SHORT);
        return;
      }
      const preferredSim =
        accountId ??
        (contactId ? settings.contactDefaultSim?.[contactId] : null) ??
        null;
      if (!preferredSim && simAccounts.length > 1) {
        setSimPickerNumber(trimmed);
        return;
      }
      const ok = await CallBridge.placeCall(trimmed, preferredSim);
      if (!ok) {
        ToastAndroid.show('Unable to place call', ToastAndroid.SHORT);
      }
    },
    [simAccounts, settings.contactDefaultSim],
  );

  return (
    <AppContext.Provider
      value={{
        settings,
        updateSettings,
        hasContactsAccess,
        hasCallLogAccess,
        isDefaultDialer,
        contacts,
        recents,
        blockedNumbers,
        activeCalls,
        audioState,
        simAccounts,
        simPickerNumber,
        dismissSimPicker: () => setSimPickerNumber(null),
        placeCall,
        refreshAll,
        refreshPermissions,
      }}>
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}

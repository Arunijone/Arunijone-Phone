import React, {useEffect, useState} from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  AppIcon,
  BrandLogo,
  Dimensions,
  IconName,
  Spacing,
  Typography,
  useTheme,
} from '../../theme';
import {useApp} from '../../context/AppContext';
import {
  CallRecordingItem,
  ContactAccount,
  MessagingAppInfo,
  NameOrder,
  SpamConfigInfo,
  ThemeMode,
} from '../../types';
import {
  ListHeader,
  SegmentedGroup,
  SegmentedItem,
} from '../../components/common/SegmentedGroup';
import {ChoiceDialog, ChoiceOption} from '../../components/common/ConfirmDialog';
import {
  CallBridge,
  ContactsBridge,
  DialerBridge,
  SpamBridge,
  SystemBridge,
} from '../../services/NativeBridges';

interface SettingsScreenProps {
  onBack: () => void;
  onBlockedNumbers: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onBack,
  onBlockedNumbers,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {settings, updateSettings, isDefaultDialer, contacts, refreshAll} = useApp();

  const [accounts, setAccounts] = useState<ContactAccount[]>([]);
  const [messagingApps, setMessagingApps] = useState<MessagingAppInfo[]>([]);
  const [appVersion, setAppVersion] = useState('1.0');
  const [backingUp, setBackingUp] = useState(false);

  const [subModal, setSubModal] = useState<
    | 'display'
    | 'sounds'
    | 'quick_responses'
    | 'call_recording'
    | 'caller_id_spam'
    | 'calling_card'
    | null
  >(null);
  const [spamCfg, setSpamCfg] = useState<SpamConfigInfo | null>(null);
  const [isScreeningApp, setIsScreeningApp] = useState(false);
  const [syncingSpam, setSyncingSpam] = useState(false);
  const [flipToSilence, setFlipToSilence] = useState(false);
  const [callerIdAnnouncement, setCallerIdAnnouncement] = useState<
    'never' | 'headset' | 'always'
  >('never');

  useEffect(() => {
    SpamBridge.getSpamConfig().then(setSpamCfg);
    DialerBridge.isCallScreeningApp().then(setIsScreeningApp);
    SystemBridge.getAdvancedCallSettings().then(adv => {
      setFlipToSilence(adv.flipToSilence);
      setCallerIdAnnouncement(adv.callerIdAnnouncement);
    });
  }, []);
  const [recordings, setRecordings] = useState<CallRecordingItem[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [playbackPosMs, setPlaybackPosMs] = useState(0);
  const [playbackDurMs, setPlaybackDurMs] = useState(0);
  const [seekBarWidth, setSeekBarWidth] = useState(1);

  useEffect(() => {
    if (subModal === 'call_recording') {
      CallBridge.getRecordings().then(setRecordings);
    } else if (playingId) {
      CallBridge.stopPlayback();
      setPlayingId(null);
      setIsAudioPlaying(false);
      setPlaybackPosMs(0);
    }
  }, [subModal, playingId]);

  useEffect(() => {
    if (!playingId || subModal !== 'call_recording') {
      return;
    }
    const timer = setInterval(async () => {
      const st = await CallBridge.getPlaybackStatus();
      if (!st.active || st.completed) {
        setPlayingId(null);
        setIsAudioPlaying(false);
        setPlaybackPosMs(0);
        return;
      }
      setIsAudioPlaying(st.isPlaying);
      setPlaybackPosMs(st.positionMs);
      if (st.durationMs > 0) {
        setPlaybackDurMs(st.durationMs);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [playingId, subModal]);
  const [choiceModal, setChoiceModal] = useState<{
    title: string;
    options: ChoiceOption<any>[];
    selected: any;
    onSelect: (val: any) => void;
  } | null>(null);

  useEffect(() => {
    ContactsBridge.getAccounts().then(setAccounts);
    SystemBridge.getInstalledMessagingApps().then(setMessagingApps);
    SystemBridge.getAppVersion().then(setAppVersion);
  }, []);

  const handlePickBackupFolder = async () => {
    const picked = await ContactsBridge.pickBackupFolder();
    if (picked) {
      updateSettings({
        backupEnabled: true,
        backupFolderUri: picked.uri,
        backupFolderName: picked.name,
      });
      await handleRunBackup(picked.uri);
    }
  };

  const handleRunBackup = async (folderUri?: string | null) => {
    const uri = folderUri ?? settings.backupFolderUri;
    if (!uri) {
      return;
    }
    setBackingUp(true);
    const res = await ContactsBridge.runBackupNow(uri, settings.backupKeep);
    setBackingUp(false);
    updateSettings({
      lastBackupTime: Date.now(),
      lastBackupCount: res.count,
      lastBackupFile: res.file,
      lastBackupError: res.error,
    });
    ToastAndroid.show(
      res.error ? `Backup failed: ${res.error}` : 'Contacts backed up',
      ToastAndroid.SHORT,
    );
  };

  const themeLabel = (t: ThemeMode) =>
    t === 'system' ? 'System default' : t === 'light' ? 'Light' : 'Dark';
  const sortLabel = (o: NameOrder) =>
    o === 'givenFirst' ? 'First name' : 'Last name';
  const formatLabel = (o: NameOrder) =>
    o === 'givenFirst' ? 'First name first' : 'Last name first';
  const keepLabel = (k: number) =>
    k === 0 ? 'Keep all' : k === 1 ? 'Keep 1 file' : `Keep ${k} files`;

  const shownAccounts = accounts.filter(
    a => !settings.hiddenAccounts.includes(a.key),
  );

  return (
    <View
      style={[
        styles.root,
        {backgroundColor: colors.surface, paddingTop: insets.top},
      ]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.backBtn}>
          <AppIcon name="arrow_back" size={24} color={colors.onSurface} />
        </Pressable>
        <Text style={[Typography.titleLarge, {color: colors.onSurface}]}>
          Settings
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {paddingBottom: Math.max(insets.bottom, 24)},
        ]}>
        {/* --- Call Assist --- */}
        <ListHeader title="Call Assist" />
        <SegmentedGroup>
          <SettingRow
            index={0}
            count={1}
            icon="campaign"
            title="Caller ID and spam"
            summary={
              spamCfg
                ? `${spamCfg.totalCount} spam numbers · ${
                    spamCfg.autoBlockConfirmedSpam ? 'Auto-block on' : 'Warnings only'
                  }`
                : 'Configure spam detection & offline database'
            }
            onPress={() => {
              SpamBridge.getSpamConfig().then(setSpamCfg);
              DialerBridge.isCallScreeningApp().then(setIsScreeningApp);
              setSubModal('caller_id_spam');
            }}
          />
        </SegmentedGroup>

        {/* --- General (Exact Google Phone Order) --- */}
        <ListHeader title="General" />
        <SegmentedGroup>
          <SettingRow
            index={0}
            count={9}
            icon="accessibility"
            title="Accessibility"
            summary="System hearing aid & accessibility settings"
            onPress={() => SystemBridge.openCallingAccountsSettings()}
          />
          <SettingRow
            index={1}
            count={9}
            icon="block"
            title="Blocked numbers"
            summary="Manage numbers you won't receive calls from"
            onPress={onBlockedNumbers}
          />
          <SettingRow
            index={2}
            count={9}
            icon="sim_card"
            title="Calling accounts"
            summary="SIM preferences, call forwarding, call waiting"
            onPress={() => SystemBridge.openCallingAccountsSettings()}
          />
          <SettingRow
            index={3}
            count={9}
            icon="record"
            title="Call recording"
            summary={
              settings.recordRetentionDays === 0
                ? 'Never delete recordings'
                : `Keep for ${settings.recordRetentionDays} days`
            }
            onPress={() => setSubModal('call_recording')}
          />
          <SettingRow
            index={4}
            count={9}
            icon="sort"
            title="Display options"
            summary={`${sortLabel(settings.sortOrder)} · ${themeLabel(settings.theme)}`}
            onPress={() => setSubModal('display')}
          />
          <SettingRow
            index={5}
            count={9}
            icon="message"
            title="Quick responses"
            summary="Edit messages for declining incoming calls"
            onPress={() => setSubModal('quick_responses')}
          />
          <SettingRow
            index={6}
            count={9}
            icon="volume_up"
            title="Sounds and vibration"
            summary={`Dialpad tones ${settings.dialpadTones ? 'on' : 'off'} · Vibration ${settings.dialpadVibration ? 'on' : 'off'}`}
            onPress={() => setSubModal('sounds')}
          />
          <SettingRow
            index={7}
            count={9}
            icon="voicemail"
            title="Voicemail"
            summary="Carrier voicemail settings"
            onPress={() => SystemBridge.openVoicemailSettings()}
          />
          <SettingRow
            index={8}
            count={9}
            icon="face"
            title="Calling card"
            summary="Customize how contacts appear during calls"
            onPress={() => setSubModal('calling_card')}
          />
        </SegmentedGroup>

        {/* --- Advanced --- */}
        <ListHeader title="Advanced" />
        <SegmentedGroup>
          <SettingRow
            index={0}
            count={2}
            icon="campaign"
            title="Caller ID announcement"
            summary={
              callerIdAnnouncement === 'always'
                ? 'Always'
                : callerIdAnnouncement === 'headset'
                ? 'Only when using a headset'
                : 'Never'
            }
            onPress={() =>
              setChoiceModal({
                title: 'Announce caller ID',
                options: [
                  {value: 'always', label: 'Always'},
                  {value: 'headset', label: 'Only when using a headset'},
                  {value: 'never', label: 'Never'},
                ],
                selected: callerIdAnnouncement,
                onSelect: async v => {
                  setCallerIdAnnouncement(v);
                  await SystemBridge.setAdvancedCallSettings({
                    callerIdAnnouncement: v,
                  });
                },
              })
            }
          />
          <ToggleRow
            index={1}
            count={2}
            icon="vibration"
            title="Flip To Silence"
            summary="Place phone face down on a flat surface to silence incoming calls"
            checked={flipToSilence}
            onChange={async v => {
              setFlipToSilence(v);
              await SystemBridge.setAdvancedCallSettings({flipToSilence: v});
            }}
          />
        </SegmentedGroup>

        {/* --- Connected Apps --- */}
        {messagingApps.length > 0 ? (
          <>
            <ListHeader title="Connected apps" />
            <SegmentedGroup>
              {messagingApps.map((app, idx) => {
                const shown = !settings.hiddenMessagingApps.includes(app.id);
                return (
                  <SegmentedItem
                    key={app.id}
                    index={idx}
                    count={messagingApps.length}
                    onPress={() => {
                      const next = !shown;
                      const nextHidden = next
                        ? settings.hiddenMessagingApps.filter(id => id !== app.id)
                        : [...settings.hiddenMessagingApps, app.id];
                      updateSettings({hiddenMessagingApps: nextHidden});
                    }}>
                    <View style={styles.row}>
                      <View style={styles.rowIcon}>
                        <BrandLogo id={app.id} size={24} />
                      </View>
                      <View style={styles.rowText}>
                        <Text
                          style={[
                            Typography.bodyLarge,
                            {color: colors.onSurface},
                          ]}>
                          {app.label}
                        </Text>
                      </View>
                      <Switch
                        value={shown}
                        onValueChange={next => {
                          const nextHidden = next
                            ? settings.hiddenMessagingApps.filter(
                                id => id !== app.id,
                              )
                            : [...settings.hiddenMessagingApps, app.id];
                          updateSettings({hiddenMessagingApps: nextHidden});
                        }}
                        trackColor={{
                          false: colors.surfaceContainerHighest,
                          true: colors.primary,
                        }}
                        thumbColor={shown ? colors.onPrimary : colors.outline}
                      />
                    </View>
                  </SegmentedItem>
                );
              })}
            </SegmentedGroup>
          </>
        ) : null}

        {/* --- Backup & Contacts --- */}
        <ListHeader title="Contacts & Backup" />
        <SegmentedGroup>
          <ToggleRow
            index={0}
            count={settings.backupEnabled && settings.backupFolderUri ? 6 : 4}
            icon="backup"
            title="Automatic backup"
            summary="Save contacts as .vcf to a local folder"
            checked={Boolean(settings.backupEnabled && settings.backupFolderUri)}
            onChange={on => {
              if (on && !settings.backupFolderUri) {
                handlePickBackupFolder();
              } else {
                updateSettings({backupEnabled: on});
                if (on) {
                  handleRunBackup();
                }
              }
            }}
          />
          {settings.backupEnabled && settings.backupFolderUri ? (
            <>
              <SettingRow
                index={1}
                count={6}
                icon="folder"
                title="Backup folder"
                summary={settings.backupFolderName || 'Selected folder'}
                onPress={handlePickBackupFolder}
              />
              <SettingRow
                index={2}
                count={6}
                icon="inventory_2"
                title="Keep backups"
                summary={keepLabel(settings.backupKeep)}
                onPress={() =>
                  setChoiceModal({
                    title: 'Keep backups',
                    options: [1, 7, 30, 0].map(v => ({
                      value: v,
                      label: keepLabel(v),
                    })),
                    selected: settings.backupKeep,
                    onSelect: v => updateSettings({backupKeep: v}),
                  })
                }
              />
              <SettingRow
                index={3}
                count={6}
                icon="save"
                title="Back up now"
                summary={
                  settings.lastBackupFile
                    ? `Last: ${settings.lastBackupCount} contacts (${settings.lastBackupFile})`
                    : 'Tap to run backup'
                }
                disabled={backingUp}
                onPress={() => handleRunBackup()}
              />
            </>
          ) : (
            <SettingRow
              index={1}
              count={4}
              icon="folder"
              title="Backup folder"
              summary="Choose a folder"
              onPress={handlePickBackupFolder}
            />
          )}
          <SettingRow
            index={settings.backupEnabled && settings.backupFolderUri ? 4 : 2}
            count={settings.backupEnabled && settings.backupFolderUri ? 6 : 4}
            icon="download"
            title="Import contacts"
            onPress={async () => {
              const count = await ContactsBridge.importContactsVcf();
              if (count > 0) {
                ToastAndroid.show(
                  `Imported ${count} contacts`,
                  ToastAndroid.SHORT,
                );
                await refreshAll();
              }
            }}
          />
          <SettingRow
            index={settings.backupEnabled && settings.backupFolderUri ? 5 : 3}
            count={settings.backupEnabled && settings.backupFolderUri ? 6 : 4}
            icon="upload"
            title="Export contacts"
            onPress={async () => {
              const count = await ContactsBridge.exportContactsVcf();
              if (count > 0) {
                ToastAndroid.show(
                  `Exported ${count} contacts`,
                  ToastAndroid.SHORT,
                );
              }
            }}
          />
        </SegmentedGroup>

        {/* --- Accounts --- */}
        {accounts.length > 0 ? (
          <>
            <ListHeader title="Accounts" />
            <SegmentedGroup>
              {accounts.map((acc, i) => {
                const shown = !settings.hiddenAccounts.includes(acc.key);
                const totalRows =
                  accounts.length + (shownAccounts.length > 1 ? 1 : 0);
                return (
                  <ToggleRow
                    key={acc.key}
                    index={i}
                    count={totalRows}
                    icon="smartphone"
                    title={acc.name}
                    summary={`${acc.label} · ${acc.count} contacts`}
                    checked={shown}
                    onChange={next => {
                      if (!next && shownAccounts.length <= 1) {
                        ToastAndroid.show(
                          'At least one account must stay visible',
                          ToastAndroid.SHORT,
                        );
                        return;
                      }
                      const nextHidden = next
                        ? settings.hiddenAccounts.filter(k => k !== acc.key)
                        : [...settings.hiddenAccounts, acc.key];
                      updateSettings({hiddenAccounts: nextHidden});
                    }}
                  />
                );
              })}
              {shownAccounts.length > 1 ? (
                <SettingRow
                  index={accounts.length}
                  count={accounts.length + 1}
                  icon="person_add"
                  title="Default account for new contacts"
                  summary={
                    shownAccounts.find(a => a.key === settings.defaultAccount)
                      ?.name || shownAccounts[0].name
                  }
                  onPress={() =>
                    setChoiceModal({
                      title: 'Default account',
                      options: shownAccounts.map(a => ({
                        value: a.key,
                        label: a.name,
                      })),
                      selected:
                        settings.defaultAccount || shownAccounts[0].key,
                      onSelect: v => updateSettings({defaultAccount: v}),
                    })
                  }
                />
              ) : null}
            </SegmentedGroup>
          </>
        ) : null}

        {/* --- About --- */}
        <ListHeader title="About" />
        <SegmentedGroup>
          <SettingRow
            index={0}
            count={1}
            icon="info"
            title="Version"
            summary={appVersion}
          />
        </SegmentedGroup>
      </ScrollView>

      {/* --- Display Options Modal --- */}
      <Modal
        visible={subModal === 'display'}
        transparent
        animationType="slide"
        onRequestClose={() => setSubModal(null)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSubModal(null)}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceContainerLow,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.titleLarge,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Display options
            </Text>
            <SegmentedGroup>
              <SettingRow
                index={0}
                count={Number(Platform.Version) >= 31 ? 5 : 4}
                icon="sort"
                title="Sort by"
                summary={sortLabel(settings.sortOrder)}
                onPress={() =>
                  setChoiceModal({
                    title: 'Sort by',
                    options: [
                      {value: 'givenFirst', label: 'First name'},
                      {value: 'familyFirst', label: 'Last name'},
                    ],
                    selected: settings.sortOrder,
                    onSelect: v => updateSettings({sortOrder: v}),
                  })
                }
              />
              <SettingRow
                index={1}
                count={Number(Platform.Version) >= 31 ? 5 : 4}
                icon="badge"
                title="Name format"
                summary={formatLabel(settings.nameFormat)}
                onPress={() =>
                  setChoiceModal({
                    title: 'Name format',
                    options: [
                      {value: 'givenFirst', label: 'First name first'},
                      {value: 'familyFirst', label: 'Last name first'},
                    ],
                    selected: settings.nameFormat,
                    onSelect: v => updateSettings({nameFormat: v}),
                  })
                }
              />
              <ToggleRow
                index={2}
                count={Number(Platform.Version) >= 31 ? 5 : 4}
                icon="face"
                title="Prefer nicknames"
                checked={settings.preferNicknames}
                onChange={v => updateSettings({preferNicknames: v})}
              />
              <SettingRow
                index={3}
                count={Number(Platform.Version) >= 31 ? 5 : 4}
                icon="dark_mode"
                title="Choose theme"
                summary={themeLabel(settings.theme)}
                onPress={() =>
                  setChoiceModal({
                    title: 'Choose theme',
                    options: [
                      {value: 'system', label: 'System default'},
                      {value: 'light', label: 'Light'},
                      {value: 'dark', label: 'Dark'},
                    ],
                    selected: settings.theme,
                    onSelect: v => updateSettings({theme: v}),
                  })
                }
              />
              {Number(Platform.Version) >= 31 ? (
                <ToggleRow
                  index={4}
                  count={5}
                  icon="palette"
                  title="Dynamic color"
                  summary="Use wallpaper colors"
                  checked={settings.dynamicColor}
                  onChange={v => updateSettings({dynamicColor: v})}
                />
              ) : null}
            </SegmentedGroup>
          </Pressable>
        </Pressable>
      </Modal>

      {/* --- Sounds & Vibration Modal --- */}
      <Modal
        visible={subModal === 'sounds'}
        transparent
        animationType="slide"
        onRequestClose={() => setSubModal(null)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSubModal(null)}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceContainerLow,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.titleLarge,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Sounds and vibration
            </Text>
            <SegmentedGroup>
              <ToggleRow
                index={0}
                count={2}
                icon="volume_up"
                title="Dialpad tones"
                checked={settings.dialpadTones}
                onChange={v => updateSettings({dialpadTones: v})}
              />
              <ToggleRow
                index={1}
                count={2}
                icon="vibration"
                title="Dialpad vibration"
                checked={settings.dialpadVibration}
                onChange={v => updateSettings({dialpadVibration: v})}
              />
            </SegmentedGroup>
          </Pressable>
        </Pressable>
      </Modal>

      {/* --- Quick Responses Modal --- */}
      <Modal
        visible={subModal === 'quick_responses'}
        transparent
        animationType="slide"
        onRequestClose={() => setSubModal(null)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSubModal(null)}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceContainerLow,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.titleLarge,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Quick responses
            </Text>
            <View style={styles.qrList}>
              {(settings.quickResponses || []).map((msg, i) => (
                <TextInput
                  key={i}
                  value={msg}
                  onChangeText={val => {
                    const next = [...settings.quickResponses];
                    next[i] = val;
                    updateSettings({quickResponses: next});
                  }}
                  style={[
                    Typography.bodyLarge,
                    styles.qrInput,
                    {
                      color: colors.onSurface,
                      borderColor: colors.outline,
                      backgroundColor: colors.surfaceContainer,
                    },
                  ]}
                />
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* --- Call Recording Modal --- */}
      <Modal
        visible={subModal === 'call_recording'}
        transparent
        animationType="slide"
        onRequestClose={() => setSubModal(null)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSubModal(null)}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceContainerLow,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.titleLarge,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Call recording
            </Text>
            <SegmentedGroup>
              <SettingRow
                index={0}
                count={3}
                icon="history"
                title="Delete recordings"
                summary={
                  settings.recordRetentionDays === 0
                    ? 'Never'
                    : `After ${settings.recordRetentionDays} days`
                }
                onPress={() =>
                  setChoiceModal({
                    title: 'Delete recordings',
                    options: [
                      {value: 0, label: 'Never'},
                      {value: 7, label: 'After 7 days'},
                      {value: 14, label: 'After 14 days'},
                      {value: 30, label: 'After 30 days'},
                    ],
                    selected: settings.recordRetentionDays,
                    onSelect: v => updateSettings({recordRetentionDays: v}),
                  })
                }
              />
              <SettingRow
                index={1}
                count={3}
                icon="delete_sweep"
                title="Delete all recordings now"
                onPress={async () => {
                  CallBridge.stopPlayback();
                  setPlayingId(null);
                  await CallBridge.deleteAllRecordings();
                  setRecordings([]);
                  ToastAndroid.show('All recordings deleted', ToastAndroid.SHORT);
                }}
              />
              <ToggleRow
                index={2}
                count={3}
                icon="record"
                title="Automatically record unknown numbers"
                checked={settings.autoRecordUnknown}
                onChange={v => updateSettings({autoRecordUnknown: v})}
              />
            </SegmentedGroup>

            <ListHeader title={`Recorded calls (${recordings.length})`} />
            {recordings.length === 0 ? (
              <Text
                style={[
                  Typography.bodySmall,
                  {
                    color: colors.onSurfaceVariant,
                    paddingHorizontal: Spacing.lg,
                    paddingBottom: Spacing.sm,
                  },
                ]}>
                No recordings saved yet. Tap Record during an active call to save one.
              </Text>
            ) : (
              <ScrollView style={{maxHeight: 220}} showsVerticalScrollIndicator>
                <SegmentedGroup>
                  {recordings.map((rec, i) => {
                    const isSelected = playingId === rec.id;
                    const isPlaying = isSelected && isAudioPlaying;
                    const totalMs = isSelected && playbackDurMs > 0 ? playbackDurMs : rec.durationMs || 0;
                    const curMs = isSelected ? playbackPosMs : 0;
                    const secs = Math.max(0, Math.round(totalMs / 1000));
                    const curSecs = Math.max(0, Math.round(curMs / 1000));
                    const fmtTime = (s: number) =>
                      `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
                    const durLabel = fmtTime(secs);
                    const dateLabel = rec.date
                      ? new Date(rec.date).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : '';
                    const progressPct =
                      totalMs > 0 ? Math.min(100, Math.max(0, (curMs / totalMs) * 100)) : 0;

                    return (
                      <SegmentedItem
                        key={rec.id}
                        index={i}
                        count={recordings.length}
                        onPress={async () => {
                          if (isSelected) {
                            if (isAudioPlaying) {
                              await CallBridge.pausePlayback();
                              setIsAudioPlaying(false);
                            } else {
                              const ok = await CallBridge.resumePlayback();
                              if (ok) {
                                setIsAudioPlaying(true);
                              } else {
                                const started = await CallBridge.playRecording(rec.filePath);
                                setIsAudioPlaying(started);
                              }
                            }
                          } else {
                            const ok = await CallBridge.playRecording(rec.filePath);
                            if (ok) {
                              setPlayingId(rec.id);
                              setIsAudioPlaying(true);
                              setPlaybackPosMs(0);
                              setPlaybackDurMs(rec.durationMs || 0);
                            } else {
                              ToastAndroid.show('Unable to play recording', ToastAndroid.SHORT);
                            }
                          }
                        }}>
                        <View
                          style={{
                            paddingHorizontal: Spacing.lg,
                            paddingVertical: 12,
                          }}>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: Spacing.md,
                            }}>
                            <AppIcon
                              name={isPlaying ? 'pause' : 'play_arrow'}
                              size={22}
                              color={colors.primary}
                            />
                            <View style={{flex: 1}}>
                              <Text
                                numberOfLines={1}
                                style={[Typography.bodyMedium, {color: colors.onSurface}]}>
                                {rec.name || rec.number || rec.fileName}
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={[Typography.bodySmall, {color: colors.onSurfaceVariant}]}>
                                {[dateLabel, durLabel].filter(Boolean).join(' · ')}
                              </Text>
                            </View>
                            <Pressable
                              hitSlop={8}
                              onPress={async () => {
                                if (isSelected) {
                                  CallBridge.stopPlayback();
                                  setPlayingId(null);
                                  setIsAudioPlaying(false);
                                  setPlaybackPosMs(0);
                                }
                                await CallBridge.deleteRecording(rec.id);
                                setRecordings(await CallBridge.getRecordings());
                              }}>
                              <AppIcon name="delete" size={20} color={colors.error} />
                            </Pressable>
                          </View>

                          {isSelected ? (
                            <View style={{marginTop: 10, gap: 6}}>
                              <Pressable
                                onLayout={e => setSeekBarWidth(Math.max(1, e.nativeEvent.layout.width))}
                                onPress={async e => {
                                  if (totalMs <= 0) {
                                    return;
                                  }
                                  const ratio = Math.min(
                                    1,
                                    Math.max(0, e.nativeEvent.locationX / seekBarWidth),
                                  );
                                  const target = Math.round(ratio * totalMs);
                                  await CallBridge.seekPlayback(target);
                                  setPlaybackPosMs(target);
                                }}
                                style={{
                                  height: 20,
                                  justifyContent: 'center',
                                }}>
                                <View
                                  style={{
                                    height: 5,
                                    borderRadius: 3,
                                    backgroundColor: colors.surfaceContainerHighest,
                                    overflow: 'hidden',
                                  }}>
                                  <View
                                    style={{
                                      width: `${progressPct}%`,
                                      height: '100%',
                                      backgroundColor: colors.primary,
                                    }}
                                  />
                                </View>
                              </Pressable>
                              <View
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                }}>
                                <Text
                                  style={[
                                    Typography.labelSmall,
                                    {color: colors.onSurfaceVariant},
                                  ]}>
                                  {fmtTime(curSecs)} / {durLabel}
                                </Text>
                                <View style={{flexDirection: 'row', gap: 10}}>
                                  <Pressable
                                    hitSlop={6}
                                    onPress={async () => {
                                      const target = Math.max(0, curMs - 2000);
                                      await CallBridge.seekPlayback(target);
                                      setPlaybackPosMs(target);
                                    }}
                                    style={{
                                      paddingHorizontal: 8,
                                      paddingVertical: 3,
                                      borderRadius: 10,
                                      backgroundColor: colors.surfaceContainerHigh,
                                    }}>
                                    <Text
                                      style={[
                                        Typography.labelSmall,
                                        {color: colors.primary},
                                      ]}>
                                      -2s
                                    </Text>
                                  </Pressable>
                                  <Pressable
                                    hitSlop={6}
                                    onPress={async () => {
                                      const target = Math.min(totalMs, curMs + 2000);
                                      await CallBridge.seekPlayback(target);
                                      setPlaybackPosMs(target);
                                    }}
                                    style={{
                                      paddingHorizontal: 8,
                                      paddingVertical: 3,
                                      borderRadius: 10,
                                      backgroundColor: colors.surfaceContainerHigh,
                                    }}>
                                    <Text
                                      style={[
                                        Typography.labelSmall,
                                        {color: colors.primary},
                                      ]}>
                                      +2s
                                    </Text>
                                  </Pressable>
                                </View>
                              </View>
                            </View>
                          ) : null}
                        </View>
                      </SegmentedItem>
                    );
                  })}
                </SegmentedGroup>
              </ScrollView>
            )}
            <Text
              style={[
                Typography.bodySmall,
                {
                  color: colors.onSurfaceVariant,
                  paddingHorizontal: Spacing.lg,
                  paddingTop: Spacing.md,
                },
              ]}>
              Recordings are stored locally on your device. On Android 9+,
              system restrictions limit direct downlink audio capture for
              third-party apps; use Speaker for clearest two-way audio.
            </Text>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={subModal === 'caller_id_spam'}
        transparent
        animationType="slide"
        onRequestClose={() => setSubModal(null)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSubModal(null)}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceContainerLow,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}>
            <Text
              style={[
                Typography.titleLarge,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Caller ID & spam
            </Text>
            <SegmentedGroup>
              <SettingRow
                index={0}
                count={4}
                icon="check"
                title="Call screening role"
                summary={
                  isScreeningApp
                    ? 'Active (CallScreeningService enabled)'
                    : 'Tap to enable Android call screening'
                }
                onPress={async () => {
                  const ok = await DialerBridge.requestCallScreeningRole();
                  setIsScreeningApp(ok);
                  ToastAndroid.show(
                    ok ? 'Call screening enabled' : 'Call screening role not granted',
                    ToastAndroid.SHORT,
                  );
                }}
              />
              <ToggleRow
                index={1}
                count={4}
                icon="block"
                title="Auto-block confirmed spam"
                summary="Silently reject confirmed spam (suspected spam still warns)"
                checked={Boolean(spamCfg?.autoBlockConfirmedSpam)}
                onChange={async v => {
                  await SpamBridge.setSpamConfig({autoBlockConfirmedSpam: v});
                  setSpamCfg(await SpamBridge.getSpamConfig());
                }}
              />
              <SettingRow
                index={2}
                count={4}
                icon="sort"
                title="Confirmed spam threshold"
                summary={`${spamCfg?.confirmedThreshold ?? 3} community reports`}
                onPress={() =>
                  setChoiceModal({
                    title: 'Confirmed spam threshold',
                    options: [
                      {value: 2, label: '2 reports'},
                      {value: 3, label: '3 reports (Recommended)'},
                      {value: 5, label: '5 reports (Strict)'},
                    ],
                    selected: spamCfg?.confirmedThreshold ?? 3,
                    onSelect: async v => {
                      await SpamBridge.setSpamConfig({confirmedThreshold: v});
                      setSpamCfg(await SpamBridge.getSpamConfig());
                    },
                  })
                }
              />
              <SettingRow
                index={3}
                count={4}
                icon="backup"
                title={syncingSpam ? 'Syncing spam database…' : 'Sync spam database now'}
                summary={
                  spamCfg
                    ? `${spamCfg.totalCount} records · ${
                        spamCfg.lastSyncAt
                          ? `Synced ${new Date(spamCfg.lastSyncAt).toLocaleDateString()}`
                          : 'Not synced yet'
                      }`
                    : 'OpenCallShield offline database'
                }
                onPress={async () => {
                  if (syncingSpam) {
                    return;
                  }
                  setSyncingSpam(true);
                  const res = await SpamBridge.syncSpamDatabase();
                  setSyncingSpam(false);
                  setSpamCfg(await SpamBridge.getSpamConfig());
                  ToastAndroid.show(
                    res.success
                      ? res.skippedNotModified
                        ? 'Spam database already up to date'
                        : `Synced ${res.importedCount} spam numbers`
                      : `Sync failed (${res.error || 'offline'})`,
                    ToastAndroid.SHORT,
                  );
                }}
              />
            </SegmentedGroup>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={subModal === 'calling_card'}
        transparent
        animationType="slide"
        onRequestClose={() => setSubModal(null)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSubModal(null)}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceContainerLow,
                paddingBottom: Math.max(insets.bottom, 20),
                maxHeight: '78%',
              },
            ]}>
            <Text
              style={[
                Typography.titleLarge,
                {color: colors.onSurface, marginBottom: 4},
              ]}>
              Calling card
            </Text>
            <Text
              style={[
                Typography.bodySmall,
                {color: colors.onSurfaceVariant, marginBottom: Spacing.md},
              ]}>
              Tap any contact to set a full-screen incoming call photo
            </Text>
            <ScrollView showsVerticalScrollIndicator>
              <SegmentedGroup>
                {(contacts || []).slice(0, 40).map((c, idx, arr) => (
                  <SegmentedItem
                    key={c.id}
                    index={idx}
                    count={arr.length}
                    onPress={async () => {
                      const picked = await ContactsBridge.pickContactPhoto();
                      if (!picked) {
                        return;
                      }
                      await AsyncStorage.setItem(`calling_card_${c.id}`, picked.uri);
                      for (const num of c.numbers) {
                        const d = num.replace(/\D/g, '');
                        const k = d.length >= 10 ? d.slice(-10) : d;
                        if (k) {
                          await AsyncStorage.setItem(`calling_card_num_${k}`, picked.uri);
                        }
                      }
                      ToastAndroid.show(
                        `Calling card set for ${c.name}`,
                        ToastAndroid.SHORT,
                      );
                    }}>
                    <View style={styles.row}>
                      <View style={styles.rowText}>
                        <Text
                          numberOfLines={1}
                          style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                          {c.name}
                        </Text>
                        {c.numbers[0] ? (
                          <Text
                            numberOfLines={1}
                            style={[
                              Typography.bodySmall,
                              {color: colors.onSurfaceVariant},
                            ]}>
                            {c.numbers[0]}
                          </Text>
                        ) : null}
                      </View>
                      <AppIcon
                        name="edit"
                        size={18}
                        color={colors.onSurfaceVariant}
                      />
                    </View>
                  </SegmentedItem>
                ))}
              </SegmentedGroup>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {choiceModal ? (
        <ChoiceDialog
          visible
          title={choiceModal.title}
          options={choiceModal.options}
          selected={choiceModal.selected}
          onSelect={choiceModal.onSelect}
          onDismiss={() => setChoiceModal(null)}
        />
      ) : null}
    </View>
  );
};

const SettingRow: React.FC<{
  index: number;
  count: number;
  icon: IconName;
  title: string;
  summary?: string;
  disabled?: boolean;
  onPress?: () => void;
}> = ({index, count, icon, title, summary, disabled, onPress}) => {
  const {colors} = useTheme();
  return (
    <SegmentedItem
      index={index}
      count={count}
      disabled={disabled}
      onPress={onPress}>
      <View style={styles.row}>
        <View style={styles.rowIcon}>
          <AppIcon name={icon} size={22} color={colors.onSurfaceVariant} />
        </View>
        <View style={styles.rowText}>
          <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
            {title}
          </Text>
          {summary ? (
            <Text
              style={[
                Typography.bodyMedium,
                {color: colors.onSurfaceVariant, marginTop: 2},
              ]}>
              {summary}
            </Text>
          ) : null}
        </View>
      </View>
    </SegmentedItem>
  );
};

const ToggleRow: React.FC<{
  index: number;
  count: number;
  icon: IconName;
  title: string;
  summary?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({index, count, icon, title, summary, checked, onChange}) => {
  const {colors} = useTheme();
  return (
    <SegmentedItem
      index={index}
      count={count}
      onPress={() => onChange(!checked)}>
      <View style={styles.row}>
        <View style={styles.rowIcon}>
          <AppIcon name={icon} size={22} color={colors.onSurfaceVariant} />
        </View>
        <View style={styles.rowText}>
          <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
            {title}
          </Text>
          {summary ? (
            <Text
              style={[
                Typography.bodyMedium,
                {color: colors.onSurfaceVariant, marginTop: 2},
              ]}>
              {summary}
            </Text>
          ) : null}
        </View>
        <Switch
          value={checked}
          onValueChange={onChange}
          trackColor={{
            false: colors.surfaceContainerHighest,
            true: colors.primary,
          }}
          thumbColor={checked ? colors.onPrimary : colors.outline}
        />
      </View>
    </SegmentedItem>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    height: Dimensions.topAppBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    gap: Spacing.sm,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingTop: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    gap: Spacing.lg,
  },
  rowIcon: {
    width: 24,
    alignItems: 'center',
  },
  rowText: {
    flex: 1,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  qrList: {
    gap: Spacing.md,
  },
  qrInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});

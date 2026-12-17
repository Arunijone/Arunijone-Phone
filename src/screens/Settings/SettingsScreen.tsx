import React, {useEffect, useState} from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  AppIcon,
  Dimensions,
  IconName,
  Spacing,
  Typography,
  useTheme,
} from '../../theme';
import {useApp} from '../../context/AppContext';
import {ContactAccount, MessagingAppInfo, NameOrder, ThemeMode} from '../../types';
import {
  ListHeader,
  SegmentedGroup,
  SegmentedItem,
} from '../../components/common/SegmentedGroup';
import {ChoiceDialog, ChoiceOption} from '../../components/common/ConfirmDialog';
import {ContactsBridge, SystemBridge} from '../../services/NativeBridges';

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
  const {settings, updateSettings, isDefaultDialer, refreshAll} = useApp();

  const [accounts, setAccounts] = useState<ContactAccount[]>([]);
  const [messagingApps, setMessagingApps] = useState<MessagingAppInfo[]>([]);
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [backingUp, setBackingUp] = useState(false);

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
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {paddingBottom: Math.max(insets.bottom, 24)},
        ]}>
        <Text
          style={[
            Typography.headlineMedium,
            styles.pageTitle,
            {color: colors.onSurface},
          ]}>
          Settings
        </Text>

        {/* --- Backup --- */}
        <ListHeader title="Backup" />
        <SegmentedGroup>
          <ToggleRow
            index={0}
            count={settings.backupEnabled && settings.backupFolderUri ? 5 : 2}
            icon="backup"
            title="Automatic backup"
            summary="Saves your contacts as a .vcf file in a folder whenever they change and once a day."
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
                count={5}
                icon="folder"
                title="Folder"
                summary={settings.backupFolderName || 'Selected folder'}
                onPress={handlePickBackupFolder}
              />
              <SettingRow
                index={2}
                count={5}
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
                count={5}
                icon="history"
                title="Last backup"
                summary={
                  settings.lastBackupError
                    ? settings.lastBackupError
                    : settings.lastBackupFile
                    ? `${settings.lastBackupCount} contacts · ${settings.lastBackupFile}`
                    : 'Never'
                }
              />
              <SettingRow
                index={4}
                count={5}
                icon="save"
                title="Back up now"
                summary="Use Import contacts to restore from a .vcf file"
                disabled={backingUp}
                onPress={() => handleRunBackup()}
              />
            </>
          ) : (
            <SettingRow
              index={1}
              count={2}
              icon="folder"
              title="Folder"
              summary="Choose a folder"
              onPress={handlePickBackupFolder}
            />
          )}
        </SegmentedGroup>

        {/* --- Contacts --- */}
        <ListHeader title="Contacts" />
        <SegmentedGroup>
          <SettingRow
            index={0}
            count={5}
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
            count={5}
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
            count={5}
            icon="face"
            title="Prefer nicknames"
            summary="Show a contact's nickname instead of their full name"
            checked={settings.preferNicknames}
            onChange={v => updateSettings({preferNicknames: v})}
          />
          <SettingRow
            index={3}
            count={5}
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
            index={4}
            count={5}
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

        {/* --- Calls --- */}
        <ListHeader title="Calls" />
        <SegmentedGroup>
          <ToggleRow
            index={0}
            count={isDefaultDialer ? 6 : 4}
            icon="volume_up"
            title="Dialpad tones"
            checked={settings.dialpadTones}
            onChange={v => updateSettings({dialpadTones: v})}
          />
          <ToggleRow
            index={1}
            count={isDefaultDialer ? 6 : 4}
            icon="vibration"
            title="Dialpad vibration"
            checked={settings.dialpadVibration}
            onChange={v => updateSettings({dialpadVibration: v})}
          />
          {isDefaultDialer ? (
            <>
              <ToggleRow
                index={2}
                count={6}
                icon="campaign"
                title="Block advertising calls"
                summary="Automatically reject sales calls from 400 numbers"
                checked={settings.blockCommercialCalls}
                onChange={v => updateSettings({blockCommercialCalls: v})}
              />
              <SettingRow
                index={3}
                count={6}
                icon="block"
                title="Blocked numbers"
                summary="Manage numbers you won't receive calls from"
                onPress={onBlockedNumbers}
              />
            </>
          ) : null}
          <SettingRow
            index={isDefaultDialer ? 4 : 2}
            count={isDefaultDialer ? 6 : 4}
            icon="voicemail"
            title="Voicemail"
            summary="Carrier voicemail settings"
            onPress={() => SystemBridge.openVoicemailSettings()}
          />
          <SettingRow
            index={isDefaultDialer ? 5 : 3}
            count={isDefaultDialer ? 6 : 4}
            icon="sim_card"
            title="Calling accounts"
            summary="SIM preferences, call forwarding, call waiting"
            onPress={() => SystemBridge.openCallingAccountsSettings()}
          />
        </SegmentedGroup>

        {/* --- Chat buttons --- */}
        {messagingApps.length > 0 ? (
          <>
            <ListHeader title="Chat buttons" />
            <SegmentedGroup>
              {messagingApps.map((app, idx) => {
                const shown = !settings.hiddenMessagingApps.includes(app.id);
                return (
                  <ToggleRow
                    key={app.id}
                    index={idx}
                    count={messagingApps.length}
                    icon="message"
                    title={app.label}
                    checked={shown}
                    onChange={next => {
                      const nextHidden = next
                        ? settings.hiddenMessagingApps.filter(
                            id => id !== app.id,
                          )
                        : [...settings.hiddenMessagingApps, app.id];
                      updateSettings({hiddenMessagingApps: nextHidden});
                    }}
                  />
                );
              })}
            </SegmentedGroup>
          </>
        ) : null}

        {/* --- Appearance --- */}
        <ListHeader title="Appearance" />
        <SegmentedGroup>
          <SettingRow
            index={0}
            count={Number(Platform.Version) >= 31 ? 2 : 1}
            icon="dark_mode"
            title="Theme"
            summary={themeLabel(settings.theme)}
            onPress={() =>
              setChoiceModal({
                title: 'Theme',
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
              index={1}
              count={2}
              icon="palette"
              title="Dynamic color"
              summary="Use wallpaper colors"
              checked={settings.dynamicColor}
              onChange={v => updateSettings({dynamicColor: v})}
            />
          ) : null}
        </SegmentedGroup>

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
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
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
  pageTitle: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.sm,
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
});

import React, {useEffect, useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Spacing, Typography, useTheme} from '../../theme';
import {SearchPill} from '../../components/common/SearchPill';
import {BottomNavBar, HomeTab} from '../../components/navigation/BottomNavBar';
import {RecentsTab} from '../Recents/RecentsTab';
import {ContactsTab} from '../Contacts/ContactsTab';
import {DialerScreen} from '../Keypad/DialerScreen';
import {ConfirmDialog} from '../../components/common/ConfirmDialog';
import {CallLogBridge, DialerBridge, SystemBridge} from '../../services/NativeBridges';
import {useApp} from '../../context/AppContext';

interface HomeScreenProps {
  initialTab?: 'recents' | 'contacts';
  onOpenContact: (contactId: string) => void;
  onCreateContact: (phone?: string) => void;
  onOpenDialpad: () => void;
  onOpenSettings: () => void;
  onOpenNumber: (number: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  initialTab = 'recents',
  onOpenContact,
  onCreateContact,
  onOpenDialpad,
  onOpenSettings,
  onOpenNumber,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {
    refreshAll,
    refreshPermissions,
    hasContactsAccess,
    hasCallLogAccess,
    isDefaultDialer,
  } = useApp();

  const [tab, setTab] = useState<HomeTab>(initialTab);
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [appVersion, setAppVersion] = useState('1.0.0');

  useEffect(() => {
    SystemBridge.getAppVersion().then(setAppVersion).catch(() => {});
  }, []);

  useEffect(() => {
    if (query.trim().length > 0 && tab !== 'contacts') {
      setTab('contacts');
    }
  }, [query, tab]);

  const handleVoiceSearch = async () => {
    const spoken = await SystemBridge.startVoiceSearch();
    if (spoken) {
      setQuery(spoken);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {backgroundColor: colors.surface, paddingTop: insets.top},
      ]}>
      {tab !== 'keypad' ? (
        <SearchPill
          query={query}
          onChangeQuery={setQuery}
          onMenuPress={() => setDrawerOpen(true)}
          onVoicePress={handleVoiceSearch}
        />
      ) : null}

      <View style={styles.content}>
        {tab === 'recents' ? (
          <RecentsTab
            onOpenContact={onOpenContact}
            onOpenNumber={onOpenNumber}
            onAddContact={phone => onCreateContact(phone)}
            onAddFavorite={() => setTab('contacts')}
          />
        ) : tab === 'contacts' ? (
          <ContactsTab
            query={query}
            onOpenContact={onOpenContact}
            onCreateContact={() => onCreateContact()}
          />
        ) : (
          <DialerScreen
            embedded
            onBack={() => setTab('recents')}
            onGoContacts={() => setTab('contacts')}
            onAddContact={phone => onCreateContact(phone)}
          />
        )}
      </View>

      <BottomNavBar
        activeTab={tab}
        onSelectTab={next => {
          setTab(next);
          if (next === 'recents') {
            setQuery('');
          }
        }}
      />

      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}>
        <Pressable
          style={styles.drawerBackdrop}
          onPress={() => setDrawerOpen(false)}>
          <Pressable
            style={[
              styles.drawerPanel,
              {
                backgroundColor: colors.surfaceContainerLow,
                paddingTop: insets.top + 20,
                paddingBottom: Math.max(insets.bottom, 24),
              },
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.headlineSmall,
                styles.drawerTitle,
                {color: colors.onSurface},
              ]}>
              Phone
            </Text>

            <Pressable
              onPress={() => {
                setDrawerOpen(false);
                onOpenSettings();
              }}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.drawerItem}>
              <AppIcon
                name="settings"
                size={22}
                color={colors.onSurfaceVariant}
              />
              <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                Settings
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setDrawerOpen(false);
                setConfirmClear(true);
              }}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.drawerItem}>
              <AppIcon
                name="delete_sweep"
                size={22}
                color={colors.onSurfaceVariant}
              />
              <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                Clear call history
              </Text>
            </Pressable>

            <Pressable
              onPress={async () => {
                setDrawerOpen(false);
                await refreshPermissions();
                setHelpOpen(true);
              }}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.drawerItem}>
              <AppIcon
                name="help"
                size={22}
                color={colors.onSurfaceVariant}
              />
              <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                Help and feedback
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={confirmClear}
        icon="delete_sweep"
        title="Clear call history"
        body="This will delete all calls from your recent call history."
        confirmLabel="Clear"
        destructive
        onDismiss={() => setConfirmClear(false)}
        onConfirm={async () => {
          setConfirmClear(false);
          await CallLogBridge.clearCallLog();
          await refreshAll();
        }}
      />

      <Modal
        visible={helpOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHelpOpen(false)}>
        <Pressable
          style={[styles.helpBackdrop, {backgroundColor: 'rgba(0,0,0,0.45)'}]}
          onPress={() => setHelpOpen(false)}>
          <Pressable
            onPress={() => {}}
            style={[
              styles.helpCard,
              {backgroundColor: colors.surfaceContainerHigh},
            ]}>
            <View style={styles.helpHeader}>
              <AppIcon name="help" size={24} color={colors.primary} />
              <Text
                style={[
                  Typography.titleLarge,
                  {color: colors.onSurface, flex: 1},
                ]}>
                Help & feedback
              </Text>
              <Pressable
                onPress={() => setHelpOpen(false)}
                hitSlop={8}>
                <AppIcon
                  name="close"
                  size={22}
                  color={colors.onSurfaceVariant}
                />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.helpScroll}>
              <Text
                style={[
                  Typography.labelMedium,
                  {color: colors.primary, marginBottom: 8},
                ]}>
                Permissions & status
              </Text>

              <View
                style={[
                  styles.helpSection,
                  {backgroundColor: colors.surfaceContainer},
                ]}>
                <View style={styles.statusRow}>
                  <AppIcon
                    name={hasContactsAccess ? 'check' : 'info'}
                    size={18}
                    color={hasContactsAccess ? '#1E8E3E' : colors.error}
                  />
                  <Text
                    style={[
                      Typography.bodyMedium,
                      {color: colors.onSurface, flex: 1},
                    ]}>
                    Contacts permission
                  </Text>
                  <Text
                    style={[
                      Typography.labelMedium,
                      {
                        color: hasContactsAccess
                          ? '#1E8E3E'
                          : colors.error,
                      },
                    ]}>
                    {hasContactsAccess ? 'Granted' : 'Missing'}
                  </Text>
                </View>

                <View style={styles.statusRow}>
                  <AppIcon
                    name={hasCallLogAccess ? 'check' : 'info'}
                    size={18}
                    color={hasCallLogAccess ? '#1E8E3E' : colors.error}
                  />
                  <Text
                    style={[
                      Typography.bodyMedium,
                      {color: colors.onSurface, flex: 1},
                    ]}>
                    Call log permission
                  </Text>
                  <Text
                    style={[
                      Typography.labelMedium,
                      {
                        color: hasCallLogAccess
                          ? '#1E8E3E'
                          : colors.error,
                      },
                    ]}>
                    {hasCallLogAccess ? 'Granted' : 'Missing'}
                  </Text>
                </View>

                <View style={styles.statusRow}>
                  <AppIcon
                    name={isDefaultDialer ? 'check' : 'info'}
                    size={18}
                    color={isDefaultDialer ? '#1E8E3E' : colors.primary}
                  />
                  <Text
                    style={[
                      Typography.bodyMedium,
                      {color: colors.onSurface, flex: 1},
                    ]}>
                    Default Phone app
                  </Text>
                  {isDefaultDialer ? (
                    <Text
                      style={[Typography.labelMedium, {color: '#1E8E3E'}]}>
                      Active
                    </Text>
                  ) : (
                    <Pressable
                      onPress={async () => {
                        await DialerBridge.requestDefaultDialer();
                        await refreshPermissions();
                      }}
                      style={[
                        styles.smallChip,
                        {backgroundColor: colors.primaryContainer},
                      ]}>
                      <Text
                        style={[
                          Typography.labelMedium,
                          {color: colors.onPrimaryContainer},
                        ]}>
                        Set default
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              <Text
                style={[
                  Typography.labelMedium,
                  {color: colors.primary, marginTop: 14, marginBottom: 8},
                ]}>
                Quick guide
              </Text>
              <View
                style={[
                  styles.helpSection,
                  {backgroundColor: colors.surfaceContainer},
                ]}>
                <Text
                  style={[
                    Typography.bodySmall,
                    {color: colors.onSurfaceVariant, lineHeight: 20},
                  ]}>
                  {'• Search contacts by name, phone number, company, or Notes content.\n• Tap any contact to view Connected apps (Maps, Meet, WhatsApp) and call history.\n• Use the Keypad tab for T9 smart search and dual-SIM calling.'}
                </Text>
              </View>

              <View style={styles.helpActions}>
                {(!hasContactsAccess || !hasCallLogAccess) && (
                  <Pressable
                    onPress={() => SystemBridge.openAppSettings()}
                    android_ripple={{color: colors.outlineVariant}}
                    style={[
                      styles.helpBtn,
                      {backgroundColor: colors.secondaryContainer},
                    ]}>
                    <AppIcon
                      name="settings"
                      size={18}
                      color={colors.onSecondaryContainer}
                    />
                    <Text
                      style={[
                        Typography.labelLarge,
                        {color: colors.onSecondaryContainer},
                      ]}>
                      App permissions
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  onPress={() => {
                    SystemBridge.openUrl(
                      `mailto:support@arunijone.app?subject=${encodeURIComponent(
                        `Arunijone Phone Feedback (v${appVersion})`,
                      )}`,
                    );
                  }}
                  android_ripple={{color: colors.outlineVariant}}
                  style={[
                    styles.helpBtn,
                    {backgroundColor: colors.primaryContainer},
                  ]}>
                  <AppIcon
                    name="email"
                    size={18}
                    color={colors.onPrimaryContainer}
                  />
                  <Text
                    style={[
                      Typography.labelLarge,
                      {color: colors.onPrimaryContainer},
                    ]}>
                    Send feedback
                  </Text>
                </Pressable>
              </View>

              <Text
                style={[
                  Typography.bodySmall,
                  {
                    color: colors.onSurfaceVariant,
                    textAlign: 'center',
                    marginTop: 12,
                  },
                ]}>
                Arunijone Phone • v{appVersion}
              </Text>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  drawerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    flexDirection: 'row',
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 320,
    height: '100%',
    paddingHorizontal: Spacing.md,
  },
  drawerTitle: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 15,
    borderRadius: 24,
  },
  helpBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  helpCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '80%',
    borderRadius: 28,
    padding: 20,
  },
  helpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  helpScroll: {
    flexGrow: 0,
  },
  helpSection: {
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  helpActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  helpBtn: {
    flex: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
});

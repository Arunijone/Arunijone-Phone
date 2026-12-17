import React, {useEffect, useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Spacing, Typography, useTheme} from '../../theme';
import {SearchPill} from '../../components/common/SearchPill';
import {BottomNavBar, HomeTab} from '../../components/navigation/BottomNavBar';
import {RecentsTab} from '../Recents/RecentsTab';
import {ContactsTab} from '../Contacts/ContactsTab';
import {DialerScreen} from '../Keypad/DialerScreen';
import {ConfirmDialog} from '../../components/common/ConfirmDialog';
import {CallLogBridge, SystemBridge} from '../../services/NativeBridges';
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
  const {refreshAll} = useApp();

  const [tab, setTab] = useState<HomeTab>(initialTab);
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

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
              onPress={() => {
                setDrawerOpen(false);
                ToastAndroid.show(
                  'Grant Contacts & Default Phone permissions in Settings',
                  ToastAndroid.LONG,
                );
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
});

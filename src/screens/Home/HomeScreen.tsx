import React, {useEffect, useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';
import {SearchPill} from '../../components/common/SearchPill';
import {BottomNavBar, HomeTab} from '../../components/navigation/BottomNavBar';
import {RecentsTab} from '../Recents/RecentsTab';
import {ContactsTab} from '../Contacts/ContactsTab';
import {ConfirmDialog} from '../../components/common/ConfirmDialog';
import {CallLogBridge} from '../../services/NativeBridges';
import {useApp} from '../../context/AppContext';

interface HomeScreenProps {
  onOpenContact: (contactId: string) => void;
  onCreateContact: (phone?: string) => void;
  onOpenDialpad: () => void;
  onOpenSettings: () => void;
  onOpenNumber: (number: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenContact,
  onCreateContact,
  onOpenDialpad,
  onOpenSettings,
  onOpenNumber,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {refreshAll} = useApp();

  const [tab, setTab] = useState<HomeTab>('recents');
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (query.trim().length > 0 && tab !== 'contacts') {
      setTab('contacts');
    }
  }, [query, tab]);

  return (
    <View
      style={[
        styles.root,
        {backgroundColor: colors.surface, paddingTop: insets.top},
      ]}>
      <SearchPill
        query={query}
        onChangeQuery={setQuery}
        onMenuPress={() => setMenuOpen(true)}
      />

      <View style={styles.content}>
        {tab === 'recents' ? (
          <RecentsTab
            onOpenContact={onOpenContact}
            onOpenNumber={onOpenNumber}
            onAddContact={phone => onCreateContact(phone)}
            onAddFavorite={() => setTab('contacts')}
          />
        ) : (
          <ContactsTab
            query={query}
            onOpenContact={onOpenContact}
            onCreateContact={() => onCreateContact()}
          />
        )}
      </View>

      <BottomNavBar
        activeTab={tab}
        onSelectTab={next => {
          if (next === 'keypad') {
            onOpenDialpad();
            return;
          }
          setTab(next);
          if (next === 'recents') {
            setQuery('');
          }
        }}
      />

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setMenuOpen(false)}>
          <View
            style={[
              styles.dropdown,
              {
                top: insets.top + 56,
                backgroundColor: colors.surfaceContainerHigh,
              },
            ]}>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                setConfirmClear(true);
              }}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.dropdownItem}>
              <AppIcon
                name="delete_sweep"
                size={20}
                color={colors.onSurfaceVariant}
              />
              <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                Clear call history
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                onOpenSettings();
              }}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.dropdownItem}>
              <AppIcon
                name="settings"
                size={20}
                color={colors.onSurfaceVariant}
              />
              <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                Settings
              </Text>
            </Pressable>
          </View>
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
  fabWrapper: {
    position: 'absolute',
    right: Spacing.lg,
    width: Dimensions.fabSize,
    height: Dimensions.fabSize,
    borderRadius: Dimensions.fabRadius,
    overflow: 'hidden',
    elevation: 4,
  },
  fabPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBackdrop: {
    flex: 1,
  },
  dropdown: {
    position: 'absolute',
    right: Spacing.lg,
    minWidth: 210,
    borderRadius: 16,
    paddingVertical: Spacing.xs,
    elevation: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
});

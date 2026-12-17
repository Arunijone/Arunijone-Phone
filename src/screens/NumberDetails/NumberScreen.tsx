import React, {useEffect, useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {RecentCall} from '../../types';
import {isCommercialNumber, samePhone} from '../../utils/phoneUtils';
import {
  BlockedBridge,
  CallLogBridge,
  SystemBridge,
} from '../../services/NativeBridges';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {
  ActionButtonsRow,
  QuickAction,
} from '../../components/buttons/ActionButtonsRow';
import {CallHistoryCard} from '../../components/calls/CallHistoryCard';
import {ConfirmDialog} from '../../components/common/ConfirmDialog';

interface NumberScreenProps {
  number: string;
  onBack: () => void;
  onAddContact: (phone: string) => void;
}

export const NumberScreen: React.FC<NumberScreenProps> = ({
  number,
  onBack,
  onAddContact,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {isDefaultDialer, blockedNumbers, placeCall, refreshAll} = useApp();

  const [history, setHistory] = useState<RecentCall[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isBlocked = blockedNumbers.some(b => samePhone(b.number, number));
  const commercial = isCommercialNumber(number);

  useEffect(() => {
    CallLogBridge.getHistoryForNumbers([number]).then(setHistory);
  }, [number]);

  const actions: QuickAction[] = [
    {
      key: 'call',
      icon: 'call',
      label: 'Call',
      onPress: () => placeCall(number),
    },
    {
      key: 'message',
      icon: 'message',
      label: 'Message',
      onPress: () => SystemBridge.openSms(number),
    },
    {
      key: 'add',
      icon: 'person_add',
      label: 'Add',
      onPress: () => onAddContact(number),
    },
  ];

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
          style={styles.iconBtn}>
          <AppIcon name="arrow_back" size={24} color={colors.onSurface} />
        </Pressable>
        <Pressable
          onPress={() => setMenuOpen(true)}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.iconBtn}>
          <AppIcon name="more_vert" size={24} color={colors.onSurfaceVariant} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {paddingBottom: Math.max(insets.bottom, 24)},
        ]}>
        <View style={styles.hero}>
          <ContactAvatar
            isUnknown
            seed={number}
            size={Dimensions.avatarDetail}
          />
          <Text
            style={[
              Typography.headlineMedium,
              styles.heroNumber,
              {color: colors.onSurface},
            ]}>
            {number}
          </Text>
          {commercial ? (
            <View
              style={[
                styles.adBadge,
                {backgroundColor: colors.tertiaryContainer},
              ]}>
              <AppIcon
                name="campaign"
                size={16}
                color={colors.onTertiaryContainer}
              />
              <Text
                style={[
                  Typography.labelMedium,
                  {color: colors.onTertiaryContainer},
                ]}>
                Advertising call
              </Text>
            </View>
          ) : null}
        </View>

        <ActionButtonsRow actions={actions} />

        <CallHistoryCard history={history} />
      </ScrollView>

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
                top: insets.top + 52,
                backgroundColor: colors.surfaceContainerHigh,
              },
            ]}>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                ToastAndroid.show('Copied', ToastAndroid.SHORT);
              }}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.dropdownItem}>
              <AppIcon
                name="content_copy"
                size={20}
                color={colors.onSurface}
              />
              <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                Copy number
              </Text>
            </Pressable>

            {isDefaultDialer ? (
              <Pressable
                onPress={async () => {
                  setMenuOpen(false);
                  if (isBlocked) {
                    const ok = await BlockedBridge.unblockNumber(number);
                    ToastAndroid.show(
                      ok ? 'Number unblocked' : 'Failed to unblock',
                      ToastAndroid.SHORT,
                    );
                    await refreshAll();
                  } else {
                    setConfirmBlock(true);
                  }
                }}
                android_ripple={{color: colors.outlineVariant}}
                style={styles.dropdownItem}>
                <AppIcon name="block" size={20} color={colors.onSurface} />
                <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                  {isBlocked ? 'Unblock number' : 'Block number'}
                </Text>
              </Pressable>
            ) : null}

            {history.length > 0 ? (
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  setConfirmDelete(true);
                }}
                android_ripple={{color: colors.outlineVariant}}
                style={styles.dropdownItem}>
                <AppIcon name="delete" size={20} color={colors.error} />
                <Text style={[Typography.bodyLarge, {color: colors.error}]}>
                  Delete history
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={confirmBlock}
        icon="block"
        title={`Block ${number}?`}
        body="You will no longer receive calls or texts from this number."
        confirmLabel="Block"
        destructive
        onDismiss={() => setConfirmBlock(false)}
        onConfirm={async () => {
          setConfirmBlock(false);
          const ok = await BlockedBridge.blockNumber(number);
          ToastAndroid.show(
            ok ? 'Number blocked' : 'Failed to block number',
            ToastAndroid.SHORT,
          );
          await refreshAll();
        }}
      />

      <ConfirmDialog
        visible={confirmDelete}
        icon="delete"
        title="Delete history?"
        body={`Delete all call history for ${number}?`}
        confirmLabel="Delete"
        destructive
        onDismiss={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          const allIds = history.flatMap(h => h.ids);
          await CallLogBridge.deleteCallLogIds(allIds);
          setHistory([]);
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
  topBar: {
    height: Dimensions.topAppBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingTop: Spacing.sm,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  heroNumber: {
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  adBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginTop: Spacing.sm,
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

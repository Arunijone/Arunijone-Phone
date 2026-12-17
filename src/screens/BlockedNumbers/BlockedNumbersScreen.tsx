import React, {useState} from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {BlockedBridge, DialerBridge} from '../../services/NativeBridges';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {SegmentedItem} from '../../components/common/SegmentedGroup';
import {EmptyState} from '../../components/common/EmptyState';

interface BlockedNumbersScreenProps {
  onBack: () => void;
}

export const BlockedNumbersScreen: React.FC<BlockedNumbersScreenProps> = ({
  onBack,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {isDefaultDialer, blockedNumbers, refreshAll} = useApp();

  const [addOpen, setAddOpen] = useState(false);
  const [newNumber, setNewNumber] = useState('');

  const handleAdd = async () => {
    const trimmed = newNumber.trim();
    if (!trimmed) {
      return;
    }
    setAddOpen(false);
    setNewNumber('');
    const ok = await BlockedBridge.blockNumber(trimmed);
    ToastAndroid.show(
      ok ? 'Number blocked' : 'Failed to block number',
      ToastAndroid.SHORT,
    );
    await refreshAll();
  };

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

      <Text
        style={[
          Typography.headlineMedium,
          styles.pageTitle,
          {color: colors.onSurface},
        ]}>
        Blocked numbers
      </Text>

      {!isDefaultDialer ? (
        <EmptyState
          icon="block"
          title="Blocked numbers"
          body="Set Phone as your default phone app to view and manage blocked numbers."
          actionLabel="Set default phone app"
          onAction={async () => {
            await DialerBridge.requestDefaultDialer();
            await refreshAll();
          }}
          style={styles.flexFill}
        />
      ) : (
        <FlatList
          data={blockedNumbers}
          keyExtractor={item => item.id}
          ListEmptyComponent={
            <EmptyState
              icon="block"
              title="No blocked numbers"
              body="Numbers you block will appear here."
            />
          }
          contentContainerStyle={[
            styles.listContent,
            {paddingBottom: insets.bottom + 96},
          ]}
          renderItem={({item, index}) => (
            <View style={styles.itemPad}>
              <SegmentedItem index={index} count={blockedNumbers.length}>
                <View style={styles.row}>
                  <ContactAvatar
                    name={item.contactName}
                    isUnknown={!item.contactName}
                    seed={item.number}
                    size={40}
                  />
                  <View style={styles.rowText}>
                    <Text
                      numberOfLines={1}
                      style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                      {item.contactName || item.formattedNumber || item.number}
                    </Text>
                    {item.contactName ? (
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodySmall,
                          {color: colors.onSurfaceVariant},
                        ]}>
                        {item.formattedNumber || item.number}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={async () => {
                      const ok = await BlockedBridge.unblockNumber(item.number);
                      ToastAndroid.show(
                        ok ? 'Number unblocked' : 'Failed to unblock',
                        ToastAndroid.SHORT,
                      );
                      await refreshAll();
                    }}
                    android_ripple={{
                      color: colors.outlineVariant,
                      borderless: true,
                    }}
                    style={styles.unblockBtn}>
                    <AppIcon
                      name="close"
                      size={20}
                      color={colors.onSurfaceVariant}
                    />
                  </Pressable>
                </View>
              </SegmentedItem>
            </View>
          )}
        />
      )}

      {isDefaultDialer ? (
        <View
          style={[
            styles.extFab,
            {
              bottom: Math.max(insets.bottom, 16) + 8,
              backgroundColor: colors.primaryContainer,
            },
          ]}>
          <Pressable
            onPress={() => setAddOpen(true)}
            android_ripple={{color: colors.outlineVariant}}
            style={styles.extFabPressable}>
            <AppIcon
              name="add"
              size={22}
              color={colors.onPrimaryContainer}
            />
            <Text
              style={[
                Typography.labelLarge,
                {color: colors.onPrimaryContainer},
              ]}>
              Add number
            </Text>
          </Pressable>
        </View>
      ) : null}

      <Modal
        visible={addOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddOpen(false)}>
        <Pressable
          style={styles.dialogBackdrop}
          onPress={() => setAddOpen(false)}>
          <Pressable
            style={[
              styles.dialog,
              {backgroundColor: colors.surfaceContainerHigh},
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.headlineSmall,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Block a number
            </Text>
            <TextInput
              value={newNumber}
              onChangeText={setNewNumber}
              placeholder="Phone number"
              placeholderTextColor={colors.onSurfaceVariant}
              keyboardType="phone-pad"
              autoFocus
              style={[
                Typography.bodyLarge,
                styles.input,
                {
                  color: colors.onSurface,
                  borderColor: colors.outline,
                },
              ]}
            />
            <View style={styles.dialogActions}>
              <Pressable
                onPress={() => setAddOpen(false)}
                style={styles.dialogBtn}>
                <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable onPress={handleAdd} style={styles.dialogBtn}>
                <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                  Block
                </Text>
              </Pressable>
            </View>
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
  flexFill: {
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
  pageTitle: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  listContent: {
    paddingTop: Spacing.xs,
  },
  itemPad: {
    paddingHorizontal: Spacing.lg,
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    gap: Spacing.md,
  },
  rowText: {
    flex: 1,
  },
  unblockBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extFab: {
    position: 'absolute',
    right: Spacing.lg,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
  },
  extFabPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 28,
    padding: Spacing.xl,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginBottom: Spacing.lg,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
  dialogBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});

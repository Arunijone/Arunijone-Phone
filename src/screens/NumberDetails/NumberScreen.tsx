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
import {CallRecordingItem, RecentCall} from '../../types';
import {isCommercialNumber, samePhone} from '../../utils/phoneUtils';
import {
  BlockedBridge,
  CallBridge,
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
  const [recordings, setRecordings] = useState<CallRecordingItem[]>([]);
  const [playerRec, setPlayerRec] = useState<CallRecordingItem | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [posMs, setPosMs] = useState(0);
  const [durMs, setDurMs] = useState(0);
  const [seekW, setSeekW] = useState(1);
  const [speakerOut, setSpeakerOut] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isBlocked = blockedNumbers.some(b => samePhone(b.number, number));
  const commercial = isCommercialNumber(number);

  useEffect(() => {
    CallLogBridge.getHistoryForNumbers([number]).then(setHistory);
    CallBridge.getRecordings().then(setRecordings);
  }, [number]);

  useEffect(() => {
    if (!playerRec) {
      return;
    }
    const timer = setInterval(async () => {
      const st = await CallBridge.getPlaybackStatus();
      if (!st.active || st.completed) {
        setIsAudioPlaying(false);
        setPosMs(0);
        return;
      }
      setIsAudioPlaying(st.isPlaying);
      setPosMs(st.positionMs);
      if (st.durationMs > 0) {
        setDurMs(st.durationMs);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [playerRec]);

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

        <CallHistoryCard
          history={history}
          maxInitial={20}
          recordings={recordings}
          onListenRecording={async rec => {
            setPlayerRec(rec);
            setPosMs(0);
            setDurMs(rec.durationMs || 0);
            const ok = await CallBridge.playRecording(rec.filePath);
            setIsAudioPlaying(ok);
          }}
        />
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingHorizontal: Spacing.lg,
          paddingTop: 10,
          paddingBottom: Math.max(insets.bottom, 14),
          backgroundColor: colors.surface,
        }}>
        <Pressable
          onPress={() => placeCall(number)}
          style={{
            flex: 1,
            height: 48,
            borderRadius: 24,
            backgroundColor: colors.callGreen,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <AppIcon name="call" size={22} color={colors.onCallGreen} />
        </Pressable>
        <Pressable
          onPress={() => SystemBridge.startVideoCall(number)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            height: 48,
            paddingHorizontal: 16,
            borderRadius: 24,
            backgroundColor: colors.surfaceContainerHigh,
          }}>
          <AppIcon name="videocam" size={18} color={colors.onSurface} />
          <Text style={[Typography.labelLarge, {color: colors.onSurface}]}>
            Video call
          </Text>
        </Pressable>
        <Pressable
          onPress={() => SystemBridge.openSms(number)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            height: 48,
            paddingHorizontal: 16,
            borderRadius: 24,
            backgroundColor: colors.surfaceContainerHigh,
          }}>
          <AppIcon name="message" size={18} color={colors.onSurface} />
          <Text style={[Typography.labelLarge, {color: colors.onSurface}]}>
            Message
          </Text>
        </Pressable>
      </View>

      <Modal
        visible={playerRec !== null}
        animationType="slide"
        onRequestClose={() => {
          CallBridge.stopPlayback();
          setIsAudioPlaying(false);
          setPlayerRec(null);
        }}>
        {playerRec ? (
          <View
            style={{
              flex: 1,
              backgroundColor: colors.surface,
              paddingTop: insets.top,
              paddingBottom: Math.max(insets.bottom, 20),
              paddingHorizontal: Spacing.lg,
              justifyContent: 'space-between',
            }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                height: 56,
              }}>
              <Pressable
                onPress={() => {
                  CallBridge.stopPlayback();
                  setIsAudioPlaying(false);
                  setPlayerRec(null);
                }}
                hitSlop={8}>
                <AppIcon name="close" size={24} color={colors.onSurface} />
              </Pressable>
              <Text
                numberOfLines={1}
                style={[Typography.titleLarge, {color: colors.onSurface, flex: 1}]}>
                {playerRec.name || playerRec.number || number}
              </Text>
            </View>

            <View style={{gap: 14}}>
              <Pressable
                onLayout={e => setSeekW(Math.max(1, e.nativeEvent.layout.width))}
                onPress={async e => {
                  const total = durMs > 0 ? durMs : playerRec.durationMs || 0;
                  if (total <= 0) {
                    return;
                  }
                  const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / seekW));
                  const target = Math.round(ratio * total);
                  await CallBridge.seekPlayback(target);
                  setPosMs(target);
                }}
                style={{height: 24, justifyContent: 'center'}}>
                <View
                  style={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.primaryContainer,
                    overflow: 'hidden',
                  }}>
                  <View
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          0,
                          (posMs / Math.max(1, durMs || playerRec.durationMs || 1)) *
                            100,
                        ),
                      )}%`,
                      height: '100%',
                      backgroundColor: colors.onSurfaceVariant,
                    }}
                  />
                </View>
              </Pressable>
              <View style={{flexDirection: 'row', justifyContent: 'space-between'}}>
                <Text style={[Typography.labelSmall, {color: colors.onSurfaceVariant}]}>
                  {`${Math.floor(Math.round(posMs / 1000) / 60)}:${String(
                    Math.round(posMs / 1000) % 60,
                  ).padStart(2, '0')}`}
                </Text>
                <Text style={[Typography.labelSmall, {color: colors.onSurfaceVariant}]}>
                  {`${Math.floor(
                    Math.round((durMs || playerRec.durationMs || 0) / 1000) / 60,
                  )}:${String(
                    Math.round((durMs || playerRec.durationMs || 0) / 1000) % 60,
                  ).padStart(2, '0')}`}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}>
                <Pressable
                  onPress={async () => {
                    if (isAudioPlaying) {
                      await CallBridge.pausePlayback();
                      setIsAudioPlaying(false);
                    } else {
                      const resumed = await CallBridge.resumePlayback();
                      if (resumed) {
                        setIsAudioPlaying(true);
                      } else {
                        const ok = await CallBridge.playRecording(playerRec.filePath);
                        setIsAudioPlaying(ok);
                      }
                    }
                  }}
                  style={{
                    width: 96,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: colors.onSurfaceVariant,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <AppIcon
                    name={isAudioPlaying ? 'pause' : 'play_arrow'}
                    size={24}
                    color={colors.surface}
                  />
                </Pressable>
                <View style={{flexDirection: 'row', gap: 10}}>
                  <Pressable
                    onPress={() => {
                      const next = !speakerOut;
                      setSpeakerOut(next);
                      CallBridge.setAudioRoute(next ? 'speaker' : 'earpiece');
                    }}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: colors.surfaceContainerHigh,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <AppIcon
                      name={speakerOut ? 'volume_up' : 'call'}
                      size={20}
                      color={colors.onSurface}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => CallBridge.shareRecording(playerRec.filePath)}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: colors.surfaceContainerHigh,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <AppIcon name="share" size={20} color={colors.onSurface} />
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      CallBridge.stopPlayback();
                      setIsAudioPlaying(false);
                      await CallBridge.deleteRecording(playerRec.id);
                      setPlayerRec(null);
                      setRecordings(await CallBridge.getRecordings());
                      ToastAndroid.show('Recording deleted', ToastAndroid.SHORT);
                    }}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: colors.surfaceContainerHigh,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <AppIcon name="delete" size={20} color={colors.error} />
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>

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

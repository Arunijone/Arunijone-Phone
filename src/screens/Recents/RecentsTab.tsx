import React, {useEffect, useMemo, useState} from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import {AppIcon, Dimensions, IconName, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {CallRecordingItem, CallType, RecentCall} from '../../types';
import {formatDayHeader, formatDuration, formatRelativeTime, samePhone} from '../../utils/phoneUtils';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {SegmentedItem} from '../../components/common/SegmentedGroup';
import {EmptyState} from '../../components/common/EmptyState';
import {ConfirmDialog} from '../../components/common/ConfirmDialog';
import {
  BlockedBridge,
  CallBridge,
  CallLogBridge,
  DialerBridge,
  SystemBridge,
} from '../../services/NativeBridges';
import {requestCallLogPermission} from '../../services/PermissionsService';

interface RecentsTabProps {
  onOpenContact: (contactId: string) => void;
  onOpenNumber: (number: string) => void;
  onAddContact: (phone: string) => void;
  onAddFavorite?: () => void;
}

type RecentsFilter = 'all' | 'missed' | 'contacts' | 'non_blocked' | 'recordings';

type RecentRow =
  | {kind: 'day'; key: string; title: string}
  | {kind: 'entry'; key: string; call: RecentCall; index: number; count: number};

function getCallIcon(type: CallType): IconName {
  switch (type) {
    case 'outgoing':
      return 'call_made';
    case 'incoming':
      return 'call_received';
    case 'missed':
    case 'rejected':
      return 'call_missed';
    case 'blocked':
      return 'block';
    case 'voicemail':
      return 'voicemail';
  }
}

export const RecentsTab: React.FC<RecentsTabProps> = ({
  onOpenContact,
  onOpenNumber,
  onAddContact,
  onAddFavorite,
}) => {
  const {colors} = useTheme();
  const {
    hasCallLogAccess,
    isDefaultDialer,
    contacts,
    recents,
    blockedNumbers,
    placeCall,
    refreshAll,
  } = useApp();

  const [filter, setFilter] = useState<RecentsFilter>('all');
  const [favsExpanded, setFavsExpanded] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [menuCall, setMenuCall] = useState<RecentCall | null>(null);
  const [blockTarget, setBlockTarget] = useState<RecentCall | null>(null);
  const [recordings, setRecordings] = useState<CallRecordingItem[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [selectedRecording, setSelectedRecording] = useState<CallRecordingItem | null>(null);

  useEffect(() => {
    if (filter === 'recordings') {
      CallBridge.getRecordings().then(setRecordings);
    } else {
      CallBridge.stopPlayback();
      setPlayingId(null);
    }
  }, [filter]);

  const favorites = useMemo(
    () => (contacts || []).filter(c => c.starred),
    [contacts],
  );

  useEffect(() => {
    if (hasCallLogAccess) {
      CallLogBridge.clearMissedCallNotifications();
    }
  }, [hasCallLogAccess]);

  const rows = useMemo<RecentRow[]>(() => {
    const filtered = recents.filter(c => {
      if (filter === 'missed') {
        return c.type === 'missed';
      }
      if (filter === 'contacts') {
        return Boolean(c.contactId);
      }
      if (filter === 'non_blocked') {
        return !c.isBlocked && c.type !== 'blocked';
      }
      return true;
    });

    const groups = new Map<string, RecentCall[]>();
    for (const c of filtered) {
      const title = formatDayHeader(c.date);
      const arr = groups.get(title);
      if (arr) {
        arr.push(c);
      } else {
        groups.set(title, [c]);
      }
    }

    const out: RecentRow[] = [];
    groups.forEach((group, title) => {
      out.push({kind: 'day', key: `day_${title}`, title});
      group.forEach((call, index) => {
        out.push({
          kind: 'entry',
          key: call.id,
          call,
          index,
          count: group.length,
        });
      });
    });
    return out;
  }, [recents, filter]);

  if (!hasCallLogAccess) {
    return (
      <EmptyState
        icon="history"
        title="Call history"
        body={
          !isDefaultDialer
            ? 'Set Phone as your default phone app to view and manage your recent calls.'
            : 'Allow access to your call log to see recent calls here.'
        }
        actionLabel={!isDefaultDialer ? 'Set default phone app' : 'Allow access'}
        onAction={async () => {
          if (!isDefaultDialer) {
            await DialerBridge.requestDefaultDialer();
          } else {
            await requestCallLogPermission();
          }
          await refreshAll();
        }}
        style={styles.flexFill}
      />
    );
  }

  const isCallBlocked = (num: string) =>
    blockedNumbers.some(b => samePhone(b.number, num));

  const filterChips: Array<{key: RecentsFilter; label: string}> = [
    {key: 'all', label: 'All'},
    {key: 'missed', label: 'Missed'},
    {key: 'contacts', label: 'Contacts'},
    {key: 'non_blocked', label: 'Non-blocked'},
    {key: 'recordings', label: 'Recordings'},
  ];

  const renderFilterHeader = () => (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {filterChips.map(fc => {
          const selected = filter === fc.key;
          return (
            <Pressable
              key={fc.key}
              onPress={() => setFilter(fc.key)}
              style={[
                styles.chip,
                selected
                  ? {
                      backgroundColor: colors.secondaryContainer,
                      borderColor: colors.secondaryContainer,
                    }
                  : {
                      backgroundColor: 'transparent',
                      borderColor: colors.outline,
                    },
              ]}>
              <Text
                style={[
                  Typography.labelLarge,
                  {
                    color: selected
                      ? colors.onSecondaryContainer
                      : colors.onSurfaceVariant,
                  },
                ]}>
                {fc.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.favHeaderWrap}>
        <Pressable
          onPress={() => setFavsExpanded(v => !v)}
          style={styles.favToggleRow}>
          <Text style={[Typography.titleSmall, {color: colors.primary}]}>
            Favourites
          </Text>
          <AppIcon
            name={favsExpanded ? 'expand_less' : 'expand_more'}
            size={20}
            color={colors.primary}
          />
        </Pressable>

        {favsExpanded ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.favScroll}>
            {favorites.map(fav => (
              <Pressable
                key={fav.id}
                onPress={() =>
                  fav.numbers[0]
                    ? placeCall(fav.numbers[0])
                    : onOpenContact(fav.id)
                }
                onLongPress={() => onOpenContact(fav.id)}
                style={styles.favTile}>
                <ContactAvatar
                  name={fav.name}
                  photoUri={fav.photoUri}
                  seed={fav.name}
                  size={Dimensions.avatarLarge - 4}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    Typography.bodySmall,
                    styles.favName,
                    {color: colors.onSurface},
                  ]}>
                  {fav.name.split(' ')[0]}
                </Text>
              </Pressable>
            ))}
            {onAddFavorite ? (
              <Pressable onPress={onAddFavorite} style={styles.favTile}>
                <View
                  style={[
                    styles.addFavCircle,
                    {backgroundColor: colors.surfaceContainerHigh},
                  ]}>
                  <AppIcon
                    name="person_add"
                    size={24}
                    color={colors.onSurfaceVariant}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    Typography.bodySmall,
                    styles.favName,
                    {color: colors.onSurfaceVariant},
                  ]}>
                  Add
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={styles.flexFill}>
      {filter === 'recordings' ? (
        <FlatList
          data={recordings}
          keyExtractor={item => item.id}
          ListHeaderComponent={renderFilterHeader}
          ListEmptyComponent={
            <EmptyState
              icon="record"
              title="No call recordings"
              body="Tap Record inside More during a call to save a recording here."
            />
          }
          contentContainerStyle={styles.listContent}
          renderItem={({item, index}) => {
            const isPlaying = playingId === item.id;
            const durSec = Math.round(item.durationMs / 1000);
            return (
              <View style={styles.entryPad}>
                <SegmentedItem
                  index={index}
                  count={recordings.length}
                  onPress={() => setSelectedRecording(item)}>
                  <View style={styles.rowInner}>
                    <ContactAvatar
                      name={item.name}
                      seed={item.name || item.number}
                      size={42}
                    />
                    <View style={styles.rowCenter}>
                      <Text
                        numberOfLines={1}
                        style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                        {item.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodySmall,
                          {color: colors.onSurfaceVariant},
                        ]}>
                        {formatDuration(durSec)} · {formatRelativeTime(item.date)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={async () => {
                        if (isPlaying) {
                          CallBridge.stopPlayback();
                          setPlayingId(null);
                        } else {
                          const ok = await CallBridge.playRecording(item.filePath);
                          setPlayingId(ok ? item.id : null);
                        }
                      }}
                      android_ripple={{
                        color: colors.outlineVariant,
                        borderless: true,
                      }}
                      style={styles.callBtn}>
                      <AppIcon
                        name={isPlaying ? 'stop' : 'play_arrow'}
                        size={24}
                        color={colors.primary}
                      />
                    </Pressable>
                  </View>
                </SegmentedItem>
              </View>
            );
          }}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={item => item.key}
          ListHeaderComponent={renderFilterHeader}
          ListEmptyComponent={
            <EmptyState
              icon="history"
              title={filter === 'missed' ? 'No missed calls' : 'No recent calls'}
              body={
                filter === 'missed'
                  ? 'Missed calls will appear here.'
                  : 'Calls you make and receive will appear here.'
              }
            />
          }
          contentContainerStyle={styles.listContent}
          renderItem={({item}) => {
          if (item.kind === 'day') {
            return (
              <Text
                style={[
                  Typography.titleSmall,
                  styles.dayHeader,
                  {color: colors.onSurface},
                ]}>
                {item.title}
              </Text>
            );
          }

          const {call, index, count} = item;
          const isMissed = call.type === 'missed';
          const iconColor = isMissed
            ? colors.missedRed
            : call.type === 'incoming'
            ? colors.incomingPurple
            : call.type === 'outgoing'
            ? colors.primary
            : colors.onSurfaceVariant;
          const title = call.name || call.formattedNumber || call.number;

          const isExpanded = expandedId === call.id;

          return (
            <View style={styles.entryPad}>
              <SegmentedItem
                index={index}
                count={count}
                onPress={() =>
                  setExpandedId(prev => (prev === call.id ? null : call.id))
                }
                onLongPress={() => setMenuCall(call)}>
                <View style={styles.rowInner}>
                  <Pressable
                    onPress={() => {
                      if (call.contactId) {
                        onOpenContact(call.contactId);
                      } else {
                        onOpenNumber(call.number);
                      }
                    }}
                    accessibilityLabel={`Open profile for ${title}`}>
                    <ContactAvatar
                      name={call.name}
                      photoUri={call.photoUri}
                      seed={call.name || call.number}
                      isUnknown={!call.name}
                      size={42}
                    />
                  </Pressable>
                  <View style={styles.rowCenter}>
                    <Text
                      numberOfLines={1}
                      style={[
                        Typography.bodyLarge,
                        {
                          color: isMissed ? colors.missedRed : colors.onSurface,
                        },
                      ]}>
                      {title}
                      {call.count > 1 ? ` (${call.count})` : ''}
                    </Text>
                    <View style={styles.metaRow}>
                      <AppIcon
                        name={getCallIcon(call.type)}
                        size={15}
                        color={iconColor}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodySmall,
                          {color: colors.onSurfaceVariant},
                        ]}>
                        {call.label ? `${call.label} · ` : 'Mobile · '}
                        {formatRelativeTime(call.date)}
                        {call.isCommercial ? ' · Advertising' : ''}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() =>
                      placeCall(call.number, undefined, call.contactId)
                    }
                    android_ripple={{
                      color: colors.outlineVariant,
                      borderless: true,
                    }}
                    style={styles.callBtn}
                    accessibilityLabel={`Call ${title}`}>
                    <AppIcon name="call" size={22} color={colors.primary} />
                  </Pressable>
                </View>

                {isExpanded ? (
                  <View style={styles.expandedDrawer}>
                    <Pressable
                      onPress={() => SystemBridge.openSms(call.number)}
                      android_ripple={{color: colors.outlineVariant}}
                      style={[
                        styles.expandedAction,
                        {backgroundColor: colors.surfaceContainerHigh},
                      ]}>
                      <AppIcon
                        name="message"
                        size={18}
                        color={colors.onSurface}
                      />
                      <Text
                        style={[
                          Typography.bodyMedium,
                          {color: colors.onSurface},
                        ]}>
                        Message
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        if (call.contactId) {
                          onOpenContact(call.contactId);
                        } else {
                          onOpenNumber(call.number);
                        }
                      }}
                      android_ripple={{color: colors.outlineVariant}}
                      style={[
                        styles.expandedAction,
                        {backgroundColor: colors.surfaceContainerHigh},
                      ]}>
                      <AppIcon
                        name="history"
                        size={18}
                        color={colors.onSurface}
                      />
                      <Text
                        style={[
                          Typography.bodyMedium,
                          {color: colors.onSurface},
                        ]}>
                        History
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </SegmentedItem>
            </View>
          );
        }}
      />
      )}

      <Modal
        visible={selectedRecording !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedRecording(null)}>
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setSelectedRecording(null)}>
          {selectedRecording ? (
            <Pressable
              style={[
                styles.recDetailSheet,
                {backgroundColor: colors.surfaceContainerHigh},
              ]}
              onPress={e => e.stopPropagation()}>
              <View style={styles.recDetailHeader}>
                <ContactAvatar
                  name={selectedRecording.name}
                  seed={selectedRecording.name || selectedRecording.number}
                  size={48}
                />
                <View style={styles.rowCenter}>
                  <Text style={[Typography.titleLarge, {color: colors.onSurface}]}>
                    {selectedRecording.name}
                  </Text>
                  <Text
                    style={[
                      Typography.bodyMedium,
                      {color: colors.onSurfaceVariant},
                    ]}>
                    {selectedRecording.number || 'Recorded call'} ·{' '}
                    {formatDuration(Math.round(selectedRecording.durationMs / 1000))}
                  </Text>
                </View>
                <Pressable
                  onPress={async () => {
                    const id = selectedRecording.id;
                    if (playingId === id) {
                      CallBridge.stopPlayback();
                      setPlayingId(null);
                    }
                    await CallBridge.deleteRecording(id);
                    setSelectedRecording(null);
                    setRecordings(await CallBridge.getRecordings());
                    ToastAndroid.show('Recording deleted', ToastAndroid.SHORT);
                  }}>
                  <AppIcon name="delete" size={22} color={colors.error} />
                </Pressable>
              </View>

              <Pressable
                onPress={async () => {
                  const isPlaying = playingId === selectedRecording.id;
                  if (isPlaying) {
                    CallBridge.stopPlayback();
                    setPlayingId(null);
                  } else {
                    const ok = await CallBridge.playRecording(
                      selectedRecording.filePath,
                    );
                    setPlayingId(ok ? selectedRecording.id : null);
                  }
                }}
                style={[
                  styles.playFullBtn,
                  {backgroundColor: colors.primaryContainer},
                ]}>
                <AppIcon
                  name={playingId === selectedRecording.id ? 'stop' : 'play_arrow'}
                  size={24}
                  color={colors.onPrimaryContainer}
                />
                <Text
                  style={[
                    Typography.labelLarge,
                    {color: colors.onPrimaryContainer},
                  ]}>
                  {playingId === selectedRecording.id
                    ? 'Stop playback'
                    : 'Play recording'}
                </Text>
              </Pressable>

              <View
                style={[
                  styles.transcriptBox,
                  {backgroundColor: colors.surfaceContainer},
                ]}>
                <Text
                  style={[
                    Typography.titleSmall,
                    {color: colors.primary, marginBottom: 6},
                  ]}>
                  Call Transcription
                </Text>
                <Text
                  style={[
                    Typography.bodyMedium,
                    {color: colors.onSurfaceVariant},
                  ]}>
                  Connect a Speech-to-Text backend API (such as Whisper or
                  Google Cloud STT) to automatically transcribe saved `.m4a`
                  recordings here.
                </Text>
              </View>
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>

      <Modal
        visible={menuCall !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuCall(null)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuCall(null)}>
          {menuCall ? (
            <View
              style={[
                styles.menuSheet,
                {backgroundColor: colors.surfaceContainerHigh},
              ]}>
              <Text
                style={[
                  Typography.titleMedium,
                  styles.menuTitle,
                  {color: colors.onSurface},
                ]}>
                {menuCall.name || menuCall.formattedNumber || menuCall.number}
              </Text>
              <MenuAction
                icon="call"
                label="Call"
                onPress={() => {
                  const num = menuCall.number;
                  setMenuCall(null);
                  placeCall(num);
                }}
              />
              <MenuAction
                icon="message"
                label="Send message"
                onPress={() => {
                  const num = menuCall.number;
                  setMenuCall(null);
                  SystemBridge.openSms(num);
                }}
              />
              {!menuCall.contactId ? (
                <MenuAction
                  icon="person_add"
                  label="Add to contacts"
                  onPress={() => {
                    const num = menuCall.number;
                    setMenuCall(null);
                    onAddContact(num);
                  }}
                />
              ) : null}
              <MenuAction
                icon="content_copy"
                label="Copy number"
                onPress={() => {
                  setMenuCall(null);
                  ToastAndroid.show('Copied', ToastAndroid.SHORT);
                }}
              />
              {isDefaultDialer ? (
                <MenuAction
                  icon="block"
                  label={
                    isCallBlocked(menuCall.number)
                      ? 'Unblock number'
                      : 'Block number'
                  }
                  onPress={async () => {
                    const target = menuCall;
                    setMenuCall(null);
                    if (isCallBlocked(target.number)) {
                      const ok = await BlockedBridge.unblockNumber(target.number);
                      ToastAndroid.show(
                        ok ? 'Number unblocked' : 'Failed to unblock',
                        ToastAndroid.SHORT,
                      );
                      await refreshAll();
                    } else {
                      setBlockTarget(target);
                    }
                  }}
                />
              ) : null}
              <MenuAction
                icon="delete"
                label="Delete from history"
                destructive
                onPress={async () => {
                  const ids = menuCall.ids;
                  setMenuCall(null);
                  await CallLogBridge.deleteCallLogIds(ids);
                  await refreshAll();
                }}
              />
            </View>
          ) : null}
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={blockTarget !== null}
        icon="block"
        title={`Block ${blockTarget?.name || blockTarget?.formattedNumber || ''}?`}
        body="You will no longer receive calls or texts from this number."
        confirmLabel="Block"
        destructive
        onDismiss={() => setBlockTarget(null)}
        onConfirm={async () => {
          const target = blockTarget;
          setBlockTarget(null);
          if (target) {
            const ok = await BlockedBridge.blockNumber(target.number);
            ToastAndroid.show(
              ok ? 'Number blocked' : 'Failed to block number',
              ToastAndroid.SHORT,
            );
            await refreshAll();
          }
        }}
      />
    </View>
  );
};

const MenuAction: React.FC<{
  icon: IconName;
  label: string;
  destructive?: boolean;
  onPress: () => void;
}> = ({icon, label, destructive, onPress}) => {
  const {colors} = useTheme();
  const tint = destructive ? colors.error : colors.onSurface;
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{color: colors.outlineVariant}}
      style={styles.menuItem}>
      <AppIcon name={icon} size={22} color={tint} />
      <Text style={[Typography.bodyLarge, {color: tint}]}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  flexFill: {
    flex: 1,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  favHeaderWrap: {
    marginTop: Spacing.xs,
  },
  favToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xs,
  },
  favScroll: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    gap: Spacing.lg,
  },
  favTile: {
    alignItems: 'center',
    width: 64,
  },
  favName: {
    marginTop: 6,
    textAlign: 'center',
  },
  addFavCircle: {
    width: Dimensions.avatarLarge - 4,
    height: Dimensions.avatarLarge - 4,
    borderRadius: (Dimensions.avatarLarge - 4) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: Spacing.lg,
    borderRadius: 10,
    borderWidth: 1,
  },
  listContent: {
    paddingBottom: 112,
  },
  dayHeader: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  entryPad: {
    paddingHorizontal: Spacing.lg,
    marginBottom: 2,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    gap: Spacing.md,
  },
  rowCenter: {
    flex: 1,
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedDrawer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  expandedAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 14,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  menuSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingVertical: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  menuTitle: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 14,
  },
  recDetailSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  recDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  playFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 24,
  },
  transcriptBox: {
    borderRadius: 18,
    padding: Spacing.lg,
  },
});

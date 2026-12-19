import React, {useEffect, useMemo, useState} from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import {AppIcon, Dimensions, IconName, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {
  CallRecordingItem,
  CallType,
  RecentCall,
  SpamClassificationInfo,
} from '../../types';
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
  SpamBridge,
  SystemBridge,
} from '../../services/NativeBridges';
import {SpamCategory} from '../../services/CommunityReportService';
import {requestCallLogPermission} from '../../services/PermissionsService';

interface RecentsTabProps {
  onOpenContact: (contactId: string) => void;
  onOpenNumber: (number: string) => void;
  onAddContact: (phone: string) => void;
  onAddFavorite?: () => void;
}

type RecentsFilter =
  | 'all'
  | 'missed'
  | 'contacts'
  | 'non_spam'
  | 'spam'
  | 'recordings';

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
  const {colors, isDark} = useTheme();
  const {
    hasCallLogAccess,
    isDefaultDialer,
    contacts,
    recents,
    blockedNumbers,
    simAccounts,
    placeCall,
    refreshAll,
  } = useApp();
  const [speakerOut, setSpeakerOut] = useState(true);

  const [filter, setFilter] = useState<RecentsFilter>('all');
  const [favsExpanded, setFavsExpanded] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [menuCall, setMenuCall] = useState<RecentCall | null>(null);
  const [blockTarget, setBlockTarget] = useState<RecentCall | null>(null);
  const [recordings, setRecordings] = useState<CallRecordingItem[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [playbackPosMs, setPlaybackPosMs] = useState(0);
  const [playbackDurMs, setPlaybackDurMs] = useState(0);
  const [seekBarWidth, setSeekBarWidth] = useState(1);
  const [expandedRecId, setExpandedRecId] = useState<string | null>(null);
  const [transcriptRec, setTranscriptRec] = useState<CallRecordingItem | null>(null);
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [selectedRecording, setSelectedRecording] = useState<CallRecordingItem | null>(null);
  const [spamMap, setSpamMap] = useState<Record<string, SpamClassificationInfo>>({});
  const [reportTarget, setReportTarget] = useState<RecentCall | null>(null);
  const [reportCategory, setReportCategory] = useState<SpamCategory>('spam');

  const refreshSpam = async (calls: RecentCall[]) => {
    const nums = Array.from(new Set(calls.map(c => c.number).filter(Boolean)));
    if (nums.length === 0) {
      setSpamMap({});
      return;
    }
    const map = await SpamBridge.classifyNumbers(nums);
    setSpamMap(map);
  };

  useEffect(() => {
    CallBridge.getRecordings().then(setRecordings);
  }, [recents.length, filter]);

  useEffect(() => {
    refreshSpam(recents);
  }, [recents]);

  useEffect(() => {
    if (!playingId) {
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
  }, [playingId]);

  const favorites = useMemo(
    () => (contacts || []).filter(c => c.starred),
    [contacts],
  );

  useEffect(() => {
    if (hasCallLogAccess) {
      CallLogBridge.clearMissedCallNotifications();
    }
  }, [hasCallLogAccess]);

  const isCallBlocked = (num: string) =>
    blockedNumbers.some(b => samePhone(b.number, num));

  const isCallSpam = (c: RecentCall) => {
    const info = spamMap[c.number];
    return (
      info?.classification === 'CONFIRMED_SPAM' ||
      info?.classification === 'SUSPECTED_SPAM'
    );
  };

  const rows = useMemo<RecentRow[]>(() => {
    const filtered = recents.filter(c => {
      if (filter === 'missed') {
        return c.type === 'missed';
      }
      if (filter === 'contacts') {
        return Boolean(c.contactId);
      }
      if (filter === 'non_spam') {
        return (
          !c.isBlocked &&
          c.type !== 'blocked' &&
          !isCallBlocked(c.number) &&
          !isCallSpam(c)
        );
      }
      if (filter === 'spam') {
        return (
          c.isBlocked ||
          c.type === 'blocked' ||
          isCallBlocked(c.number) ||
          isCallSpam(c)
        );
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
  }, [recents, filter, blockedNumbers, spamMap]);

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

  const filterChips: Array<{key: RecentsFilter; label: string}> = [
    {key: 'all', label: 'All'},
    {key: 'missed', label: 'Missed'},
    {key: 'contacts', label: 'Contacts'},
    {key: 'non_spam', label: 'Non-spam'},
    {key: 'spam', label: 'Spam'},
    {key: 'recordings', label: 'Recordings'},
  ];

  const fmtClock = (ms: number) => {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const findRecordingForCall = (call: RecentCall): CallRecordingItem | undefined =>
    recordings.find(r => r.number && samePhone(r.number, call.number));

  const renderRecordedPlayerCard = (
    rec: CallRecordingItem,
    callNumber: string,
    contactId?: string | null,
  ) => {
    const isSelected = playingId === rec.id;
    const isPlaying = isSelected && isAudioPlaying;
    const totalMs = isSelected && playbackDurMs > 0 ? playbackDurMs : rec.durationMs || 0;
    const curMs = isSelected ? playbackPosMs : 0;
    const pct = totalMs > 0 ? Math.min(100, Math.max(0, (curMs / totalMs) * 100)) : 0;

    return (
      <View
        style={[
          styles.recordedCard,
          {backgroundColor: colors.surfaceContainerHigh},
        ]}>
        <View style={styles.recordedHeader}>
          <View style={styles.recordedTitleRow}>
            <View
              style={[
                styles.recordedMicBadge,
                {backgroundColor: colors.surfaceContainerLowest},
              ]}>
              <AppIcon name="mic" size={16} color={colors.onSurfaceVariant} />
            </View>
            <Text style={[Typography.titleSmall, {color: colors.onSurface}]}>
              Recorded
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setTranscriptRec(rec);
              setTranscriptDraft(rec.transcript || '');
            }}
            android_ripple={{color: colors.outlineVariant}}
            style={[
              styles.transcriptBtn,
              {backgroundColor: colors.secondaryContainer},
            ]}>
            <AppIcon
              name="notes"
              size={14}
              color={colors.onSecondaryContainer}
            />
            <Text
              style={[
                Typography.labelMedium,
                {color: colors.onSecondaryContainer},
              ]}>
              Transcript
            </Text>
          </Pressable>
        </View>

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
            if (!isSelected) {
              const ok = await CallBridge.playRecording(rec.filePath);
              if (ok) {
                setPlayingId(rec.id);
                setIsAudioPlaying(true);
                setPlaybackDurMs(rec.durationMs || 0);
              }
            }
            await CallBridge.seekPlayback(target);
            setPlaybackPosMs(target);
          }}
          style={styles.seekHit}>
          <View
            style={[
              styles.seekTrack,
              {backgroundColor: colors.primaryContainer},
            ]}>
            <View
              style={[
                styles.seekFill,
                {width: `${pct}%`, backgroundColor: colors.onSurfaceVariant},
              ]}
            />
          </View>
        </Pressable>

        <View style={styles.seekTimes}>
          <Text style={[Typography.labelSmall, {color: colors.onSurfaceVariant}]}>
            {fmtClock(curMs)}
          </Text>
          <Text style={[Typography.labelSmall, {color: colors.onSurfaceVariant}]}>
            {fmtClock(totalMs)}
          </Text>
        </View>

        <View style={styles.playerControls}>
          <Pressable
            onPress={async () => {
              if (isSelected) {
                if (isAudioPlaying) {
                  await CallBridge.pausePlayback();
                  setIsAudioPlaying(false);
                } else {
                  const ok = await CallBridge.resumePlayback();
                  setIsAudioPlaying(ok);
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
            }}
            style={[styles.playPillBtn, {backgroundColor: colors.onSurfaceVariant}]}>
            <AppIcon
              name={isPlaying ? 'pause' : 'play_arrow'}
              size={22}
              color={colors.surface}
            />
          </Pressable>

          <View style={styles.playerRightIcons}>
            <Pressable
              onPress={() => {
                const next = !speakerOut;
                setSpeakerOut(next);
                CallBridge.setAudioRoute(next ? 'speaker' : 'earpiece');
                ToastAndroid.show(next ? 'Speaker' : 'Phone earpiece', ToastAndroid.SHORT);
              }}
              style={[
                styles.circleActionBtn,
                {
                  backgroundColor: speakerOut
                    ? colors.secondaryContainer
                    : colors.surfaceContainerLowest,
                },
              ]}>
              <AppIcon
                name={speakerOut ? 'volume_up' : 'call'}
                size={18}
                color={speakerOut ? colors.onSecondaryContainer : colors.onSurface}
              />
            </Pressable>
            <Pressable
              onPress={async () => {
                const ok = await CallBridge.shareRecording(rec.filePath);
                if (!ok) {
                  ToastAndroid.show('Unable to share recording', ToastAndroid.SHORT);
                }
              }}
              style={[
                styles.circleActionBtn,
                {backgroundColor: colors.surfaceContainerLowest},
              ]}>
              <AppIcon name="share" size={18} color={colors.onSurface} />
            </Pressable>
            <Pressable
              onPress={async () => {
                if (isSelected) {
                  CallBridge.stopPlayback();
                  setPlayingId(null);
                  setIsAudioPlaying(false);
                  setPlaybackPosMs(0);
                }
                await CallBridge.deleteRecording(rec.id);
                setRecordings(await CallBridge.getRecordings());
                ToastAndroid.show('Recording deleted', ToastAndroid.SHORT);
              }}
              style={[
                styles.circleActionBtn,
                {backgroundColor: colors.surfaceContainerLowest},
              ]}>
              <AppIcon name="delete" size={18} color={colors.onSurface} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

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
            const isRecExpanded = expandedRecId === item.id;
            const durSec = Math.round(item.durationMs / 1000);
            return (
              <View style={styles.entryPad}>
                <SegmentedItem
                  index={index}
                  count={recordings.length}
                  onPress={() =>
                    setExpandedRecId(isRecExpanded ? null : item.id)
                  }>
                  <View style={styles.rowInner}>
                    <ContactAvatar
                      name={item.name}
                      seed={item.name || item.number}
                      size={42}
                    />
                    <View style={styles.rowCenter}>
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
                        <Text
                          numberOfLines={1}
                          style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                          {item.name}
                        </Text>
                        <AppIcon name="mic" size={14} color={colors.primary} />
                      </View>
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
                      onPress={() =>
                        item.number && placeCall(item.number)
                      }
                      android_ripple={{
                        color: colors.outlineVariant,
                        borderless: true,
                      }}
                      style={styles.callBtn}>
                      <AppIcon name="call" size={22} color={colors.primary} />
                    </Pressable>
                  </View>

                  {isRecExpanded ? (
                    <View style={{paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, gap: Spacing.sm}}>
                      {renderRecordedPlayerCard(item, item.number)}
                      <View style={styles.expandedList}>
                        <Pressable
                          onPress={() =>
                            item.number && SystemBridge.startVideoCall(item.number)
                          }
                          style={[styles.expandedListRow, {backgroundColor: colors.surfaceContainerHigh}]}>
                          <AppIcon name="videocam" size={18} color={colors.onSurface} />
                          <Text style={[Typography.bodyMedium, {color: colors.onSurface}]}>Video call</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            item.number && SystemBridge.openSms(item.number)
                          }
                          style={[styles.expandedListRow, {backgroundColor: colors.surfaceContainerHigh}]}>
                          <AppIcon name="message" size={18} color={colors.onSurface} />
                          <Text style={[Typography.bodyMedium, {color: colors.onSurface}]}>Message</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            item.number && onOpenNumber(item.number)
                          }
                          style={[styles.expandedListRow, {backgroundColor: colors.surfaceContainerHigh}]}>
                          <AppIcon name="history" size={18} color={colors.onSurface} />
                          <Text style={[Typography.bodyMedium, {color: colors.onSurface}]}>History</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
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
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 5}}>
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodyLarge,
                          {
                            color: isMissed ? colors.missedRed : colors.onSurface,
                            flexShrink: 1,
                          },
                        ]}>
                        {title}
                      </Text>
                      {findRecordingForCall(call) ? (
                        <AppIcon name="mic" size={14} color={colors.primary} />
                      ) : null}
                      <View
                        style={{
                          borderWidth: 1,
                          borderColor: colors.onSurfaceVariant,
                          borderRadius: 3,
                          paddingHorizontal: 3,
                          paddingVertical: 0.5,
                        }}>
                        <Text
                          style={{
                            fontSize: 8.5,
                            fontWeight: '700',
                            color: colors.onSurfaceVariant,
                            lineHeight: 11,
                          }}>
                          HD
                        </Text>
                      </View>
                      {call.count > 1 ? (
                        <Text
                          style={[
                            Typography.bodyMedium,
                            {color: colors.onSurfaceVariant},
                          ]}>
                          ({call.count})
                        </Text>
                      ) : null}
                    </View>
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
                        {call.label ? `${call.label} · ` : 'Phone · '}
                        {formatRelativeTime(call.date)}
                        {call.isCommercial ? ' · Advertising' : ''}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '600',
                        color: isDark ? '#E3B341' : '#9E6B00',
                        marginTop: 1,
                      }}>
                      SIM 1
                    </Text>
                    {(() => {
                      const info = spamMap[call.number];
                      const manuallyBlocked =
                        isCallBlocked(call.number) ||
                        call.isBlocked ||
                        call.type === 'blocked';
                      const isFlagged =
                        manuallyBlocked ||
                        info?.classification === 'CONFIRMED_SPAM' ||
                        info?.classification === 'SUSPECTED_SPAM';
                      if (!isFlagged) {
                        return null;
                      }
                      const badgeLabel = manuallyBlocked
                        ? 'Blocked'
                        : info?.classification === 'CONFIRMED_SPAM'
                        ? 'Confirmed spam'
                        : 'Suspected spam';
                      const badgeColor =
                        manuallyBlocked || info?.classification === 'CONFIRMED_SPAM'
                          ? colors.error
                          : '#B27800';
                      return (
                        <View style={{marginTop: 4, gap: 2}}>
                          <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap'}}>
                            <View
                              style={{
                                backgroundColor: colors.errorContainer,
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                                borderRadius: 6,
                              }}>
                              <Text
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: '600',
                                  color: badgeColor,
                                }}>
                                {badgeLabel}
                              </Text>
                            </View>
                            {info?.category && info.category !== 'none' && info.category !== 'safe' ? (
                              <Text style={[Typography.labelSmall, {color: colors.onSurfaceVariant}]}>
                                {info.category}
                                {info.reportCount > 0 ? ` · ${info.reportCount} reports` : ''}
                              </Text>
                            ) : null}
                          </View>
                          {info?.reason ? (
                            <Text
                              numberOfLines={2}
                              style={[Typography.bodySmall, {color: colors.onSurfaceVariant}]}>
                              {info.reason}
                            </Text>
                          ) : manuallyBlocked ? (
                            <Text
                              numberOfLines={1}
                              style={[Typography.bodySmall, {color: colors.onSurfaceVariant}]}>
                              In your blocked numbers list
                            </Text>
                          ) : null}
                        </View>
                      );
                    })()}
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
                  <View style={{paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, gap: Spacing.sm}}>
                    {(() => {
                      const matchedRec = findRecordingForCall(call);
                      return matchedRec
                        ? renderRecordedPlayerCard(matchedRec, call.number, call.contactId)
                        : null;
                    })()}
                    <View style={styles.expandedList}>
                      <Pressable
                        onPress={() => SystemBridge.startVideoCall(call.number)}
                        android_ripple={{color: colors.outlineVariant}}
                        style={[
                          styles.expandedListRow,
                          {backgroundColor: colors.surfaceContainerHigh},
                        ]}>
                        <AppIcon
                          name="videocam"
                          size={18}
                          color={colors.onSurface}
                        />
                        <Text
                          style={[
                            Typography.bodyMedium,
                            {color: colors.onSurface},
                          ]}>
                          Video call
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => SystemBridge.openSms(call.number)}
                        android_ripple={{color: colors.outlineVariant}}
                        style={[
                          styles.expandedListRow,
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
                          styles.expandedListRow,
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

                      {(() => {
                        const info = spamMap[call.number];
                        const flagged =
                          info?.classification === 'CONFIRMED_SPAM' ||
                          info?.classification === 'SUSPECTED_SPAM';
                        const blocked = isCallBlocked(call.number);
                        return (
                          <>
                            {flagged ? (
                              <Pressable
                                onPress={async () => {
                                  await SpamBridge.markAsSafe(call.number, true);
                                  await refreshSpam(recents);
                                  ToastAndroid.show('Marked as safe', ToastAndroid.SHORT);
                                }}
                                android_ripple={{color: colors.outlineVariant}}
                                style={[
                                  styles.expandedListRow,
                                  {backgroundColor: colors.surfaceContainerHigh},
                                ]}>
                                <AppIcon name="check" size={18} color={colors.primary} />
                                <Text style={[Typography.bodyMedium, {color: colors.primary}]}>
                                  Mark as safe
                                </Text>
                              </Pressable>
                            ) : (
                              <Pressable
                                onPress={() => {
                                  setReportCategory('spam');
                                  setReportTarget(call);
                                }}
                                android_ripple={{color: colors.outlineVariant}}
                                style={[
                                  styles.expandedListRow,
                                  {backgroundColor: colors.surfaceContainerHigh},
                                ]}>
                                <AppIcon name="campaign" size={18} color={colors.error} />
                                <Text style={[Typography.bodyMedium, {color: colors.error}]}>
                                  Report as spam
                                </Text>
                              </Pressable>
                            )}
                            {isDefaultDialer ? (
                              <Pressable
                                onPress={async () => {
                                  if (blocked) {
                                    await BlockedBridge.unblockNumber(call.number);
                                    ToastAndroid.show('Number unblocked', ToastAndroid.SHORT);
                                  } else {
                                    await BlockedBridge.blockNumber(call.number);
                                    ToastAndroid.show('Number blocked', ToastAndroid.SHORT);
                                  }
                                  await refreshAll();
                                }}
                                android_ripple={{color: colors.outlineVariant}}
                                style={[
                                  styles.expandedListRow,
                                  {backgroundColor: colors.surfaceContainerHigh},
                                ]}>
                                <AppIcon name="block" size={18} color={colors.error} />
                                <Text style={[Typography.bodyMedium, {color: colors.error}]}>
                                  {blocked ? 'Unblock number' : 'Block number'}
                                </Text>
                              </Pressable>
                            ) : null}
                          </>
                        );
                      })()}
                    </View>
                  </View>
                ) : null}
              </SegmentedItem>
            </View>
          );
        }}
      />
      )}

      <Modal
        visible={reportTarget !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setReportTarget(null)}>
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setReportTarget(null)}>
          {reportTarget ? (
            <Pressable
              style={[
                styles.recDetailSheet,
                {backgroundColor: colors.surfaceContainerHigh},
              ]}
              onPress={e => e.stopPropagation()}>
              <Text style={[Typography.titleLarge, {color: colors.onSurface}]}>
                Report spam number
              </Text>
              <Text style={[Typography.bodyMedium, {color: colors.onSurfaceVariant}]}>
                {reportTarget.formattedNumber || reportTarget.number}
              </Text>

              <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
                {(['spam', 'telemarketer', 'scam', 'robocall'] as SpamCategory[]).map(
                  cat => {
                    const active = reportCategory === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setReportCategory(cat)}
                        style={[
                          styles.chip,
                          active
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
                              color: active
                                ? colors.onSecondaryContainer
                                : colors.onSurfaceVariant,
                            },
                          ]}>
                          {cat}
                        </Text>
                      </Pressable>
                    );
                  },
                )}
              </View>

              <Text style={[Typography.bodySmall, {color: colors.onSurfaceVariant}]}>
                This marks the number as Suspected Spam on your device so future incoming calls show a warning.
              </Text>

              <View style={{flexDirection: 'row', gap: Spacing.sm}}>
                <Pressable
                  onPress={() => setReportTarget(null)}
                  style={[
                    styles.playFullBtn,
                    {flex: 1, backgroundColor: colors.surfaceContainer},
                  ]}>
                  <Text
                    style={[
                      Typography.labelLarge,
                      {color: colors.onSurface},
                    ]}>
                    Cancel
                  </Text>
                </Pressable>

                <Pressable
                  onPress={async () => {
                    const num = reportTarget.number;
                    const res = await SpamBridge.reportSpam(num, reportCategory);
                    await refreshSpam(recents);
                    setReportTarget(null);
                    ToastAndroid.show(
                      res.duplicate
                        ? 'Already reported from this device'
                        : 'Reported as suspected spam',
                      ToastAndroid.SHORT,
                    );
                  }}
                  style={[
                    styles.playFullBtn,
                    {flex: 1, backgroundColor: colors.primary},
                  ]}>
                  <Text
                    style={[Typography.labelLarge, {color: colors.onPrimary}]}>
                    Report
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>

      <Modal
        visible={transcriptRec !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setTranscriptRec(null)}>
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setTranscriptRec(null)}>
          {transcriptRec ? (
            <Pressable
              style={[
                styles.recDetailSheet,
                {backgroundColor: colors.surfaceContainerHigh},
              ]}
              onPress={e => e.stopPropagation()}>
              <View style={styles.recDetailHeader}>
                <AppIcon name="notes" size={24} color={colors.primary} />
                <View style={styles.rowCenter}>
                  <Text style={[Typography.titleLarge, {color: colors.onSurface}]}>
                    Call Transcript
                  </Text>
                  <Text
                    style={[
                      Typography.bodySmall,
                      {color: colors.onSurfaceVariant},
                    ]}>
                    {transcriptRec.name || transcriptRec.number}
                  </Text>
                </View>
                <Pressable onPress={() => setTranscriptRec(null)} hitSlop={8}>
                  <AppIcon name="close" size={22} color={colors.onSurfaceVariant} />
                </Pressable>
              </View>

              <TextInput
                multiline
                value={transcriptDraft}
                onChangeText={setTranscriptDraft}
                placeholder="No transcript yet. Tap Dictate to use speech-to-text or type notes here..."
                placeholderTextColor={colors.onSurfaceVariant}
                style={[
                  styles.transcriptBox,
                  Typography.bodyMedium,
                  {
                    backgroundColor: colors.surfaceContainer,
                    color: colors.onSurface,
                    minHeight: 110,
                    textAlignVertical: 'top',
                  },
                ]}
              />

              <View style={{flexDirection: 'row', gap: Spacing.sm}}>
                <Pressable
                  onPress={async () => {
                    const spoken = await SystemBridge.startVoiceSearch();
                    if (spoken) {
                      setTranscriptDraft(prev =>
                        prev ? `${prev}\n${spoken}` : spoken,
                      );
                    }
                  }}
                  style={[
                    styles.playFullBtn,
                    {flex: 1, backgroundColor: colors.secondaryContainer},
                  ]}>
                  <AppIcon
                    name="mic"
                    size={18}
                    color={colors.onSecondaryContainer}
                  />
                  <Text
                    style={[
                      Typography.labelLarge,
                      {color: colors.onSecondaryContainer},
                    ]}>
                    Dictate
                  </Text>
                </Pressable>

                <Pressable
                  onPress={async () => {
                    const ok = await CallBridge.saveTranscript(
                      transcriptRec.id,
                      transcriptDraft,
                    );
                    if (ok) {
                      setRecordings(await CallBridge.getRecordings());
                      setTranscriptRec(null);
                      ToastAndroid.show('Transcript saved', ToastAndroid.SHORT);
                    } else {
                      ToastAndroid.show('Unable to save transcript', ToastAndroid.SHORT);
                    }
                  }}
                  style={[
                    styles.playFullBtn,
                    {flex: 1, backgroundColor: colors.primary},
                  ]}>
                  <AppIcon name="check" size={18} color={colors.onPrimary} />
                  <Text
                    style={[
                      Typography.labelLarge,
                      {color: colors.onPrimary},
                    ]}>
                    Save
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>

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
  recordedCard: {
    borderRadius: 20,
    padding: Spacing.md,
    gap: 8,
  },
  recordedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordedMicBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transcriptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  seekHit: {
    height: 22,
    justifyContent: 'center',
  },
  seekTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  seekFill: {
    height: '100%',
    borderRadius: 3,
  },
  seekTimes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  playerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  playPillBtn: {
    width: 84,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerRightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedList: {
    gap: 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  expandedListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
});

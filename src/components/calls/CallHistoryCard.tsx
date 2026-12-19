import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon, IconName, Spacing, Typography, useTheme} from '../../theme';
import {CallRecordingItem, CallType, RecentCall} from '../../types';
import {formatDayHeader, formatDuration, formatRelativeTime, samePhone} from '../../utils/phoneUtils';

interface CallHistoryCardProps {
  history: RecentCall[];
  showNumber?: boolean;
  maxInitial?: number;
  recordings?: CallRecordingItem[];
  onListenRecording?: (rec: CallRecordingItem) => void;
}

function getCallTypeMeta(type: CallType): {
  icon: IconName;
  label: string;
} {
  switch (type) {
    case 'outgoing':
      return {icon: 'call_made', label: 'Outgoing call'};
    case 'incoming':
      return {icon: 'call_received', label: 'Incoming call'};
    case 'missed':
      return {icon: 'call_missed', label: 'Missed call'};
    case 'rejected':
      return {icon: 'call_missed', label: 'Declined call'};
    case 'blocked':
      return {icon: 'block', label: 'Blocked call'};
    case 'voicemail':
      return {icon: 'voicemail', label: 'Voicemail'};
  }
}

export const CallHistoryCard: React.FC<CallHistoryCardProps> = ({
  history,
  showNumber = false,
  maxInitial = 2,
  recordings = [],
  onListenRecording,
}) => {
  const {colors, isDark} = useTheme();
  const [expanded, setExpanded] = useState(false);

  if (history.length === 0) {
    return null;
  }

  const visible = expanded ? history : history.slice(0, maxInitial);
  const hasMore = history.length > maxInitial;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.headerCard,
          {backgroundColor: colors.surfaceContainerLow},
        ]}>
        <Text style={[Typography.titleSmall, {color: colors.onSurface}]}>
          Recent activity
        </Text>
      </View>

      {visible.map((item, idx) => {
        const meta = getCallTypeMeta(item.type);
        const isMissed = item.type === 'missed';
        const iconColor = isMissed
          ? colors.missedRed
          : item.type === 'incoming'
          ? colors.incomingPurple
          : item.type === 'outgoing'
          ? colors.primary
          : colors.onSurfaceVariant;
        const isLast = idx === visible.length - 1 && !hasMore;

        const matchedRec = recordings.find(
          r => r.number && samePhone(r.number, item.number),
        );

        return (
          <View
            key={item.id}
            style={[
              styles.rowCard,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderBottomLeftRadius: isLast ? 20 : 4,
                borderBottomRightRadius: isLast ? 20 : 4,
              },
            ]}>
            <View style={styles.iconWrap}>
              <AppIcon name={meta.icon} size={18} color={iconColor} />
            </View>
            <View style={styles.textCol}>
              <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
                <Text
                  style={[
                    Typography.bodyLarge,
                    {color: isMissed ? colors.missedRed : colors.onSurface},
                  ]}>
                  {meta.label}
                </Text>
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
              <Text
                style={[
                  Typography.bodySmall,
                  {color: colors.onSurfaceVariant, marginTop: 2},
                ]}>
                {showNumber && item.formattedNumber
                  ? item.formattedNumber
                  : item.formattedNumber || formatDayHeader(item.date)}
                {item.duration > 0 ? ` · ${formatDuration(item.duration)}` : ''}
              </Text>
              {matchedRec && onListenRecording ? (
                <Pressable
                  onPress={() => onListenRecording(matchedRec)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 6,
                    paddingVertical: 2,
                  }}>
                  <AppIcon name="mic" size={15} color={colors.onSurfaceVariant} />
                  <Text
                    style={[
                      Typography.labelMedium,
                      {color: colors.onSurfaceVariant},
                    ]}>
                    Listen to recording
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <Text
              style={[
                Typography.bodySmall,
                {color: colors.onSurfaceVariant},
              ]}>
              {formatRelativeTime(item.date)}
            </Text>
          </View>
        );
      })}

      {hasMore ? (
        <Pressable
          onPress={() => setExpanded(v => !v)}
          android_ripple={{color: colors.outlineVariant}}
          style={[
            styles.moreBtn,
            {backgroundColor: colors.surfaceContainerLow},
          ]}>
          <Text style={[Typography.labelLarge, {color: colors.primary}]}>
            {expanded ? 'Show less' : `See all (${history.length})`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    gap: 2,
  },
  headerCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
  iconWrap: {
    width: 34,
    alignItems: 'flex-start',
  },
  textCol: {
    flex: 1,
  },
  moreBtn: {
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    paddingVertical: 11,
    alignItems: 'center',
  },
});

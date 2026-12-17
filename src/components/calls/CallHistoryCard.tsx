import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {AppIcon, IconName, Spacing, Typography, useTheme} from '../../theme';
import {CallType, RecentCall} from '../../types';
import {formatCallTime, formatDayHeader, formatDuration} from '../../utils/phoneUtils';

interface CallHistoryCardProps {
  history: RecentCall[];
  showNumber?: boolean;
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
}) => {
  const {colors} = useTheme();

  if (history.length === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.card,
        {backgroundColor: colors.surfaceContainerLow},
      ]}>
      <Text
        style={[
          Typography.titleSmall,
          {color: colors.onSurface, marginBottom: Spacing.md},
        ]}>
        Call history
      </Text>
      <View style={styles.list}>
        {history.map(item => {
          const meta = getCallTypeMeta(item.type);
          const isMissed = item.type === 'missed';
          const iconColor = isMissed
            ? colors.missedRed
            : item.type === 'incoming'
            ? colors.incomingPurple
            : item.type === 'outgoing'
            ? colors.primary
            : colors.onSurfaceVariant;

          return (
            <View key={item.id} style={styles.row}>
              <View style={styles.iconWrap}>
                <AppIcon name={meta.icon} size={20} color={iconColor} />
              </View>
              <View style={styles.textCol}>
                <Text
                  style={[
                    Typography.bodyLarge,
                    {color: isMissed ? colors.missedRed : colors.onSurface},
                  ]}>
                  {meta.label}
                  {showNumber && item.formattedNumber
                    ? ` · ${item.formattedNumber}`
                    : ''}
                </Text>
                <Text
                  style={[
                    Typography.bodySmall,
                    {color: colors.onSurfaceVariant, marginTop: 2},
                  ]}>
                  {formatDayHeader(item.date)}, {formatCallTime(item.date)}
                  {item.duration > 0 ? ` · ${formatDuration(item.duration)}` : ''}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    borderRadius: 24,
    padding: Spacing.lg,
  },
  list: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrap: {
    width: 36,
    alignItems: 'flex-start',
  },
  textCol: {
    flex: 1,
  },
});

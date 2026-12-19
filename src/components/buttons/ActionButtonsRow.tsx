import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon, IconName, Spacing, Typography, useTheme} from '../../theme';

export interface QuickAction {
  key: string;
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

export const ActionButtonsRow: React.FC<{actions: QuickAction[]}> = ({
  actions,
}) => {
  const {colors} = useTheme();

  return (
    <View style={[styles.row, actions.length > 4 && styles.rowCompact]}>
      {actions.map(act => (
        <View key={act.key} style={styles.item}>
          <View
            style={[
              styles.tileWrapper,
              {
                backgroundColor: act.disabled
                  ? colors.surfaceContainerHigh
                  : colors.secondaryContainer,
                opacity: act.disabled ? 0.55 : 1,
              },
            ]}>
            <Pressable
              onPress={act.onPress}
              disabled={act.disabled}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.tilePressable}>
              <AppIcon
                name={act.icon}
                size={22}
                color={
                  act.disabled
                    ? colors.onSurfaceVariant
                    : colors.onSecondaryContainer
                }
              />
            </Pressable>
          </View>
          <Text
            numberOfLines={2}
            style={[
              Typography.labelMedium,
              styles.label,
              {
                color: act.disabled
                  ? colors.onSurfaceVariant
                  : colors.onSurface,
              },
            ]}>
            {act.label}
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    marginVertical: Spacing.lg,
  },
  rowCompact: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  item: {
    alignItems: 'center',
    flex: 1,
    maxWidth: 82,
  },
  tileWrapper: {
    width: 54,
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
  },
  tilePressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
});

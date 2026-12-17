import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon, Dimensions, IconName, Spacing, Typography, useTheme} from '../../theme';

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
    <View style={styles.row}>
      {actions.map(act => (
        <View key={act.key} style={styles.item}>
          <View
            style={[
              styles.tileWrapper,
              {
                backgroundColor: colors.secondaryContainer,
                opacity: act.disabled ? 0.45 : 1,
              },
            ]}>
            <Pressable
              onPress={act.onPress}
              disabled={act.disabled}
              android_ripple={{color: colors.outlineVariant}}
              style={styles.tilePressable}>
              <AppIcon
                name={act.icon}
                size={24}
                color={colors.onSecondaryContainer}
              />
            </Pressable>
          </View>
          <Text
            numberOfLines={1}
            style={[
              Typography.labelMedium,
              styles.label,
              {color: colors.onSurface},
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
    flexWrap: 'wrap',
    gap: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    marginVertical: Spacing.lg,
  },
  item: {
    alignItems: 'center',
    width: 68,
  },
  tileWrapper: {
    width: Dimensions.actionButtonSize,
    height: Dimensions.actionButtonSize,
    borderRadius: Dimensions.actionButtonRadius,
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

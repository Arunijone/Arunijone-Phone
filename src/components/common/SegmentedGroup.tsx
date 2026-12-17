import React from 'react';
import {Pressable, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {Dimensions, Spacing, Typography, useTheme} from '../../theme';

export const ListHeader: React.FC<{title: string; style?: ViewStyle}> = ({
  title,
  style,
}) => {
  const {colors} = useTheme();
  return (
    <Text
      style={[
        Typography.titleSmall,
        {
          color: colors.primary,
          paddingHorizontal: Spacing.xxl,
          paddingTop: 20,
          paddingBottom: Spacing.sm,
        },
        style,
      ]}>
      {title}
    </Text>
  );
};

interface SegmentedItemProps {
  index: number;
  count: number;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  style?: ViewStyle;
}

export const SegmentedItem: React.FC<SegmentedItemProps> = ({
  index,
  count,
  onPress,
  onLongPress,
  disabled = false,
  children,
  style,
}) => {
  const {colors} = useTheme();
  const isFirst = index === 0;
  const isLast = index === count - 1;

  const borderRadiusStyle: ViewStyle = {
    borderTopLeftRadius: isFirst
      ? Dimensions.segmentedOuterRadius
      : Dimensions.segmentedInnerRadius,
    borderTopRightRadius: isFirst
      ? Dimensions.segmentedOuterRadius
      : Dimensions.segmentedInnerRadius,
    borderBottomLeftRadius: isLast
      ? Dimensions.segmentedOuterRadius
      : Dimensions.segmentedInnerRadius,
    borderBottomRightRadius: isLast
      ? Dimensions.segmentedOuterRadius
      : Dimensions.segmentedInnerRadius,
  };

  return (
    <View
      style={[
        styles.itemWrapper,
        borderRadiusStyle,
        {backgroundColor: colors.surfaceContainer},
        style,
      ]}>
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled || (!onPress && !onLongPress)}
        android_ripple={{color: colors.outlineVariant}}
        style={styles.pressable}>
        {children}
      </Pressable>
    </View>
  );
};

export const SegmentedGroup: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
}> = ({children, style}) => {
  return <View style={[styles.group, style]}>{children}</View>;
};

const styles = StyleSheet.create({
  group: {
    paddingHorizontal: Spacing.lg,
    gap: Dimensions.segmentedGap,
  },
  itemWrapper: {
    overflow: 'hidden',
  },
  pressable: {
    width: '100%',
  },
});

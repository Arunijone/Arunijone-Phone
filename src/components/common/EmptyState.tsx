import React from 'react';
import {Pressable, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {AppIcon, IconName, Spacing, Typography, useTheme} from '../../theme';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  style,
}) => {
  const {colors} = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View
        style={[
          styles.iconCircle,
          {backgroundColor: colors.primaryContainer},
        ]}>
        <AppIcon name={icon} size={40} color={colors.onPrimaryContainer} />
      </View>
      <Text
        style={[
          Typography.headlineSmall,
          styles.title,
          {color: colors.onSurface},
        ]}>
        {title}
      </Text>
      <Text
        style={[
          Typography.bodyLarge,
          styles.body,
          {color: colors.onSurfaceVariant},
        ]}>
        {body}
      </Text>
      {actionLabel && onAction ? (
        <View style={[styles.btnWrapper, {backgroundColor: colors.primary}]}>
          <Pressable
            onPress={onAction}
            android_ripple={{color: colors.primaryContainer}}
            style={styles.btn}>
            <Text style={[Typography.labelLarge, {color: colors.onPrimary}]}>
              {actionLabel}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.xxxl,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  body: {
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  btnWrapper: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  btn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
});

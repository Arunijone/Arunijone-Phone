import React from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';

interface SearchPillProps {
  query: string;
  onChangeQuery: (q: string) => void;
  onMenuPress: () => void;
  placeholder?: string;
}

export const SearchPill: React.FC<SearchPillProps> = ({
  query,
  onChangeQuery,
  onMenuPress,
  placeholder = 'Search contacts',
}) => {
  const {colors} = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceContainerHigh,
        },
      ]}>
      <View style={styles.leftIcon}>
        <AppIcon name="search" size={22} color={colors.onSurfaceVariant} />
      </View>
      <TextInput
        value={query}
        onChangeText={onChangeQuery}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        style={[
          Typography.bodyLarge,
          styles.input,
          {color: colors.onSurface},
        ]}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {query.length > 0 ? (
        <Pressable
          onPress={() => onChangeQuery('')}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.iconBtn}
          accessibilityLabel="Clear search">
          <AppIcon name="close" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : (
        <Pressable
          onPress={onMenuPress}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.iconBtn}
          accessibilityLabel="More options">
          <AppIcon name="more_vert" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: Dimensions.searchBarHeight,
    borderRadius: Dimensions.searchBarRadius,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  leftIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    paddingVertical: 0,
    paddingHorizontal: Spacing.xs,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import React from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';

interface SearchPillProps {
  query: string;
  onChangeQuery: (q: string) => void;
  onMenuPress: () => void;
  onVoicePress?: () => void;
  placeholder?: string;
}

export const SearchPill: React.FC<SearchPillProps> = ({
  query,
  onChangeQuery,
  onMenuPress,
  onVoicePress,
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
      <Pressable
        onPress={onMenuPress}
        android_ripple={{color: colors.outlineVariant, borderless: true}}
        style={styles.iconBtn}
        accessibilityLabel="Open menu">
        <AppIcon name="menu" size={22} color={colors.onSurfaceVariant} />
      </Pressable>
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
      ) : onVoicePress ? (
        <Pressable
          onPress={onVoicePress}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.iconBtn}
          accessibilityLabel="Voice search">
          <AppIcon name="mic" size={22} color={colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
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
    paddingHorizontal: Spacing.xs,
  },
  input: {
    flex: 1,
    paddingVertical: 0,
    paddingHorizontal: Spacing.xs,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, IconName, Typography, useTheme} from '../../theme';

export type HomeTab = 'recents' | 'contacts' | 'keypad';

interface BottomNavBarProps {
  activeTab: HomeTab;
  onSelectTab: (tab: HomeTab) => void;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();

  const tabs: Array<{
    key: HomeTab;
    label: string;
    selectedIcon: IconName;
    unselectedIcon: IconName;
  }> = [
    {
      key: 'recents',
      label: 'Home',
      selectedIcon: 'home_filled',
      unselectedIcon: 'home',
    },
    {
      key: 'contacts',
      label: 'Contacts',
      selectedIcon: 'person_filled',
      unselectedIcon: 'person',
    },
    {
      key: 'keypad',
      label: 'Keypad',
      selectedIcon: 'dialpad',
      unselectedIcon: 'dialpad',
    },
  ];

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surfaceContainerLow,
          paddingBottom: Math.max(insets.bottom, 8),
          height: Dimensions.bottomNavHeight + Math.max(insets.bottom, 8),
        },
      ]}>
      {tabs.map(t => {
        const selected = activeTab === t.key;
        return (
          <Pressable
            key={t.key}
            onPress={() => onSelectTab(t.key)}
            style={styles.tab}>
            <View
              style={[
                styles.pill,
                selected && {backgroundColor: colors.secondaryContainer},
              ]}>
              <AppIcon
                name={selected ? t.selectedIcon : t.unselectedIcon}
                size={22}
                color={
                  selected
                    ? colors.onSecondaryContainer
                    : colors.onSurfaceVariant
                }
              />
            </View>
            <Text
              style={[
                Typography.labelMedium,
                {
                  color: selected ? colors.onSurface : colors.onSurfaceVariant,
                  fontWeight: selected ? '600' : '500',
                  marginTop: 4,
                },
              ]}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6,
    paddingHorizontal: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  pill: {
    width: 68,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

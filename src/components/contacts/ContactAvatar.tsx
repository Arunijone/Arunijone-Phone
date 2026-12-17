import React from 'react';
import {Image, ImageStyle, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {AppIcon, getAvatarColors, useTheme} from '../../theme';

interface ContactAvatarProps {
  name?: string | null;
  photoUri?: string | null;
  seed?: string;
  size?: number;
  isUnknown?: boolean;
  style?: ViewStyle;
}

export const ContactAvatar: React.FC<ContactAvatarProps> = ({
  name,
  photoUri,
  seed,
  size = 40,
  isUnknown = false,
  style,
}) => {
  const {isDark} = useTheme();
  const palette = getAvatarColors(seed || name || '?', isDark);

  const initial = name?.trim().charAt(0).toUpperCase() || '';
  const showLetter = !isUnknown && initial.length > 0 && !/^\d$/.test(initial);

  if (photoUri) {
    return (
      <Image
        source={{uri: photoUri}}
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
          style as ImageStyle,
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
        },
        style,
      ]}>
      {showLetter ? (
        <Text
          style={[
            styles.initial,
            {
              color: palette.fg,
              fontSize: Math.round(size * 0.42),
            },
          ]}>
          {initial}
        </Text>
      ) : (
        <AppIcon
          name="person_filled"
          size={Math.round(size * 0.54)}
          color={palette.fg}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initial: {
    fontWeight: '500',
  },
});

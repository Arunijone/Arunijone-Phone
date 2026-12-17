import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon, Dimensions, useTheme} from '../../theme';

const DIAL_KEYS: Array<Array<{digit: string; letters: string}>> = [
  [
    {digit: '1', letters: ''},
    {digit: '2', letters: 'ABC'},
    {digit: '3', letters: 'DEF'},
  ],
  [
    {digit: '4', letters: 'GHI'},
    {digit: '5', letters: 'JKL'},
    {digit: '6', letters: 'MNO'},
  ],
  [
    {digit: '7', letters: 'PQRS'},
    {digit: '8', letters: 'TUV'},
    {digit: '9', letters: 'WXYZ'},
  ],
  [
    {digit: '*', letters: ''},
    {digit: '0', letters: '+'},
    {digit: '#', letters: ''},
  ],
];

interface DialpadProps {
  onKeyPress: (digit: string) => void;
  onKeyLongPress?: (digit: string) => void;
  voicemailKey?: boolean;
  keyHeight?: number;
}

export const Dialpad: React.FC<DialpadProps> = ({
  onKeyPress,
  onKeyLongPress,
  voicemailKey = false,
  keyHeight = Dimensions.dialKeyHeight,
}) => {
  const {colors} = useTheme();

  return (
    <View style={styles.container}>
      {DIAL_KEYS.map((row, rIdx) => (
        <View key={rIdx} style={styles.row}>
          {row.map(({digit, letters}) => {
            const isStarOrHash = digit === '*' || digit === '#';
            return (
              <View
                key={digit}
                style={[
                  styles.keyWrapper,
                  {
                    height: keyHeight,
                    borderRadius: keyHeight / 2,
                    backgroundColor: colors.surfaceContainerHigh,
                  },
                ]}>
                <Pressable
                  onPress={() => onKeyPress(digit)}
                  onLongPress={() => onKeyLongPress?.(digit)}
                  android_ripple={{color: colors.outlineVariant}}
                  style={styles.keyPressable}>
                  <Text
                    style={[
                      isStarOrHash ? styles.starDigit : styles.digit,
                      {color: colors.onSurface},
                    ]}>
                    {digit}
                  </Text>
                  {voicemailKey && digit === '1' ? (
                    <View style={styles.voicemailWrap}>
                      <AppIcon
                        name="voicemail"
                        size={14}
                        color={colors.onSurfaceVariant}
                      />
                    </View>
                  ) : letters ? (
                    <Text
                      style={[
                        styles.letters,
                        {color: colors.onSurfaceVariant},
                      ]}>
                      {letters}
                    </Text>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: Dimensions.dialKeyGapVertical,
  },
  row: {
    flexDirection: 'row',
    gap: Dimensions.dialKeyGapHorizontal,
  },
  keyWrapper: {
    flex: 1,
    overflow: 'hidden',
  },
  keyPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '400',
  },
  starDigit: {
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '400',
  },
  letters: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginTop: 1,
  },
  voicemailWrap: {
    marginTop: 2,
  },
});

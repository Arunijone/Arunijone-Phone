import React, {useEffect, useMemo, useState} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {
  extractDialable,
  samePhone,
  suggestContacts,
} from '../../utils/phoneUtils';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {Dialpad} from '../../components/dialpad/Dialpad';
import {ConfirmDialog} from '../../components/common/ConfirmDialog';
import {
  CallBridge,
  CallLogBridge,
  SystemBridge,
} from '../../services/NativeBridges';

interface DialerScreenProps {
  initialNumber?: string;
  onBack: () => void;
  onAddContact: (phone: string) => void;
}

export const DialerScreen: React.FC<DialerScreenProps> = ({
  initialNumber = '',
  onBack,
  onAddContact,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {contacts, settings, placeCall} = useApp();

  const [number, setNumber] = useState(initialNumber);
  const [hasClipboardNumber, setHasClipboardNumber] = useState(false);
  const [noVoicemailDialog, setNoVoicemailDialog] = useState(false);

  useEffect(() => {
    SystemBridge.hasClipboardPhoneNumber().then(setHasClipboardNumber);
  }, []);

  const suggestions = useMemo(
    () => suggestContacts(number, contacts || []),
    [number, contacts],
  );

  const isKnown = useMemo(() => {
    if (!number) {
      return false;
    }
    return (contacts || []).some(c =>
      c.numbers.some(n => samePhone(n, number)),
    );
  }, [contacts, number]);

  const handleKeyPress = (digit: string) => {
    if (settings.dialpadTones) {
      SystemBridge.playDialpadTone(digit);
    }
    if (settings.dialpadVibration) {
      SystemBridge.performHapticTap();
    }
    setNumber(prev => prev + digit);
  };

  const handleKeyLongPress = async (digit: string) => {
    if (digit === '0') {
      setNumber(prev =>
        prev.endsWith('0') ? prev.slice(0, -1) + '+' : prev + '+',
      );
      return;
    }
    if (digit === '1') {
      const ok = await CallBridge.callVoicemail();
      if (!ok) {
        setNoVoicemailDialog(true);
      }
    }
  };

  const handleCallPress = async () => {
    if (!number.trim()) {
      const last = await CallLogBridge.getLastOutgoingNumber();
      if (last) {
        setNumber(last);
      } else {
        ToastAndroid.show('No recent outgoing call', ToastAndroid.SHORT);
      }
      return;
    }
    await placeCall(number);
  };

  const handlePaste = async () => {
    const clip = await SystemBridge.getClipboardText();
    const dialable = extractDialable(clip);
    if (dialable) {
      setNumber(dialable);
    }
    setHasClipboardNumber(false);
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.surface,
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 12),
        },
      ]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          android_ripple={{color: colors.outlineVariant, borderless: true}}
          style={styles.backBtn}
          accessibilityLabel="Back">
          <AppIcon name="arrow_back" size={24} color={colors.onSurface} />
        </Pressable>
      </View>

      <View style={styles.suggestionsArea}>
        {suggestions.map(s => (
          <Pressable
            key={s.contact.id}
            onPress={() => setNumber(s.number)}
            android_ripple={{color: colors.outlineVariant}}
            style={styles.suggestionRow}>
            <ContactAvatar
              name={s.contact.name}
              photoUri={s.contact.photoUri}
              seed={s.contact.name}
              size={40}
            />
            <View style={styles.suggestionText}>
              <Text
                numberOfLines={1}
                style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                {s.contact.name}
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  Typography.bodySmall,
                  {color: colors.onSurfaceVariant},
                ]}>
                {s.number}
              </Text>
            </View>
            <Pressable
              onPress={() => placeCall(s.number)}
              android_ripple={{color: colors.outlineVariant, borderless: true}}
              style={styles.suggestionCallBtn}>
              <AppIcon name="call" size={22} color={colors.primary} />
            </Pressable>
          </Pressable>
        ))}
      </View>

      <View style={styles.displayArea}>
        <View style={styles.numberRow}>
          <View style={styles.sideSpacer} />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[Typography.displayLarge, styles.numberText, {color: colors.onSurface}]}>
            {number || ' '}
          </Text>
          <View style={styles.sideSpacer}>
            {number.length > 0 ? (
              <Pressable
                onPress={() => setNumber(prev => prev.slice(0, -1))}
                onLongPress={() => setNumber('')}
                android_ripple={{color: colors.outlineVariant, borderless: true}}
                style={styles.backspaceBtn}
                accessibilityLabel="Backspace">
                <AppIcon
                  name="backspace"
                  size={24}
                  color={colors.onSurfaceVariant}
                />
              </Pressable>
            ) : null}
          </View>
        </View>

        {number.length > 0 && !isKnown ? (
          <Pressable
            onPress={() => onAddContact(number)}
            android_ripple={{color: colors.outlineVariant}}
            style={styles.addBtn}>
            <AppIcon name="person_add" size={18} color={colors.primary} />
            <Text style={[Typography.labelLarge, {color: colors.primary}]}>
              Add to contacts
            </Text>
          </Pressable>
        ) : number.length === 0 && hasClipboardNumber ? (
          <Pressable
            onPress={handlePaste}
            android_ripple={{color: colors.outlineVariant}}
            style={[
              styles.pasteChip,
              {backgroundColor: colors.secondaryContainer},
            ]}>
            <AppIcon
              name="content_paste"
              size={16}
              color={colors.onSecondaryContainer}
            />
            <Text
              style={[
                Typography.labelLarge,
                {color: colors.onSecondaryContainer},
              ]}>
              Paste copied number
            </Text>
          </Pressable>
        ) : (
          <View style={styles.addPlaceholder} />
        )}
      </View>

      <View style={styles.keypadWrap}>
        <Dialpad
          onKeyPress={handleKeyPress}
          onKeyLongPress={handleKeyLongPress}
          voicemailKey
        />

        <View style={styles.callBtnContainer}>
          <View
            style={[
              styles.callBtnWrapper,
              {backgroundColor: colors.callGreen},
            ]}>
            <Pressable
              onPress={handleCallPress}
              android_ripple={{color: colors.callGreenContainer}}
              style={styles.callBtnPressable}
              accessibilityLabel="Call">
              <AppIcon name="call" size={28} color={colors.onCallGreen} />
            </Pressable>
          </View>
        </View>
      </View>

      <ConfirmDialog
        visible={noVoicemailDialog}
        icon="voicemail"
        title="No voicemail number"
        body="No voicemail number is configured on your SIM. Would you like to open voicemail settings?"
        confirmLabel="Settings"
        onDismiss={() => setNoVoicemailDialog(false)}
        onConfirm={() => {
          setNoVoicemailDialog(false);
          SystemBridge.openVoicemailSettings();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    height: Dimensions.topAppBarHeight,
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsArea: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.sm,
    borderRadius: 16,
    gap: Spacing.md,
  },
  suggestionText: {
    flex: 1,
  },
  suggestionCallBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  displayArea: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    alignItems: 'center',
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  sideSpacer: {
    width: 48,
    alignItems: 'center',
  },
  numberText: {
    flex: 1,
    textAlign: 'center',
  },
  backspaceBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 6,
  },
  pasteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 6,
  },
  addPlaceholder: {
    height: 36,
    marginTop: 6,
  },
  keypadWrap: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  callBtnContainer: {
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  callBtnWrapper: {
    width: Dimensions.dialCallButtonWidth,
    height: Dimensions.dialCallButtonHeight,
    borderRadius: Dimensions.dialCallButtonHeight / 2,
    overflow: 'hidden',
    elevation: 2,
  },
  callBtnPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

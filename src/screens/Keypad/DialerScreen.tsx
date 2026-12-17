import React, {useEffect, useMemo, useState} from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppIcon, Dimensions, IconName, Spacing, Typography, useTheme} from '../../theme';
import {useApp} from '../../context/AppContext';
import {
  extractDialable,
  samePhone,
  suggestContacts,
} from '../../utils/phoneUtils';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {Dialpad} from '../../components/dialpad/Dialpad';
import {ConfirmDialog} from '../../components/common/ConfirmDialog';
import {BottomNavBar} from '../../components/navigation/BottomNavBar';
import {
  CallBridge,
  CallLogBridge,
  SystemBridge,
} from '../../services/NativeBridges';

interface DialerScreenProps {
  initialNumber?: string;
  embedded?: boolean;
  onBack: () => void;
  onGoContacts?: () => void;
  onAddContact: (phone: string) => void;
}

export const DialerScreen: React.FC<DialerScreenProps> = ({
  initialNumber = '',
  embedded = false,
  onBack,
  onGoContacts,
  onAddContact,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {contacts, settings, placeCall} = useApp();

  const [number, setNumber] = useState(initialNumber);
  const [hasClipboardNumber, setHasClipboardNumber] = useState(false);
  const [noVoicemailDialog, setNoVoicemailDialog] = useState(false);
  const [dialMenuOpen, setDialMenuOpen] = useState(false);

  useEffect(() => {
    SystemBridge.hasClipboardPhoneNumber().then(setHasClipboardNumber);
  }, []);

  const suggestions = useMemo(() => {
    if (!number.trim()) {
      return (contacts || [])
        .filter(c => c.numbers.length > 0)
        .slice(0, 6)
        .map(c => ({contact: c, number: c.numbers[0]}));
    }
    return suggestContacts(number, contacts || []);
  }, [number, contacts]);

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

  const showUnknownActions = number.trim().length > 0 && !isKnown && suggestions.length === 0;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.surface,
          paddingTop: embedded ? 0 : insets.top,
        },
      ]}>
      <View style={styles.topArea}>
        {showUnknownActions ? (
          <View style={styles.unknownActionsList}>
            <QuickDialAction
              icon="person_add"
              label="Create new contact"
              onPress={() => onAddContact(number)}
            />
            <QuickDialAction
              icon="person_add"
              label="Add to a contact"
              onPress={() => onAddContact(number)}
            />
            <QuickDialAction
              icon="videocam"
              label="Video call"
              onPress={() => SystemBridge.startVideoCall(number)}
            />
            <QuickDialAction
              icon="message"
              label="Send a message"
              onPress={() => SystemBridge.openSms(number)}
            />
          </View>
        ) : (
          <View style={styles.suggestedWrap}>
            {!number.trim() && suggestions.length > 0 ? (
              <Text
                style={[
                  Typography.titleSmall,
                  styles.suggestedHeader,
                  {color: colors.primary},
                ]}>
                Suggested
              </Text>
            ) : null}
            <FlatList
              data={suggestions}
              keyExtractor={item => item.contact.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.suggestedList}
              renderItem={({item, index}) => {
                const isFirst = index === 0;
                const isLast = index === suggestions.length - 1;
                return (
                  <Pressable
                    onPress={() => setNumber(item.number)}
                    android_ripple={{color: colors.outlineVariant}}
                    style={[
                      styles.suggestionCard,
                      {
                        backgroundColor: colors.surfaceContainer,
                        borderTopLeftRadius: isFirst ? 20 : 4,
                        borderTopRightRadius: isFirst ? 20 : 4,
                        borderBottomLeftRadius: isLast ? 20 : 4,
                        borderBottomRightRadius: isLast ? 20 : 4,
                      },
                    ]}>
                    <ContactAvatar
                      name={item.contact.name}
                      photoUri={item.contact.photoUri}
                      seed={item.contact.name}
                      size={40}
                    />
                    <View style={styles.suggestionText}>
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodyLarge,
                          {color: colors.onSurface},
                        ]}>
                        {item.contact.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          Typography.bodySmall,
                          {color: colors.onSurfaceVariant},
                        ]}>
                        Mobile {item.number}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        placeCall(item.number, undefined, item.contact.id)
                      }
                      android_ripple={{
                        color: colors.outlineVariant,
                        borderless: true,
                      }}
                      style={styles.suggestionCallBtn}>
                      <AppIcon name="call" size={20} color={colors.primary} />
                    </Pressable>
                  </Pressable>
                );
              }}
            />
          </View>
        )}
      </View>

      <View
        style={[
          styles.dialSheet,
          {backgroundColor: colors.surfaceContainerLow},
        ]}>
        <View style={styles.numberRow}>
          <View style={styles.sideSpacer}>
            {number.length > 0 ? (
              <Pressable
                onPress={() => setDialMenuOpen(v => !v)}
                android_ripple={{color: colors.outlineVariant, borderless: true}}
                style={styles.backspaceBtn}
                accessibilityLabel="Dial options">
                <AppIcon
                  name="more_vert"
                  size={22}
                  color={colors.onSurfaceVariant}
                />
              </Pressable>
            ) : null}
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              Typography.displayLarge,
              styles.numberText,
              {color: colors.onSurface},
            ]}>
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

        {dialMenuOpen && number.length > 0 ? (
          <View
            style={[
              styles.pauseMenu,
              {backgroundColor: colors.surfaceContainerHigh},
            ]}>
            <Pressable
              onPress={() => {
                setDialMenuOpen(false);
                setNumber(prev => prev + ',');
              }}
              style={styles.pauseItem}>
              <Text style={[Typography.bodyMedium, {color: colors.onSurface}]}>
                Add 2-sec pause (,)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setDialMenuOpen(false);
                setNumber(prev => prev + ';');
              }}
              style={styles.pauseItem}>
              <Text style={[Typography.bodyMedium, {color: colors.onSurface}]}>
                Add wait (;)
              </Text>
            </Pressable>
          </View>
        ) : null}

        {number.length === 0 && hasClipboardNumber ? (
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
        ) : null}

        <Dialpad
          onKeyPress={handleKeyPress}
          onKeyLongPress={handleKeyLongPress}
          voicemailKey
          keyHeight={58}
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
              <AppIcon name="call" size={22} color={colors.onCallGreen} />
              <Text
                style={[
                  Typography.titleMedium,
                  {color: colors.onCallGreen, fontWeight: '600'},
                ]}>
                Call
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {!embedded ? (
        <BottomNavBar
          activeTab="keypad"
          onSelectTab={t => {
            if (t === 'recents') {
              onBack();
            } else if (t === 'contacts') {
              if (onGoContacts) {
                onGoContacts();
              } else {
                onBack();
              }
            }
          }}
        />
      ) : null}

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

const QuickDialAction: React.FC<{
  icon: IconName;
  label: string;
  onPress: () => void;
}> = ({icon, label, onPress}) => {
  const {colors} = useTheme();
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{color: colors.outlineVariant}}
      style={styles.quickActionItem}>
      <AppIcon name={icon} size={22} color={colors.primary} />
      <Text style={[Typography.bodyLarge, {color: colors.primary}]}>
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topArea: {
    flex: 1,
  },
  unknownActionsList: {
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  quickActionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderRadius: 14,
  },
  suggestedWrap: {
    flex: 1,
    paddingTop: Spacing.sm,
  },
  suggestedHeader: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  suggestedList: {
    paddingHorizontal: Spacing.lg,
    gap: 2,
    paddingBottom: Spacing.sm,
  },
  suggestionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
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
  dialSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: Spacing.xs,
  },
  sideSpacer: {
    width: 44,
    alignItems: 'center',
  },
  numberText: {
    flex: 1,
    textAlign: 'center',
  },
  backspaceBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: Spacing.xs,
  },
  callBtnContainer: {
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  callBtnWrapper: {
    minWidth: 124,
    paddingHorizontal: 24,
    height: Dimensions.dialCallButtonHeight - 4,
    borderRadius: (Dimensions.dialCallButtonHeight - 4) / 2,
    overflow: 'hidden',
    elevation: 2,
  },
  callBtnPressable: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseMenu: {
    alignSelf: 'flex-start',
    borderRadius: 14,
    paddingVertical: 4,
    marginBottom: 4,
    elevation: 4,
  },
  pauseItem: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});

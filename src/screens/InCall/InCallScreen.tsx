import React, {useEffect, useState} from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  AppIcon,
  Dimensions,
  IconName,
  Spacing,
  Typography,
  useTheme,
} from '../../theme';
import {useApp} from '../../context/AppContext';
import {AudioRoute, CallUi} from '../../types';
import {formatDuration} from '../../utils/phoneUtils';
import {ContactAvatar} from '../../components/contacts/ContactAvatar';
import {Dialpad} from '../../components/dialpad/Dialpad';
import {CallBridge} from '../../services/NativeBridges';

const QUICK_REPLIES = [
  "Can't talk right now. What's up?",
  "I'll call you right back.",
  "I'm in a meeting, text me.",
];

export const InCallScreen: React.FC<{onAddCallPress?: () => void}> = ({
  onAddCallPress,
}) => {
  const {colors} = useTheme();
  const insets = useSafeAreaInsets();
  const {activeCalls, audioState} = useApp();

  const [keypadOpen, setKeypadOpen] = useState(false);
  const [dtmfText, setDtmfText] = useState('');
  const [replyOpen, setReplyOpen] = useState(false);
  const [customReply, setCustomReply] = useState('');
  const [routeMenuOpen, setRouteMenuOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  const pulse = useSharedValue(1);

  const primary: CallUi | undefined =
    activeCalls.find(c => c.phase === 'ringing') ||
    activeCalls.find(c => c.phase === 'active') ||
    activeCalls.find(c => c.phase === 'dialing' || c.phase === 'connecting') ||
    activeCalls[0];

  const held =
    primary && primary.phase !== 'ringing'
      ? activeCalls.find(c => c.id !== primary.id && c.phase === 'holding')
      : undefined;

  const isRinging = primary?.phase === 'ringing';
  const isActive = primary?.phase === 'active';

  useEffect(() => {
    if (!isRinging) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.14, {duration: 900}),
        withTiming(1.0, {duration: 900}),
      ),
      -1,
      false,
    );
  }, [isRinging, pulse]);

  useEffect(() => {
    if (!isActive) {
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isActive]);

  const ringAnimStyle = useAnimatedStyle(() => ({
    transform: [{scale: pulse.value}],
  }));

  if (!primary) {
    return null;
  }

  const showKeypad = keypadOpen && isActive;
  const elapsedSec =
    primary.startedAt && primary.startedAt > 0
      ? Math.max(0, Math.floor((now - primary.startedAt) / 1000))
      : 0;

  const statusText = (() => {
    switch (primary.phase) {
      case 'ringing':
        return 'Incoming call';
      case 'dialing':
      case 'connecting':
        return 'Calling…';
      case 'active':
        return formatDuration(elapsedSec);
      case 'holding':
        return 'On hold';
      case 'disconnecting':
      case 'ended':
        return 'Call ended';
    }
  })();

  const routeIcon: IconName =
    audioState.route === 'bluetooth'
      ? 'bluetooth'
      : audioState.route === 'wired'
      ? 'headset'
      : 'volume_up';

  const routeLabel =
    audioState.route === 'bluetooth'
      ? 'Bluetooth'
      : audioState.route === 'wired'
      ? 'Headset'
      : 'Speaker';

  const handleAudioPress = () => {
    if (audioState.supportedRoutes.length > 2) {
      setRouteMenuOpen(true);
    } else {
      const next: AudioRoute =
        audioState.route === 'speaker' ? 'earpiece' : 'speaker';
      CallBridge.setAudioRoute(next);
    }
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.surface,
          paddingTop: insets.top + 16,
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}>
      {held ? (
        <View
          style={[
            styles.heldBanner,
            {backgroundColor: colors.surfaceContainerHigh},
          ]}>
          <AppIcon
            name="phone_paused"
            size={18}
            color={colors.onSurfaceVariant}
          />
          <Text
            numberOfLines={1}
            style={[
              Typography.bodyMedium,
              {color: colors.onSurface, flex: 1},
            ]}>
            On hold: {held.name}
          </Text>
          {primary.canSwap ? (
            <Pressable onPress={() => CallBridge.swapCalls()}>
              <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                Swap
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Text
        style={[
          Typography.titleMedium,
          styles.statusText,
          {color: colors.primary},
        ]}>
        {statusText}
      </Text>

      {!showKeypad ? (
        <View style={styles.avatarArea}>
          <Animated.View
            style={[
              styles.pulseRing,
              {
                backgroundColor: isRinging
                  ? colors.surfaceContainerHighest
                  : 'transparent',
              },
              ringAnimStyle,
            ]}>
            <ContactAvatar
              name={primary.name}
              photoUri={primary.photoUri}
              seed={primary.name || primary.number}
              size={Dimensions.avatarInCall}
            />
          </Animated.View>
        </View>
      ) : null}

      <Text
        numberOfLines={2}
        style={[
          showKeypad ? Typography.titleLarge : Typography.displaySmall,
          styles.callerName,
          {color: colors.onSurface},
        ]}>
        {primary.name}
      </Text>

      {showKeypad ? (
        <Text
          numberOfLines={1}
          style={[
            Typography.headlineMedium,
            styles.dtmfDisplay,
            {color: colors.onSurfaceVariant},
          ]}>
          {dtmfText || ' '}
        </Text>
      ) : primary.label ? (
        <View style={styles.labelRow}>
          {primary.isCommercial ? (
            <AppIcon name="campaign" size={18} color={colors.tertiary} />
          ) : null}
          <Text
            style={[Typography.bodyLarge, {color: colors.onSurfaceVariant}]}>
            {primary.label}
          </Text>
        </View>
      ) : null}

      <View style={styles.spacer} />

      {isRinging ? (
        <View style={styles.incomingBottom}>
          <Pressable
            onPress={() => setReplyOpen(true)}
            style={[
              styles.messagePill,
              {backgroundColor: colors.secondaryContainer},
            ]}>
            <AppIcon
              name="message"
              size={18}
              color={colors.onSecondaryContainer}
            />
            <Text
              style={[
                Typography.labelLarge,
                {color: colors.onSecondaryContainer},
              ]}>
              Message
            </Text>
          </Pressable>

          <View style={styles.answerRow}>
            <View style={styles.answerCol}>
              <View
                style={[
                  styles.roundBtnWrap,
                  {backgroundColor: colors.callRed},
                ]}>
                <Pressable
                  onPress={() => CallBridge.rejectCall(primary.id)}
                  android_ripple={{color: colors.errorContainer}}
                  style={styles.roundBtnPress}>
                  <AppIcon
                    name="call_end"
                    size={28}
                    color={colors.onCallRed}
                  />
                </Pressable>
              </View>
              <Text style={[Typography.labelLarge, {color: colors.onSurface}]}>
                Decline
              </Text>
            </View>

            <View style={styles.answerCol}>
              <View
                style={[
                  styles.roundBtnWrap,
                  {backgroundColor: colors.callGreen},
                ]}>
                <Pressable
                  onPress={() => CallBridge.answerCall(primary.id)}
                  android_ripple={{color: colors.callGreenContainer}}
                  style={styles.roundBtnPress}>
                  <AppIcon
                    name="call"
                    size={28}
                    color={colors.onCallGreen}
                  />
                </Pressable>
              </View>
              <Text style={[Typography.labelLarge, {color: colors.onSurface}]}>
                Answer
              </Text>
            </View>
          </View>
        </View>
      ) : showKeypad ? (
        <View style={styles.keypadBottom}>
          <Dialpad
            onKeyPress={d => {
              setDtmfText(prev => prev + d);
              CallBridge.playDtmf(primary.id, d);
              setTimeout(() => CallBridge.stopDtmf(primary.id), 150);
            }}
            keyHeight={56}
          />
          <View style={styles.keypadFooter}>
            <View
              style={[styles.endCallPill, {backgroundColor: colors.callRed}]}>
              <Pressable
                onPress={() => CallBridge.endCall(primary.id)}
                style={styles.endCallPress}>
                <AppIcon
                  name="call_end"
                  size={28}
                  color={colors.onCallRed}
                />
              </Pressable>
            </View>
            <Pressable
              onPress={() => setKeypadOpen(false)}
              style={styles.hideBtn}>
              <Text style={[Typography.labelLarge, {color: colors.primary}]}>
                Hide
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.inCallBottom}>
          <View style={styles.controlsGrid}>
            <ControlButton
              icon="mic_off"
              label="Mute"
              active={audioState.isMuted}
              onPress={() => CallBridge.setMuted(!audioState.isMuted)}
            />
            <ControlButton
              icon="dialpad"
              label="Keypad"
              active={keypadOpen}
              disabled={!isActive}
              onPress={() => setKeypadOpen(true)}
            />
            <ControlButton
              icon={routeIcon}
              label={routeLabel}
              active={audioState.route !== 'earpiece'}
              onPress={handleAudioPress}
            />
            <ControlButton
              icon="pause"
              label={primary.phase === 'holding' ? 'Resume' : 'Hold'}
              active={primary.phase === 'holding'}
              disabled={!primary.canHold}
              onPress={() =>
                CallBridge.holdCall(primary.id, primary.phase !== 'holding')
              }
            />
            {primary.canMerge ? (
              <ControlButton
                icon="call_merge"
                label="Merge"
                onPress={() => CallBridge.mergeCalls()}
              />
            ) : (
              <ControlButton
                icon="add_ic_call"
                label="Add call"
                disabled={!onAddCallPress}
                onPress={() => onAddCallPress?.()}
              />
            )}
          </View>

          <View style={styles.endCallWrap}>
            <View
              style={[styles.endCallPill, {backgroundColor: colors.callRed}]}>
              <Pressable
                onPress={() => CallBridge.endCall(primary.id)}
                android_ripple={{color: colors.errorContainer}}
                style={styles.endCallPress}>
                <AppIcon
                  name="call_end"
                  size={28}
                  color={colors.onCallRed}
                />
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <Modal
        visible={replyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setReplyOpen(false)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setReplyOpen(false)}>
          <Pressable
            style={[
              styles.sheet,
              {backgroundColor: colors.surfaceContainerHigh},
            ]}
            onPress={e => e.stopPropagation()}>
            <Text
              style={[
                Typography.titleMedium,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Decline with message
            </Text>
            {QUICK_REPLIES.map(msg => (
              <Pressable
                key={msg}
                onPress={() => {
                  setReplyOpen(false);
                  CallBridge.rejectCall(primary.id, msg);
                }}
                android_ripple={{color: colors.outlineVariant}}
                style={[
                  styles.replyOption,
                  {backgroundColor: colors.surfaceContainer},
                ]}>
                <Text style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                  {msg}
                </Text>
              </Pressable>
            ))}
            <View style={styles.customReplyRow}>
              <TextInput
                value={customReply}
                onChangeText={setCustomReply}
                placeholder="Write a message…"
                placeholderTextColor={colors.onSurfaceVariant}
                style={[
                  Typography.bodyLarge,
                  styles.replyInput,
                  {color: colors.onSurface, borderColor: colors.outline},
                ]}
              />
              <Pressable
                onPress={() => {
                  if (customReply.trim()) {
                    setReplyOpen(false);
                    CallBridge.rejectCall(primary.id, customReply.trim());
                  }
                }}
                style={[styles.sendBtn, {backgroundColor: colors.primary}]}>
                <Text style={[Typography.labelLarge, {color: colors.onPrimary}]}>
                  Send
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={routeMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRouteMenuOpen(false)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setRouteMenuOpen(false)}>
          <View
            style={[
              styles.sheet,
              {backgroundColor: colors.surfaceContainerHigh},
            ]}>
            <Text
              style={[
                Typography.titleMedium,
                {color: colors.onSurface, marginBottom: Spacing.md},
              ]}>
              Audio output
            </Text>
            {audioState.supportedRoutes.map(r => (
              <Pressable
                key={r}
                onPress={() => {
                  setRouteMenuOpen(false);
                  CallBridge.setAudioRoute(r);
                }}
                style={styles.routeItem}>
                <Text
                  style={[
                    Typography.bodyLarge,
                    {
                      color:
                        audioState.route === r
                          ? colors.primary
                          : colors.onSurface,
                      fontWeight: audioState.route === r ? '600' : '400',
                    },
                  ]}>
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </Text>
                {audioState.route === r ? (
                  <AppIcon name="check" size={20} color={colors.primary} />
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
};

const ControlButton: React.FC<{
  icon: IconName;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}> = ({icon, label, active = false, disabled = false, onPress}) => {
  const {colors} = useTheme();
  return (
    <View style={[styles.ctrlCol, {opacity: disabled ? 0.4 : 1}]}>
      <View
        style={[
          styles.ctrlWrap,
          {
            backgroundColor: active
              ? colors.onSurface
              : colors.surfaceContainerHigh,
          },
        ]}>
        <Pressable
          onPress={onPress}
          disabled={disabled}
          android_ripple={{color: colors.outlineVariant}}
          style={styles.ctrlPress}>
          <AppIcon
            name={icon}
            size={24}
            color={active ? colors.surface : colors.onSurface}
          />
        </Pressable>
      </View>
      <Text
        numberOfLines={1}
        style={[Typography.labelMedium, {color: colors.onSurface}]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  heldBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    width: '100%',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: 18,
    marginBottom: Spacing.md,
  },
  statusText: {
    marginTop: Spacing.lg,
  },
  avatarArea: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  pulseRing: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callerName: {
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
  dtmfDisplay: {
    marginTop: Spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm,
  },
  spacer: {
    flex: 1,
  },
  incomingBottom: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: Spacing.xl,
    gap: 44,
  },
  messagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  answerRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: Spacing.xl,
  },
  answerCol: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  roundBtnWrap: {
    width: Dimensions.inCallAnswerSize,
    height: Dimensions.inCallAnswerSize,
    borderRadius: Dimensions.inCallAnswerSize / 2,
    overflow: 'hidden',
    elevation: 4,
  },
  roundBtnPress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inCallBottom: {
    width: '100%',
    paddingBottom: Spacing.lg,
    gap: Spacing.xl,
  },
  controlsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.xl,
  },
  ctrlCol: {
    alignItems: 'center',
    width: 84,
    gap: 6,
  },
  ctrlWrap: {
    width: Dimensions.inCallControlSize,
    height: Dimensions.inCallControlSize,
    borderRadius: Dimensions.inCallControlSize / 2,
    overflow: 'hidden',
  },
  ctrlPress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endCallWrap: {
    alignItems: 'center',
  },
  endCallPill: {
    width: 84,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
  },
  endCallPress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keypadBottom: {
    width: '100%',
    paddingHorizontal: Spacing.sm,
    gap: Spacing.lg,
  },
  keypadFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hideBtn: {
    position: 'absolute',
    right: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  replyOption: {
    padding: Spacing.lg,
    borderRadius: 16,
  },
  customReplyRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  replyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sendBtn: {
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: 14,
  },
  routeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
});

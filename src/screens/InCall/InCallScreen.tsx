import React, {useEffect, useRef, useState} from 'react';
import {
  Animated as RNAnimated,
  Image,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppIcon,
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
import {requestRecordAudioPermission} from '../../services/PermissionsService';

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
  const {activeCalls, audioState, settings} = useApp();
  const quickReplies = settings.quickResponses?.length
    ? settings.quickResponses
    : QUICK_REPLIES;

  const [keypadOpen, setKeypadOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [dtmfText, setDtmfText] = useState('');
  const [replyOpen, setReplyOpen] = useState(false);
  const [customReply, setCustomReply] = useState('');
  const [routeMenuOpen, setRouteMenuOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    CallBridge.isRecording().then(setRecording);
  }, []);

  const pulse = useSharedValue(1);
  const swipeX = useRef(new RNAnimated.Value(0)).current;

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
  const [callingCardUri, setCallingCardUri] = useState<string | null>(null);

  useEffect(() => {
    const raw = primary?.number || '';
    const digits = raw.replace(/\D/g, '');
    const key = digits.length >= 10 ? digits.slice(-10) : digits;
    if (!key) {
      setCallingCardUri(null);
      return;
    }
    AsyncStorage.getItem(`calling_card_num_${key}`)
      .then(v => setCallingCardUri(v))
      .catch(() => setCallingCardUri(null));
  }, [primary?.number]);
  const isActive = primary?.phase === 'active';
  const canUseKeypad =
    primary?.phase === 'active' ||
    primary?.phase === 'dialing' ||
    primary?.phase === 'connecting';

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
      onPanResponderMove: (_, g) => {
        const clamped = Math.max(-110, Math.min(110, g.dx));
        swipeX.setValue(clamped);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx > 70 && primary) {
          RNAnimated.timing(swipeX, {
            toValue: 110,
            duration: 120,
            useNativeDriver: true,
          }).start(() => {
            swipeX.setValue(0);
            CallBridge.answerCall(primary.id);
          });
        } else if (g.dx < -70 && primary) {
          RNAnimated.timing(swipeX, {
            toValue: -110,
            duration: 120,
            useNativeDriver: true,
          }).start(() => {
            swipeX.setValue(0);
            CallBridge.rejectCall(primary.id);
          });
        } else {
          RNAnimated.spring(swipeX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    }),
  ).current;

  useEffect(() => {
    if (!isRinging) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.12, {duration: 900}),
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

  const showKeypad = keypadOpen && canUseKeypad;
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

  // --- Full-bleed Google Phone M3 Expressive Incoming Call UI ---
  if (isRinging) {
    const bgPhotoUri = callingCardUri || primary.photoUri;
    const hasPhoto = Boolean(bgPhotoUri);
    const fgColor = hasPhoto ? '#FFFFFF' : colors.onSurface;
    const subColor = hasPhoto ? 'rgba(255,255,255,0.88)' : colors.onSurfaceVariant;

    return (
      <View
        style={[
          styles.incomingRoot,
          {backgroundColor: hasPhoto ? '#142038' : colors.surface},
        ]}>
        {hasPhoto ? (
          <>
            <Image
              source={{uri: bgPhotoUri!}}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
            <View style={styles.photoScrim} />
          </>
        ) : null}

        <View
          style={[
            styles.incomingContent,
            {
              paddingTop: insets.top + 36,
              paddingBottom: Math.max(insets.bottom, 28),
            },
          ]}>
          <View style={styles.incomingHeader}>
            <View style={styles.hdRow}>
              <AppIcon name="call" size={16} color={fgColor} />
              <View
                style={{
                  borderWidth: 1,
                  borderColor: fgColor,
                  borderRadius: 4,
                  paddingHorizontal: 4,
                  paddingVertical: 1,
                }}>
                <Text style={{fontSize: 9, fontWeight: '700', color: fgColor}}>
                  HD
                </Text>
              </View>
              <Text style={[Typography.labelLarge, {color: fgColor}]}>
                Incoming call
              </Text>
            </View>
            <Text
              numberOfLines={2}
              style={[
                Typography.displaySmall,
                styles.incomingName,
                {color: fgColor},
              ]}>
              {primary.name}
            </Text>
            <Text style={[Typography.bodyLarge, {color: subColor}]}>
              {primary.label && primary.label !== primary.number
                ? `${primary.label} · `
                : 'Mobile · '}
              {primary.number}
            </Text>
          </View>

          <View style={styles.spacer} />

          <View style={styles.incomingBottom}>
            <View style={{flexDirection: 'row', gap: 12}}>
              <Pressable
                onPress={() => {
                  CallBridge.rejectCall(primary.id, 'Is this urgent?');
                  ToastAndroid.show('Sent "Is this urgent?"', ToastAndroid.SHORT);
                }}
                style={[
                  styles.messageChip,
                  {backgroundColor: colors.surfaceContainerLowest},
                ]}>
                <AppIcon name="call" size={17} color={colors.onSurface} />
                <Text style={[Typography.labelLarge, {color: colors.onSurface}]}>
                  Urgent?
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setReplyOpen(true)}
                style={[
                  styles.messageChip,
                  {backgroundColor: colors.surfaceContainerLowest},
                ]}>
                <AppIcon name="message" size={17} color={colors.onSurface} />
                <Text style={[Typography.labelLarge, {color: colors.onSurface}]}>
                  Message
                </Text>
              </Pressable>
            </View>

            <View
              style={[
                styles.answerPillBar,
                {backgroundColor: colors.surfaceContainerHigh},
              ]}>
              <Pressable
                onPress={() => CallBridge.rejectCall(primary.id)}
                android_ripple={{color: colors.errorContainer}}
                style={styles.pillHalf}>
                <Text
                  style={[
                    Typography.titleMedium,
                    {color: colors.onSurface, fontWeight: '600'},
                  ]}>
                  Decline
                </Text>
              </Pressable>

              <RNAnimated.View
                {...panResponder.panHandlers}
                style={[
                  styles.centerCallCircle,
                  {
                    backgroundColor: colors.surfaceContainerLowest,
                    transform: [{translateX: swipeX}],
                  },
                ]}>
                <AppIcon name="call" size={26} color={colors.callGreen} />
              </RNAnimated.View>

              <Pressable
                onPress={() => CallBridge.answerCall(primary.id)}
                android_ripple={{color: colors.callGreenContainer}}
                style={styles.pillHalf}>
                <Text
                  style={[
                    Typography.titleMedium,
                    {color: colors.onSurface, fontWeight: '600'},
                  ]}>
                  Answer
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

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
              {quickReplies.map(msg => (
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
                  <Text
                    style={[Typography.labelLarge, {color: colors.onPrimary}]}>
                    Send
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    );
  }

  // --- Google Phone M3 Expressive Ongoing / Outgoing Call UI ---
  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.surface,
          paddingTop: insets.top + 16,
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
            style={[Typography.bodyMedium, {color: colors.onSurface, flex: 1}]}>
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

      <View style={styles.statusRow}>
        <Text
          style={[
            Typography.titleMedium,
            styles.statusText,
            {color: colors.onSurfaceVariant},
          ]}>
          {statusText}
        </Text>
        {recording ? (
          <View style={[styles.recBadge, {backgroundColor: colors.callRed}]}>
            <Text style={styles.recBadgeText}>● REC</Text>
          </View>
        ) : null}
      </View>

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
        <Text
          style={[
            Typography.bodyLarge,
            {color: colors.onSurfaceVariant, marginTop: 6},
          ]}>
          Phone {primary.label}
        </Text>
      ) : null}

      {!showKeypad ? (
        <View style={styles.avatarArea}>
          <ContactAvatar
            name={primary.name}
            photoUri={primary.photoUri}
            seed={primary.name || primary.number}
            size={136}
          />
        </View>
      ) : null}

      <View style={styles.spacer} />

      {showKeypad ? (
        <View
          style={[
            styles.dockContainer,
            {
              backgroundColor: colors.surfaceContainerHigh,
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}>
          <Pressable
            onPress={() => setKeypadOpen(false)}
            style={styles.keypadCloseBtn}>
            <AppIcon name="close" size={24} color={colors.onSurface} />
          </Pressable>
          <Dialpad
            onKeyPress={d => {
              setDtmfText(prev => prev + d);
              CallBridge.playDtmf(primary.id, d);
              setTimeout(() => CallBridge.stopDtmf(primary.id), 150);
            }}
            keyHeight={56}
          />
          <View style={styles.dockRow}>
            <DockButton
              icon="dialpad"
              label="Keypad"
              active
              onPress={() => setKeypadOpen(false)}
            />
            <DockButton
              icon="mic_off"
              label="Mute"
              active={audioState.isMuted}
              onPress={() => CallBridge.setMuted(!audioState.isMuted)}
            />
            <DockButton
              icon={routeIcon}
              label={routeLabel}
              active={audioState.route !== 'earpiece'}
              onPress={handleAudioPress}
            />
            <DockButton
              icon="more_vert"
              label="More"
              active={moreOpen}
              onPress={() => setMoreOpen(v => !v)}
            />
          </View>
          <View style={styles.endCallWrap}>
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
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.dockContainer,
            {
              backgroundColor: colors.surfaceContainerHigh,
              paddingBottom: Math.max(insets.bottom, 24),
            },
          ]}>
          {moreOpen ? (
            <View style={styles.moreSheetInner}>
              <View style={styles.moreHeader}>
                <Text
                  style={[Typography.titleMedium, {color: colors.onSurface}]}>
                  More
                </Text>
                <Pressable onPress={() => setMoreOpen(false)}>
                  <AppIcon name="close" size={22} color={colors.onSurface} />
                </Pressable>
              </View>
              <View
                style={[
                  styles.moreCard,
                  {backgroundColor: colors.surfaceContainer},
                ]}>
                <Pressable
                  onPress={() => {
                    setMoreOpen(false);
                    onAddCallPress?.();
                  }}
                  style={styles.moreRow}>
                  <AppIcon
                    name="add_ic_call"
                    size={22}
                    color={colors.onSurface}
                  />
                  <Text
                    style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                    Add call
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!primary.canHold}
                  onPress={() => {
                    setMoreOpen(false);
                    CallBridge.holdCall(
                      primary.id,
                      primary.phase !== 'holding',
                    );
                  }}
                  style={[
                    styles.moreRow,
                    {opacity: primary.canHold ? 1 : 0.45},
                  ]}>
                  <AppIcon name="pause" size={22} color={colors.onSurface} />
                  <Text
                    style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                    {primary.phase === 'holding' ? 'Resume call' : 'Hold call'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    setMoreOpen(false);
                    if (recording) {
                      const saved = await CallBridge.stopRecording();
                      setRecording(false);
                      ToastAndroid.show(
                        saved ? 'Recording saved' : 'Recording stopped',
                        ToastAndroid.SHORT,
                      );
                    } else {
                      const okPerm = await requestRecordAudioPermission();
                      if (!okPerm) {
                        ToastAndroid.show(
                          'Microphone permission required to record',
                          ToastAndroid.SHORT,
                        );
                        return;
                      }
                      const started = await CallBridge.startRecording(
                        primary.number,
                        primary.name,
                      );
                      setRecording(started);
                      ToastAndroid.show(
                        started ? 'Recording started' : 'Unable to start recording',
                        ToastAndroid.SHORT,
                      );
                    }
                  }}
                  style={[styles.moreRow, {justifyContent: 'space-between'}]}>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: Spacing.md}}>
                    <AppIcon
                      name="record"
                      size={22}
                      color={recording ? colors.primary : colors.onSurface}
                    />
                    <Text
                      style={[
                        Typography.bodyLarge,
                        {color: colors.onSurface},
                      ]}>
                      Record
                    </Text>
                  </View>
                  {recording ? (
                    <View
                      style={{
                        backgroundColor: colors.primary,
                        paddingHorizontal: 16,
                        paddingVertical: 6,
                        borderRadius: 18,
                      }}>
                      <Text
                        style={[
                          Typography.labelMedium,
                          {color: colors.onPrimary},
                        ]}>
                        Stop
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
                {primary.canMerge ? (
                  <Pressable
                    onPress={() => {
                      setMoreOpen(false);
                      CallBridge.mergeCalls();
                    }}
                    style={styles.moreRow}>
                    <AppIcon
                      name="call_merge"
                      size={22}
                      color={colors.onSurface}
                    />
                    <Text
                      style={[Typography.bodyLarge, {color: colors.onSurface}]}>
                      Merge calls
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          <View style={styles.dockRow}>
            <DockButton
              icon="dialpad"
              label="Keypad"
              active={keypadOpen}
              disabled={!canUseKeypad}
              onPress={() => {
                setMoreOpen(false);
                setKeypadOpen(true);
              }}
            />
            <DockButton
              icon="mic_off"
              label="Mute"
              active={audioState.isMuted}
              onPress={() => CallBridge.setMuted(!audioState.isMuted)}
            />
            <DockButton
              icon={routeIcon}
              label={routeLabel}
              active={audioState.route !== 'earpiece'}
              onPress={handleAudioPress}
            />
            <DockButton
              icon="more_vert"
              label="More"
              active={moreOpen}
              onPress={() => setMoreOpen(v => !v)}
            />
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

const DockButton: React.FC<{
  icon: IconName;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}> = ({icon, label, active = false, disabled = false, onPress}) => {
  const {colors} = useTheme();
  return (
    <View style={[styles.dockCol, {opacity: disabled ? 0.4 : 1}]}>
      <View
        style={[
          styles.dockCircleWrap,
          {
            backgroundColor: active
              ? colors.onSurface
              : colors.surfaceContainerLowest,
          },
        ]}>
        <Pressable
          onPress={onPress}
          disabled={disabled}
          android_ripple={{color: colors.outlineVariant}}
          style={styles.dockCirclePress}>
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
  incomingRoot: {
    flex: 1,
  },
  photoScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 20, 34, 0.42)',
  },
  incomingContent: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  incomingHeader: {
    alignItems: 'center',
    gap: 8,
  },
  hdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  incomingName: {
    textAlign: 'center',
    fontWeight: '700',
  },
  incomingBottom: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.xl,
  },
  messageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 22,
    elevation: 2,
  },
  answerPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 76,
    borderRadius: 38,
    paddingHorizontal: 10,
    elevation: 4,
  },
  pillHalf: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 32,
  },
  centerCallCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  root: {
    flex: 1,
    alignItems: 'center',
  },
  heldBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    width: '92%',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: 18,
    marginBottom: Spacing.md,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.lg,
  },
  statusText: {},
  recBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  recBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  callerName: {
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
    marginTop: 6,
  },
  dtmfDisplay: {
    marginTop: Spacing.sm,
  },
  avatarArea: {
    marginTop: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    width: 152,
    height: 152,
    borderRadius: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    flex: 1,
  },
  dockContainer: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    gap: Spacing.xl,
  },
  dockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
  },
  dockCol: {
    alignItems: 'center',
    gap: 8,
    width: 72,
  },
  dockCircleWrap: {
    width: 62,
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
  },
  dockCirclePress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endCallWrap: {
    alignItems: 'center',
  },
  endCallPill: {
    width: 112,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
  },
  endCallPress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreSheetInner: {
    gap: Spacing.md,
  },
  moreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
  },
  moreCard: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 15,
  },
  keypadCloseBtn: {
    alignSelf: 'flex-start',
    padding: 4,
    marginBottom: -8,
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
